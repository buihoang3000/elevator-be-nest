# 4. Realtime & Background (WebSocket, Queue, Cron, Alarm phân tán)

Đây là phần "khó" và cũng là phần đặc trưng nhất của dự án. FastAPI dùng:

- **WebSocket**: `ConnectionManager` giữ socket theo user + cầu nối **Redis pub/sub**
  (`redis_bridge`) để nhiều process cùng đẩy tin.
- **Background/queue**: **Celery + Redis** (task `acks_late`, retry, idempotency).
- **Cron/beat**: Celery beat (reconcile online, drain outbox, heartbeat, cleanup upload).
- **Alarm phân tán (Phase 9)**: cụm master/slave, **outbox pattern**, **heartbeat + bầu master**,
  state để ở Redis (`node_state`), giao tiếp nội bộ qua `internal_router` + shared secret.

Bên NestJS: **WebSocketGateway (socket.io) + ioredis pub/sub**, **BullMQ** cho queue,
**@nestjs/schedule** cho cron. Nguyên tắc nghiệp vụ giữ nguyên 100%.

---

## 4.1 RedisModule — client dùng chung

Nhiều nơi cần Redis (pub/sub, bitmap online, node_state, BullMQ). Tạo một provider singleton
giống cách FastAPI có `get_redis()`.

```typescript
// src/redis/redis.module.ts
import { Global, Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import Redis from 'ioredis';

export const REDIS = Symbol('REDIS');
export const REDIS_SUB = Symbol('REDIS_SUB'); // kết nối riêng cho subscribe (bắt buộc tách)

@Global()
@Module({
  providers: [
    { provide: REDIS, inject: [ConfigService], useFactory: (c: ConfigService) => new Redis(c.get('REDIS_URL')) },
    { provide: REDIS_SUB, inject: [ConfigService], useFactory: (c: ConfigService) => new Redis(c.get('REDIS_URL')) },
  ],
  exports: [REDIS, REDIS_SUB],
})
export class RedisModule {}
```

> Lưu ý: một kết nối ioredis đang ở chế độ `subscribe` thì không dùng cho lệnh thường được →
> luôn tách connection publish và subscribe (giống bên Python tách client sync và `redis.asyncio`).

## 4.2 WebSocket Gateway ~ `ConnectionManager`

FastAPI `ConnectionManager` map `user_id -> set[WebSocket]` (một user nhiều tab). NestJS
dùng `@WebSocketGateway`. Điểm nhẹ nhõm hơn: Node một event loop nên **không cần** trò
`bind_loop()` / `run_coroutine_threadsafe` — cứ `emit` thẳng.

```typescript
// src/realtime/realtime.gateway.ts
import {
  OnGatewayConnection, OnGatewayDisconnect, WebSocketGateway, WebSocketServer,
} from '@nestjs/websockets';
import { Server, Socket } from 'socket.io';
import { JwtService } from '@nestjs/jwt';

@WebSocketGateway({ cors: true })
export class RealtimeGateway implements OnGatewayConnection, OnGatewayDisconnect {
  @WebSocketServer() server: Server;

  constructor(private readonly jwt: JwtService) {}

  // socket.io hỗ trợ "room" theo userId -> khỏi tự quản Map như ConnectionManager
  async handleConnection(client: Socket) {
    try {
      const token = client.handshake.auth?.token ?? client.handshake.query?.token;
      const payload = await this.jwt.verifyAsync(token as string);
      const userId = payload.jti;
      client.data.userId = userId;
      client.join(`user:${userId}`);      // ~ manager.add(user_id, ws)
      // TODO: đánh dấu online (bitmap) nếu đây là socket đầu tiên của user
    } catch {
      client.disconnect();
    }
  }

  handleDisconnect(client: Socket) {
    // socket.io tự rời room; nếu user hết socket -> đánh dấu offline
  }

  // Đẩy tin tới mọi socket của 1 user (~ manager.dispatch_to_user)
  sendToUser(userId: string, event: string, payload: unknown) {
    this.server.to(`user:${userId}`).emit(event, payload);
  }
}
```

Ánh xạ:

| FastAPI | NestJS (socket.io) |
|---------|--------------------|
| `ConnectionManager._connections: dict[user_id, set[ws]]` | room `user:{id}` (socket.io tự quản) |
| `manager.add()` trả "socket đầu tiên?" | so số socket trong room (`server.in(room).allSockets()`) |
| `manager.dispatch_to_user()` | `server.to('user:'+id).emit()` |
| `bind_loop()` + `run_coroutine_threadsafe` | không cần (single event loop) |

## 4.3 Cầu nối Redis → WebSocket ~ `redis_bridge`

Vấn đề: khi chạy **nhiều process/replica**, user A nối socket ở process 1, nhưng sự kiện lại
sinh ở process 2. FastAPI giải quyết bằng: process nào cũng **subscribe** kênh
`ws:user:*`, ai có socket của user đó thì đẩy xuống. NestJS làm y hệt với ioredis pub/sub.

```typescript
// src/realtime/redis-bridge.service.ts  ~ run_ws_redis_bridge()
import { Inject, Injectable, OnModuleInit } from '@nestjs/common';
import Redis from 'ioredis';
import { REDIS_SUB } from '../redis/redis.module';
import { RealtimeGateway } from './realtime.gateway';

const PREFIX = 'ws:user:'; // ~ WS_REDIS_CHANNEL_PREFIX

@Injectable()
export class RedisBridgeService implements OnModuleInit {
  constructor(
    @Inject(REDIS_SUB) private readonly sub: Redis,
    private readonly gateway: RealtimeGateway,
  ) {}

  async onModuleInit() {
    await this.sub.psubscribe(`${PREFIX}*`);
    this.sub.on('pmessage', (_pattern, channel, data) => {
      const userId = channel.slice(PREFIX.length);   // "ws:user:abc" -> "abc"
      try {
        this.gateway.sendToUser(userId, 'message', JSON.parse(data));
      } catch { /* bỏ payload hỏng, giống bên Python */ }
    });
  }
}
```

Bên phát tin (service/worker) chỉ cần `publish`:

```typescript
// nơi có sự kiện: await redis.publish(`ws:user:${userId}`, JSON.stringify(payload));
```

> **Cách gọn hơn cho production**: dùng `@socket.io/redis-adapter`. Khi đó socket.io tự đồng
> bộ giữa các node qua Redis, không cần viết bridge tay. Nhưng viết tay như trên bám sát
> `redis_bridge` hiện có và dễ hiểu bản chất hơn.

## 4.4 Online status (Redis BITMAP) ~ `online_status_service`

Giữ nguyên thiết kế: key `online:users` là bitmap, mỗi user có `bit_index`. Set bit khi
online, clear khi offline, `BITCOUNT` để đếm.

```typescript
// trích service online
async markOnline(bitIndex: number) {
  await this.redis.setbit('online:users', bitIndex, 1); // ~ SETBIT
}
async markOffline(bitIndex: number) {
  await this.redis.setbit('online:users', bitIndex, 0);
}
async countOnline(): Promise<number> {
  return this.redis.bitcount('online:users');          // ~ BITCOUNT
}
```

Reconciliation đa-process (PA2) — mỗi process báo cáo set online của mình rồi beat dựng lại
bitmap — làm bằng một cron job (4.6) đúng như Celery beat `reconcile-online-bitmap`.

## 4.5 Background queue ~ Celery → BullMQ

Celery task (`acks_late=True`, retry, JSON-only) ánh xạ sang **BullMQ**: producer add job,
processor xử lý, cấu hình `attempts`/`backoff` cho retry.

```typescript
// src/queue/queue.module.ts  ~ celery_app config (broker/backend Redis)
import { Module } from '@nestjs/common';
import { BullModule } from '@nestjs/bullmq';
import { ConfigService } from '@nestjs/config';

@Module({
  imports: [
    BullModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (c: ConfigService) => ({
        connection: { url: c.get('REDIS_URL') },
        defaultJobOptions: {
          attempts: c.get('MQ_MAX_RETRIES') ?? 3,        // ~ MQ_MAX_RETRIES
          backoff: { type: 'exponential', delay: 2000 }, // ~ task_default_retry_delay
          removeOnComplete: 1000,                          // ~ result_expires
        },
      }),
    }),
    BullModule.registerQueue({ name: 'alarm' }, { name: 'upload' }, { name: 'online' }),
  ],
  exports: [BullModule],
})
export class QueueModule {}
```

```typescript
// src/alarms/alarm.processor.ts  ~ @celery_app.task(name="alarm.drain_outbox")
import { Processor, WorkerHost } from '@nestjs/bullmq';
import { Job } from 'bullmq';
import { OutboxDispatcher } from './outbox.dispatcher';

@Processor('alarm', { concurrency: 1 }) // ~ worker_prefetch_multiplier=1
export class AlarmProcessor extends WorkerHost {
  constructor(private readonly dispatcher: OutboxDispatcher) { super(); }

  async process(job: Job) {
    // Job có thể chạy LẠI (at-least-once ~ acks_late) -> xử lý phải idempotent
    switch (job.name) {
      case 'drain_outbox': return this.dispatcher.drain();
      // ...
    }
  }
}
```

Ánh xạ khái niệm:

| Celery | BullMQ |
|--------|--------|
| broker + backend Redis | `connection` Redis |
| `@task(name=...)` | `Queue` + `@Processor` với `job.name` |
| `.delay()` / `.apply_async()` | `queue.add(name, data, opts)` |
| `task_acks_late=True` | BullMQ mặc định giữ job đến khi xử lý xong (at-least-once) |
| `max_retries` / `retry_delay` | `attempts` + `backoff` |
| `task_always_eager` (test) | trong test: gọi thẳng processor, hoặc dùng in-memory |
| worker riêng `celery -A ... worker` | worker chạy cùng process hoặc process riêng |

## 4.6 Cron / beat ~ Celery beat → @nestjs/schedule

`celery_app.conf.beat_schedule` liệt kê các job định kỳ. NestJS dùng decorator `@Cron`/
`@Interval`. Bên trong chỉ cần **đẩy job vào queue** (giữ tách biệt lịch và xử lý).

```typescript
// src/alarms/alarm.scheduler.ts  ~ beat_schedule
import { Injectable } from '@nestjs/common';
import { Cron, Interval } from '@nestjs/schedule';
import { InjectQueue } from '@nestjs/bullmq';
import { Queue } from 'bullmq';
import { ConfigService } from '@nestjs/config';

@Injectable()
export class AlarmScheduler {
  constructor(
    @InjectQueue('alarm') private readonly alarm: Queue,
    private readonly cfg: ConfigService,
  ) {}

  @Interval(2000)                       // ~ "drain-outbox": OUTBOX_DRAIN_INTERVAL
  drainOutbox() { this.alarm.add('drain_outbox', {}); }

  @Interval(5000)                       // ~ "emit-heartbeat": HEARTBEAT_INTERVAL
  emitHeartbeat() {
    if (this.cfg.get('NODE_ROLE') !== 'master') return; // skip ở slave (như bên Python)
    this.alarm.add('emit_heartbeat', {});
  }

  @Interval(5000)                       // ~ "check-master-alive"
  checkMaster() {
    if (this.cfg.get('NODE_ROLE') === 'master') return;  // skip ở master
    this.alarm.add('check_master_alive', {});
  }
}
```

| Celery beat entry | @nestjs/schedule |
|-------------------|------------------|
| `reconcile-online-bitmap` (60s) | `@Interval(60000)` |
| `drain-outbox` | `@Interval(OUTBOX_DRAIN_INTERVAL)` |
| `emit-heartbeat` / `check-master-alive` | `@Interval(HEARTBEAT_INTERVAL)` + check role |
| `cleanup-stale-uploads` | `@Cron('0 * * * *')` (mỗi giờ) |

> **Cảnh báo đa-replica**: nếu chạy nhiều instance, mỗi instance sẽ chạy `@Cron` của riêng nó
> → job định kỳ bị nhân bản. Celery beat né bằng cách chỉ chạy **một** beat. Bên NestJS,
> dùng khoá phân tán (Redis lock) hoặc chỉ định một instance "scheduler". Đây chính là lý do
> tồn tại cơ chế master/slave ở 4.8.

## 4.7 Upload file lớn (S3 multipart) ~ `upload_service` + `upload_tasks`

Giữ nguyên luồng: khởi tạo phiên (`initiate multipart`), FE upload từng part (presigned URL),
`complete multipart`, và beat dọn phiên quá hạn (`abort`).

```typescript
// dùng @aws-sdk/client-s3
import {
  S3Client, CreateMultipartUploadCommand, UploadPartCommand,
  CompleteMultipartUploadCommand, AbortMultipartUploadCommand,
} from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';

// initiate -> lưu upload_session (uploadId) vào DB
// mỗi part -> presign UploadPartCommand trả URL cho FE PUT trực tiếp lên S3/MinIO
// complete -> CompleteMultipartUploadCommand với danh sách {PartNumber, ETag}
// cron cleanup -> AbortMultipartUploadCommand cho phiên quá UPLOAD_SESSION_TTL
```

Ràng buộc S3 giữ nguyên như `config.py`: part (trừ part cuối) ≥ 5MB, ≤ 10000 part, tổng ≤ 5GB.

## 4.8 Alarm phân tán (Phase 9) — outbox + heartbeat + bầu master

Đây là phần tinh hoa. Kiến trúc: **1 master + N slave**, mỗi node có DB riêng (hoặc schema
riêng) + dùng chung Redis. Ba cơ chế:

### (a) Outbox pattern — `outbox_dispatcher`

Thay vì gọi HTTP tới node khác ngay trong request (dễ mất tin nếu node đích chết), ta **ghi
sự kiện vào bảng `alarm_outbox`** trong **cùng transaction** với nghiệp vụ. Một job định kỳ
(`drain_outbox`) quét các row `PENDING` tới hạn và gửi đi; gửi thất bại thì tăng
`next_attempt_at` để thử lại (retry có backoff).

```typescript
// src/alarms/outbox.dispatcher.ts  ~ OutboxDispatcher.drain()
@Injectable()
export class OutboxDispatcher {
  constructor(
    @InjectRepository(AlarmOutbox) private readonly repo: Repository<AlarmOutbox>,
    private readonly http: HttpService,
    private readonly cfg: ConfigService,
  ) {}

  async drain() {
    const now = Math.floor(Date.now() / 1000);
    const rows = await this.repo.find({
      where: { status: OutboxStatus.PENDING, nextAttemptAt: LessThanOrEqual(now) },
      order: { createdAt: 'ASC' },
      take: this.cfg.get('OUTBOX_BATCH_SIZE') ?? 50,
    });
    for (const row of rows) {
      try {
        await firstValueFrom(this.http.post(this.targetUrl(row), row.payload, {
          headers: { 'X-Node-Secret': this.cfg.get('NODE_SHARED_SECRET') }, // shared secret
        }));
        row.status = OutboxStatus.SENT;
      } catch {
        row.attempts += 1;
        row.nextAttemptAt = now + 2 ** row.attempts; // backoff, giống dispatcher hiện tại
      }
      await this.repo.save(row);
    }
    return { drained: rows.length };
  }
}
```

Điểm mấu chốt: **ghi outbox + nghiệp vụ trong CÙNG một `dataSource.transaction()`** (2.4) →
đảm bảo "hoặc cả hai cùng có, hoặc không cái nào" (không mất sự kiện, không gửi thừa).

### (b) Heartbeat + bầu master — `alarm_tasks` + `node_state`

- Master định kỳ POST `/internal/heartbeat` tới mọi slave (kèm shared secret).
- Slave lưu `last_heartbeat_at` vào Redis (`node_state`).
- Slave định kỳ `check_master_alive`: nếu quá hạn không nghe heartbeat → slave có priority cao
  nhất **tự phong làm acting master** (`set_acting_master(true)`).

```typescript
// src/alarms/node-state.service.ts  ~ node_state.py (state ở Redis)
@Injectable()
export class NodeStateService {
  constructor(@Inject(REDIS) private readonly redis: Redis, private readonly cfg: ConfigService) {}
  private hbKey = () => `node:${this.cfg.get('NODE_ID')}:last_heartbeat_at`;
  private amKey = () => `node:${this.cfg.get('NODE_ID')}:acting_master`;

  setHeartbeat(ts: number) { return this.redis.set(this.hbKey(), ts); }
  async getHeartbeat() { return +((await this.redis.get(this.hbKey())) ?? 0); }
  setActingMaster(f: boolean) { return this.redis.set(this.amKey(), f ? '1' : '0'); }
  async isActingMaster() { return (await this.redis.get(this.amKey())) === '1'; }
}
```

> Vì sao state để ở Redis? Heartbeat được **API process** ghi (khi nhận POST), nhưng
> `check_master_alive` chạy ở **worker/scheduler process**. Hai process khác nhau → cần
> shared state. Đúng lý do như comment trong `node_state.py`.

### (c) Internal controller ~ `internal_router` (bảo vệ bằng shared secret)

```typescript
// src/alarms/internal.controller.ts  ~ internal_router.py
@Controller('internal')
@UseGuards(NodeSecretGuard)   // guard so header X-Node-Secret == NODE_SHARED_SECRET
export class InternalController {
  constructor(private readonly nodeState: NodeStateService, private readonly alarms: AlarmsService) {}

  @Post('heartbeat')                          // master -> slave
  async heartbeat(@Body() body: HeartbeatDto) {
    await this.nodeState.setHeartbeat(Math.floor(Date.now() / 1000));
    return { ok: true };
  }

  @Post('alarms')                             // nhận alarm lan truyền từ node khác
  receiveAlarm(@Body() dto: InternalAlarmDto) { return this.alarms.applyRemote(dto); }
}
```

```typescript
// src/alarms/guards/node-secret.guard.ts  ~ kiểm X-Node-Secret
@Injectable()
export class NodeSecretGuard implements CanActivate {
  constructor(private readonly cfg: ConfigService) {}
  canActivate(ctx: ExecutionContext): boolean {
    const req = ctx.switchToHttp().getRequest();
    if (req.headers['x-node-secret'] !== this.cfg.get('NODE_SHARED_SECRET'))
      throw new UnauthorizedException('BAD_NODE_SECRET');
    return true;
  }
}
```

Cấu hình node qua biến môi trường, **giống hệt** docker-compose hiện tại: `NODE_ROLE`,
`NODE_ID`, `NODE_PRIORITY`, `MASTER_URL`, `SLAVE_URLS`, `NODE_SHARED_SECRET`. Xem file 5 để
dựng compose multi-node.

### Tổng kết luồng một cảnh báo

```
Slave nhận sự cố
  └─(1 transaction)─> lưu alarm + ghi row outbox(PENDING) vào DB local
scheduler.drain_outbox (mỗi 2s)
  └─> đọc outbox PENDING -> POST /internal/alarms tới master (kèm shared secret)
       ├─ thành công -> mark SENT
       └─ thất bại   -> tăng attempts + next_attempt_at (retry backoff)
master nhận /internal/alarms
  └─> lưu + broadcast lại xuống các slave khác (cũng qua outbox của master)
node có socket của user liên quan
  └─> publish 'ws:user:{id}' -> redis-bridge -> gateway.emit -> client thấy cảnh báo
```

---

**Tiếp theo →** [`05-devops-va-cau-hinh.md`](05-devops-va-cau-hinh.md): config, logging, Docker, compose, CI/CD.
