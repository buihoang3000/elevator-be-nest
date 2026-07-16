# 1. Ví dụ mẫu đầu–cuối: Feature **Incident** (NestJS)

File này là **bản dựng chi tiết một feature hoàn chỉnh** để bạn làm mẫu, rồi lặp lại y hệt
cho các feature khác (Elevator, Contract, Maintenance, Notification...). Chọn **Incident**
vì nó chạm gần như mọi tầng: CRUD, phân trang, tìm kiếm, thống kê, **transaction nhiều bảng**,
**commit rồi mới enqueue side-effect**, **background job có retry + idempotency**, và
**đẩy realtime qua WebSocket**.

> Cấu trúc thư mục tổng, convention đặt tên, DI, ValidationPipe, ResponseDto, Exception Filter
> đã mô tả ở [`README.md`](README.md). File này tập trung vào **code thật của một module**.

---

## 0. Feature Incident làm gì? (đọc code FastAPI để hiểu yêu cầu)

Bên FastAPI, một `Incident` (sự cố thang máy) có luồng nghiệp vụ như sau:

```
POST /incidents  (tạo sự cố)
  │
  ▼  IncidentService.create_incident()  ── 1 TRANSACTION:
  │     ├─ INSERT incidents
  │     ├─ flush() để có id
  │     └─ NẾU priority = HIGH  ->  AlarmService.raise_alarm_for_incident()
  │                                  (INSERT alarms + alarm_outbox — cùng transaction)
  │     └─ commit()   ← nghiệp vụ chính xong ở đây
  │
  ▼  SAU commit: enqueue job "process side-effects" (CHỈ truyền incident_id)
  │
  ▼  Worker (BullMQ/Celery) xử lý bất đồng bộ:
        ├─ 1) REINDEX vào search index (idempotent)
        └─ 2) NOTIFY: tạo notification cho admin + operator, rồi
              publish qua Redis pub/sub -> WebSocket -> client thấy ngay
```

Các **quyết định thiết kế** (KD) trong code gốc mà ta phải giữ nguyên khi sang NestJS:

| Mã | Quyết định | Vì sao |
|----|-----------|--------|
| KD-01 | Chỉ `priority = HIGH` mới sinh alarm | tránh spam cảnh báo |
| KD-02 | Job **chỉ nhận `incidentId` (string)**, không nhận ORM object | object không serialize được, dễ stale |
| KD-03 | Worker **tự mở connection/tx riêng**, không dùng cái của request | request đã kết thúc khi job chạy |
| KD-04 | **Commit nghiệp vụ chính TRƯỚC, enqueue side-effect SAU** | không để job chạy trên dữ liệu chưa commit |
| KD-05 | Notify bọc **idempotency** (key gắn `updatedAt`) | job chạy lại (retry) không tạo notify trùng |
| KD-08 | Hết retry → log **dead-letter** | Redis broker không có DLQ thật |
| KD-10 | Reindex vốn idempotent (xoá posting cũ rồi insert lại) | retry an toàn |

Giữ đúng bảng này là giữ đúng "linh hồn" của feature.

---

## 1. Enums — `src/common/enums/incident.enum.ts`

Bám `app/models/enums.py`. Giữ **nguyên giá trị số** để dữ liệu tương thích với bản FastAPI.

```typescript
// src/common/enums/incident.enum.ts
// ~ IncidentPriorityEnum / IncidentStatusEnum trong enums.py
export enum IncidentPriority {
  HIGH = 1,
  MEDIUM = 2,
  LOW = 3,
}

export enum IncidentStatus {
  NEW = 1,
  IN_PROGRESS = 2,
  IN_REVIEW = 3,
  CLOSE = 4,
  REOPEN = 5,
}
```

**Giải thích:** TypeScript `enum` số ánh xạ 1–1 với `IntEnum` của Python. Cột DB kiểu `enum`
sẽ lưu đúng các số này (xem entity). Không đổi giá trị, không đổi thứ tự.

---

## 2. Entity — `src/incidents/entities/incident.entity.ts`

Bám `app/models/incident_model.py`. Chú ý 3 quan hệ khoá ngoại (elevator, reporter,
updated_by) và hai mốc thời gian kiểu `bigint` (unix giây).

```typescript
// src/incidents/entities/incident.entity.ts
import { Entity, Column, ManyToOne, JoinColumn } from 'typeorm';
import { UuidBaseEntity } from '../../common/entities/base.entity';
import { IncidentPriority, IncidentStatus } from '../../common/enums/incident.enum';
import { Elevator } from '../../elevators/entities/elevator.entity';
import { User } from '../../users/entities/user.entity';

@Entity('incidents')                                  // ~ __tablename__ = "incidents"
export class Incident extends UuidBaseEntity {
  @Column({ type: 'varchar', length: 255 })
  title: string;

  // FK -> elevators.id, xoá thang máy thì xoá luôn sự cố (CASCADE)
  @Column({ type: 'uuid' })
  elevatorId: string;

  @Column({ type: 'varchar', length: 255, nullable: true })
  description: string | null;

  // FK -> users.id, xoá user thì để NULL (SET NULL)
  @Column({ type: 'uuid', nullable: true })
  reporterUserId: string | null;

  @Column({ type: 'enum', enum: IncidentPriority, default: IncidentPriority.LOW })
  priority: IncidentPriority;

  @Column({ type: 'enum', enum: IncidentStatus, default: IncidentStatus.NEW })
  status: IncidentStatus;

  @Column({ type: 'uuid', nullable: true })
  updatedBy: string | null;

  // ===== Quan hệ (tương đương relationship(..., lazy="selectin")) =====
  // eager: true -> TypeORM tự load kèm mỗi khi findOne/find (giống selectin của SQLAlchemy).
  @ManyToOne(() => Elevator, { eager: true, onDelete: 'CASCADE' })
  @JoinColumn({ name: 'elevatorId' })
  elevator: Elevator;

  @ManyToOne(() => User, { eager: true, onDelete: 'SET NULL', nullable: true })
  @JoinColumn({ name: 'reporterUserId' })
  reportedUser: User | null;

  @ManyToOne(() => User, { eager: true, onDelete: 'SET NULL', nullable: true })
  @JoinColumn({ name: 'updatedBy' })
  updatedByUser: User | null;
}
```

**Giải thích từng điểm:**
- `elevatorId` là cột thật; `elevator` là quan hệ. Ta khai báo cả hai (giống SQLAlchemy có
  `elevator_id` + `relationship`). `@JoinColumn({ name: 'elevatorId' })` nối chúng.
- `eager: true` ≈ `lazy="selectin"` bên Python: mỗi lần `findOne` sẽ tự nạp kèm quan hệ,
  khỏi lo lỗi lazy-load ngoài session (Node async nên lazy-load rất dễ vỡ).
- `onDelete` ánh xạ đúng `ondelete` của FK: `CASCADE` cho elevator, `SET NULL` cho user.
- `UuidBaseEntity` (định nghĩa ở [`02-database-va-orm.md`](02-database-va-orm.md)) đã lo `id`
  (UUID 36 ký tự do DB sinh), `createdAt`, `updatedAt` (`datetime`, TypeORM tự quản qua
  `@CreateDateColumn`/`@UpdateDateColumn`). Vì id do DB sinh nên chỉ có sau `save()`.

---

## 3. DTO — validate input & hình dạng output

Bám `app/schemas/incident_schema.py`. Pydantic gộp validate + serialize; NestJS tách:
**DTO vào** dùng `class-validator`, **DTO ra** chỉ là hình dạng + `class-transformer`.

```typescript
// src/incidents/dto/create-incident.dto.ts  ~ IncidentCreate
import { IsEnum, IsOptional, IsString, IsUUID, MaxLength } from 'class-validator';
import { IncidentPriority, IncidentStatus } from '../../common/enums/incident.enum';

export class CreateIncidentDto {
  @IsString() @MaxLength(255)
  title: string;

  @IsOptional() @IsString() @MaxLength(255)
  description?: string;

  @IsEnum(IncidentPriority)
  priority: IncidentPriority;

  @IsEnum(IncidentStatus)
  status: IncidentStatus;

  @IsUUID()                         // ~ elevator_id: UUID (Pydantic)
  elevatorId: string;
}
```

```typescript
// src/incidents/dto/update-incident.dto.ts  ~ IncidentUpdate (mọi field optional)
import { PartialType, OmitType } from '@nestjs/mapped-types';
import { CreateIncidentDto } from './create-incident.dto';

// Tất cả field thành optional, và bỏ elevatorId (không cho đổi thang máy khi update).
export class UpdateIncidentDto extends PartialType(
  OmitType(CreateIncidentDto, ['elevatorId'] as const),
) {}
```

```typescript
// src/incidents/dto/incident-response.dto.ts  ~ IncidentResponse
import { Expose, Type } from 'class-transformer';

export class IncidentResponseDto {
  @Expose() id: string;
  @Expose() title: string;
  @Expose() description: string | null;
  @Expose() priority: number;
  @Expose() status: number;
  @Expose() createdAt: Date;
  @Expose() updatedAt: Date;
  @Expose() @Type(() => Object) elevator: any;         // hoặc ElevatorResponseDto
  @Expose() @Type(() => Object) updatedByUser: any | null;
}

export class IncidentListResponseDto {
  items: IncidentResponseDto[];
  total: number;
}

export class IncidentStatisticDto {
  total = 0; new = 0; inProgress = 0; inReview = 0; close = 0; reopen = 0;
}
```

**Giải thích:**
- `PartialType` + `OmitType` = cách NestJS tái dùng DTO (giống `IncidentUpdate` chỉ khai lại
  các field optional). Không cần gõ lại từng field.
- `@IsUUID()` thay cho việc Pydantic tự parse `UUID`. Trong service ta bỏ dấu `-` để thành
  32-hex khớp PK (giống `.hex` bên Python).
- DTO ra dùng `@Expose()` + `ClassSerializerInterceptor` để chỉ trả field mong muốn (tránh
  lộ password của user lồng trong quan hệ). Đây là bản NestJS của `model_config =
  {"from_attributes": True}`.

---

## 4. Repository — `src/incidents/incidents.repository.ts`

Bám `app/repositories/incident_repository.py`. **Nguyên tắc vàng: repo KHÔNG commit.** Chỉ
build query, đọc/ghi. Commit để service lo (mục 5).

```typescript
// src/incidents/incidents.repository.ts
import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { In, Repository } from 'typeorm';
import { Incident } from './entities/incident.entity';
import { IncidentStatus } from '../common/enums/incident.enum';

@Injectable()
export class IncidentsRepository {
  constructor(
    @InjectRepository(Incident) private readonly repo: Repository<Incident>,
  ) {}

  // ~ list_recent: mới nhất trước, phân trang
  listRecent(skip: number, limit: number) {
    return this.repo.find({ order: { createdAt: 'DESC' }, skip, take: limit });
  }

  // ~ count_all
  countAll(): Promise<number> {
    return this.repo.count();
  }

  // ~ get_by_ids: WHERE id IN (...) — index seek trên PK, nhanh
  getByIds(ids: string[]) {
    return this.repo.find({ where: { id: In(ids) } });
  }

  // ~ get_by_id
  getById(id: string) {
    return this.repo.findOne({ where: { id } });
  }

  // ~ get_statistics: đếm theo từng status trong 1 query (CASE WHEN)
  async getStatistics() {
    const qb = this.repo.createQueryBuilder('i').select('COUNT(*)', 'total');
    const map: Record<string, IncidentStatus> = {
      new: IncidentStatus.NEW,
      inProgress: IncidentStatus.IN_PROGRESS,
      inReview: IncidentStatus.IN_REVIEW,
      close: IncidentStatus.CLOSE,
      reopen: IncidentStatus.REOPEN,
    };
    for (const [alias, st] of Object.entries(map)) {
      qb.addSelect(`SUM(CASE WHEN i.status = ${st} THEN 1 ELSE 0 END)`, alias);
    }
    return qb.getRawOne<Record<string, string>>(); // MySQL trả string -> ép Number ở service
  }
}
```

**Lưu ý transaction:** các hàm CRUD ghi (`create`/`update`/`delete`) **không** đặt ở repo,
vì chúng cần nằm trong transaction do service điều phối. Repo chỉ có hàm đọc + hàm build.
Khi ghi trong transaction, service dùng `manager` (xem mục 5) — đó là lý do repo trên chỉ
có query đọc, giống `incident_repository.py` (add/delete ở đó cũng chỉ `db.add`/`db.delete`,
không commit).

---

## 5. Service — trái tim nghiệp vụ (transaction + commit-rồi-enqueue)

Đây là file quan trọng nhất, bám sát `incident_service.py`. Chú ý cực kỹ **thứ tự**:
mở transaction → ghi incident (+ alarm nếu HIGH) → **commit** → **rồi mới** enqueue job.

```typescript
// src/incidents/incidents.service.ts
import {
  Injectable, NotFoundException,
} from '@nestjs/common';
import { InjectQueue } from '@nestjs/bullmq';
import { Queue } from 'bullmq';
import { DataSource } from 'typeorm';
import { IncidentsRepository } from './incidents.repository';
import { ElevatorsRepository } from '../elevators/elevators.repository';
import { AlarmService } from '../alarms/alarm.service';
import { SearchIndexService } from '../search/search-index.service';
import { Incident } from './entities/incident.entity';
import { Elevator } from '../elevators/entities/elevator.entity';
import { Alarm } from '../alarms/entities/alarm.entity';
import { IncidentPriority } from '../common/enums/incident.enum';
import { CreateIncidentDto } from './dto/create-incident.dto';
import { UpdateIncidentDto } from './dto/update-incident.dto';

// Id giờ là UUID chuẩn 36 ký tự (DB sinh) -> khớp thẳng @Param(ParseUUIDPipe),
// KHÔNG cần chuyển 32-hex như bản FastAPI. Vì vậy bỏ helper toHex().

@Injectable()
export class IncidentsService {
  constructor(
    private readonly dataSource: DataSource,            // để mở transaction thủ công
    private readonly repo: IncidentsRepository,
    private readonly elevatorsRepo: ElevatorsRepository,
    private readonly search: SearchIndexService,
    private readonly alarmService: AlarmService,
    @InjectQueue('incident') private readonly queue: Queue, // ~ Celery incident task
  ) {}

  // ---------- READ ----------
  async getAll(search: string | undefined, page = 1, pageSize = 10) {
    if (search) return this.searchIncidents(search, page, pageSize); // qua inverted index
    const skip = (page - 1) * pageSize;
    const [total, items] = await Promise.all([
      this.repo.countAll(),
      this.repo.listRecent(skip, pageSize),
    ]);
    return { total, items };
  }

  // ~ _search_incidents: tìm qua index rồi GIỮ ĐÚNG thứ tự ranking
  private async searchIncidents(q: string, page: number, pageSize: number) {
    const { entityIds, total } = await this.search.search(q, page, pageSize);
    if (!entityIds.length) return { total, items: [] };
    const rows = await this.repo.getByIds(entityIds);
    const byId = new Map(rows.map((r) => [r.id, r]));
    // DB trả không theo rank -> sắp lại theo thứ tự entityIds (giống code gốc)
    const ordered = entityIds.map((id) => byId.get(id)).filter(Boolean);
    return { total, items: ordered };
  }

  async getById(id: string): Promise<Incident> {
    const incident = await this.repo.getById(id);
    if (!incident) throw new NotFoundException('INCIDENT_NOT_FOUND');
    return incident;
  }

  async getStatistics() {
    const r = await this.repo.getStatistics();
    const n = (v: string | undefined) => Number(v ?? 0);
    return {
      total: n(r?.total), new: n(r?.new), inProgress: n(r?.inProgress),
      inReview: n(r?.inReview), close: n(r?.close), reopen: n(r?.reopen),
    };
  }

  // ---------- CREATE (transaction + KD-01/04) ----------
  async create(dto: CreateIncidentDto): Promise<Incident> {
    // dataSource.transaction: throw ở đâu -> rollback CẢ CỤM. Return -> commit.
    const incident = await this.dataSource.transaction(async (manager) => {
      // Xác minh elevator tồn tại (~ get_verified_elevator)
      const elevator = await manager.findOne(Elevator, {
        where: { id: dto.elevatorId },
      });
      if (!elevator) throw new NotFoundException('ELEVATOR_NOT_FOUND');

      const entity = manager.create(Incident, {
        elevatorId: dto.elevatorId,
        title: dto.title,
        description: dto.description ?? null,
        priority: dto.priority,
        status: dto.status,
      });
      await manager.save(entity); // INSERT — đã có id (BeforeInsert sinh sẵn)

      // KD-01: CHỈ HIGH mới sinh alarm. KD-04: alarm + outbox CÙNG transaction với incident.
      if (entity.priority === IncidentPriority.HIGH) {
        await this.alarmService.raiseForIncident(manager, entity); // dùng CHUNG manager
      }
      return entity;
    }); // <-- COMMIT ở đây (nghiệp vụ chính xong)

    // KD-04: enqueue SAU commit. KD-02: CHỈ truyền id (string), không truyền entity.
    await this.queue.add('process_side_effects', { incidentId: incident.id });
    return incident;
  }

  // ---------- UPDATE (patch + có thể sinh alarm) ----------
  async update(id: string, dto: UpdateIncidentDto, updatedBy: string): Promise<Incident> {
    const incident = await this.dataSource.transaction(async (manager) => {
      const entity = await manager.findOne(Incident, { where: { id } });
      if (!entity) throw new NotFoundException('INCIDENT_NOT_FOUND');

      // Patch: chỉ gán field có trong dto (~ model_dump(exclude_unset=True))
      Object.assign(entity, dto);
      entity.updatedBy = updatedBy;
      // KHÔNG tự set updatedAt — @UpdateDateColumn tự cập nhật khi save().

      // Nếu update đẩy lên HIGH và chưa có alarm -> sinh alarm (cùng transaction)
      if (entity.priority === IncidentPriority.HIGH) {
        const existed = await manager.findOne(Alarm, { where: { incidentId: entity.id } });
        if (!existed) await this.alarmService.raiseForIncident(manager, entity);
      }
      await manager.save(entity);
      return entity;
    });

    await this.queue.add('process_side_effects', { incidentId: incident.id });
    return incident;
  }

  // ---------- DELETE (xoá index + xoá incident trong 1 tx) ----------
  async remove(id: string): Promise<void> {
    await this.dataSource.transaction(async (manager) => {
      const entity = await manager.findOne(Incident, { where: { id } });
      if (!entity) throw new NotFoundException('INCIDENT_NOT_FOUND');
      // xoá posting index + xoá incident — MỘT commit cho cả hai (~ remove(commit=False))
      await this.search.remove(id, manager);
      await manager.remove(entity);
    });
  }
}
```

**Giải thích những điểm sống–còn:**

1. **`dataSource.transaction(async (manager) => {...})`** thay cho cặp `db.commit()/rollback()`
   thủ công. Mọi thao tác ghi bên trong dùng **`manager`** (không dùng `this.repo`) để chắc
   chắn nằm chung một transaction. Callback `return` → commit; `throw` → rollback tự động.
   Đây chính là bản NestJS của khối `try/except` + `commit()/rollback()` trong `create_incident`.

2. **`alarmService.raiseForIncident(manager, entity)`**: AlarmService nhận `manager` để ghi
   `alarms` + `alarm_outbox` **trong cùng transaction** (KD-04). Không được để AlarmService
   tự mở transaction riêng — nếu không, incident và alarm có thể "lệch pha" (một cái commit,
   một cái không).

3. **Commit trước, enqueue sau (KD-04):** `queue.add(...)` nằm **ngoài** `transaction()`, chạy
   sau khi đã commit. Nếu enqueue trong transaction rồi transaction rollback, worker sẽ chạy
   trên incident không tồn tại. Thứ tự này copy đúng `self.db.commit()` rồi mới
   `process_incident_side_effects.delay(...)`.

4. **Chỉ truyền `incidentId` (KD-02):** payload job là `{ incidentId }`, không phải cả entity.
   Worker tự load lại từ DB (mục 6). Entity không serialize sạch qua Redis và dễ stale.

---

## 6. Background processor — `src/incidents/incident.processor.ts`

Bám `app/tasks/incident_tasks.py`. Đây là **consumer** BullMQ: nhận `incidentId`, tự mở
transaction riêng (KD-03), chạy **reindex** (idempotent) + **notify** (bọc idempotency),
có **retry + dead-letter**.

```typescript
// src/incidents/incident.processor.ts
import { Processor, WorkerHost } from '@nestjs/bullmq';
import { Logger } from '@nestjs/common';
import { Job } from 'bullmq';
import { DataSource, EntityManager } from 'typeorm';
import { Incident } from './entities/incident.entity';
import { SearchIndexService } from '../search/search-index.service';
import { IdempotencyService } from '../idempotency/idempotency.service';
import { NotificationService } from '../notifications/notification.service';

@Processor('incident', {
  concurrency: 1,   // ~ worker_prefetch_multiplier = 1
})
export class IncidentProcessor extends WorkerHost {
  private readonly logger = new Logger(IncidentProcessor.name);
  private readonly maxRetries = 3; // ~ MQ_MAX_RETRIES

  constructor(
    private readonly dataSource: DataSource,        // KD-03: tự mở tx riêng
    private readonly search: SearchIndexService,
    private readonly idempotency: IdempotencyService,
    private readonly notifications: NotificationService,
  ) { super(); }

  async process(job: Job<{ incidentId: string }>): Promise<any> {
    if (job.name !== 'process_side_effects') return;
    const { incidentId } = job.data;

    // KD-03: connection/transaction RIÊNG của worker (không dùng của request đã đóng).
    return this.dataSource.transaction(async (manager) => {
      const incident = await manager.findOne(Incident, {
        where: { id: incidentId },
        relations: { elevator: { operators: true } }, // cần operators để notify
      });

      // Incident đã bị xoá giữa lúc enqueue và xử lý -> bỏ qua, KHÔNG retry.
      if (!incident) {
        this.logger.log(`incident ${incidentId} not found, skip side-effects`);
        return { incidentId, skipped: true };
      }

      // 1) REINDEX — idempotent (xoá posting cũ + insert lại), retry an toàn (KD-10).
      const text = [incident.title, incident.description].filter(Boolean).join(' ');
      await this.search.reindex(incident.id, text, manager);

      // 2) NOTIFY — bọc idempotency (KD-05). Key gắn updatedAt: mỗi lần incident đổi
      //    mới tạo notify mới; retry cùng updatedAt -> KHÔNG tạo trùng.
      // updatedAt là Date -> .getTime() cho số ổn định để nhét vào key/payload.
      const stamp = incident.updatedAt.getTime();
      const key = `incident-notify:${incident.id}:${stamp}`;
      await this.idempotency.run({
        key,
        method: 'TASK',
        path: 'incident.process_side_effects',
        payload: { incidentId: incident.id, updatedAt: stamp },
        handler: () => this.notifyIncident(manager, incident),
      });

      return { incidentId, skipped: false };
    });
  }

  // Chạy BÊN TRONG IdempotencyService.run -> trả dict serialize được để lưu replay.
  private async notifyIncident(manager: EntityManager, incident: Incident) {
    const adminIds = await this.notifications.getActiveAdminIds(manager);
    const operatorIds = (incident.elevator?.operators ?? []).map((o) => o.id);
    const recipientIds = [...new Set([...adminIds, ...operatorIds])];
    if (!recipientIds.length) return { created: 0 };

    const code = incident.elevator?.code ?? '';
    const notifiedIds = await this.notifications.createForUsers(manager, recipientIds, {
      entityType: 'INCIDENT',
      entityId: incident.id,
      type: 'INCIDENT_CREATED',
      title: incident.title,
      message: `New incident reported for elevator ${code}`,
    });

    // Đẩy realtime: publish qua Redis pub/sub -> bridge -> WebSocket (mục 7).
    await this.notifications.dispatch(notifiedIds);
    return { created: notifiedIds.length };
  }

  // ~ signal on_failure của Celery: log dead-letter khi hết retry (KD-08).
  onFailed(job: Job, err: Error) {
    if ((job.attemptsMade ?? 0) >= this.maxRetries) {
      this.logger.error(
        `DEAD-LETTER incident side-effect incident=${job.data.incidentId} ` +
        `(retries=${job.attemptsMade}) err=${err.message}`,
      );
    } else {
      this.logger.warn(
        `process_side_effects failed (retry ${job.attemptsMade}/${this.maxRetries}) ` +
        `incident=${job.data.incidentId} err=${err.message}`,
      );
    }
  }
}
```

Cấu hình retry (đăng ký queue trong module, mục 9) ánh xạ Celery:

| Celery (`@task(...)`) | BullMQ |
|-----------------------|--------|
| `max_retries=3` | `attempts: 4` (1 lần đầu + 3 retry) |
| `retry_backoff=True` (1s,2s,4s) | `backoff: { type: 'exponential', delay: 1000 }` |
| `retry_backoff_max=60` | BullMQ tự cap, hoặc custom backoff strategy |
| `retry_jitter=True` | custom backoff cộng nhiễu ngẫu nhiên |
| `acks_late=True` | mặc định BullMQ (job giữ đến khi xong) |
| `bind=True` + `self.request.retries` | `job.attemptsMade` |
| signal on_failure | `onFailed()` hook của `WorkerHost` |

**Giải thích cốt lõi:**
- **Tự mở transaction (KD-03):** worker chạy ở process/thời điểm khác request, nên `manager`
  của nó độc lập. Đúng như `db = SessionLocal(); ... finally: db.close()` bên Python.
- **Idempotency (KD-05):** `IdempotencyService.run` tra key trong bảng `idempotency_keys`:
  nếu đã có kết quả → trả lại luôn (không notify lần nữa); nếu chưa → chạy `handler` rồi lưu.
  Nhờ key gắn `updatedAt`, một incident cập nhật N lần tạo N notify hợp lệ, nhưng retry của
  **cùng một lần** thì không nhân bản.
- **Reindex idempotent (KD-10):** `reindex` xoá posting cũ rồi insert lại → chạy bao nhiêu
  lần cũng cho cùng kết quả, khỏi cần bọc idempotency.
- **Bỏ qua khi incident bị xoá:** trả về `skipped: true`, **không** throw → không retry vô ích.

---

## 7. Đẩy realtime — `NotificationService.dispatch` + WebSocket

`dispatch` **không** đẩy thẳng xuống socket, mà **publish qua Redis pub/sub** để process nào
đang giữ socket của user đó sẽ nhận và forward (chi tiết cơ chế ở
[`04-realtime-va-background.md`](04-realtime-va-background.md)).

```typescript
// trích NotificationService
async dispatch(userIds: string[]) {
  for (const userId of userIds) {
    // Kênh 'ws:user:{id}' — RedisBridgeService subscribe pattern 'ws:user:*'
    await this.redis.publish(`ws:user:${userId}`, JSON.stringify({
      type: 'NOTIFICATION',
      // ... nội dung notify
    }));
  }
}
```

**Vì sao qua Redis pub/sub?** Worker (nơi tạo notify) và process giữ WebSocket có thể là hai
process khác nhau. Publish lên Redis, mọi process API subscribe rồi ai có socket của user đó
thì `emit`. Đây đúng mô hình `redis_bridge` của bản FastAPI, chỉ đổi `redis.asyncio` → `ioredis`.

---

## 8. Controller — `src/incidents/incidents.controller.ts`

Bám `app/routers/incident_router.py`. Controller **mỏng**: nhận request, gọi service, bọc
`ResponseDto`. Guard phân quyền đặt ở cấp class (ADMIN), giống `dependencies=[Depends(...)]`.

```typescript
// src/incidents/incidents.controller.ts
import {
  Controller, Get, Post, Put, Delete, Body, Param, Query, HttpCode,
  ParseUUIDPipe, UseGuards,
} from '@nestjs/common';
import { IncidentsService } from './incidents.service';
import { CreateIncidentDto } from './dto/create-incident.dto';
import { UpdateIncidentDto } from './dto/update-incident.dto';
import { ResponseDto } from '../common/dto/response.dto';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../auth/decorators/roles.decorator';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { UserRole } from '../common/enums/user-role.enum';
import { User } from '../users/entities/user.entity';

@Controller('incidents')                       // ~ prefix=INCIDENT_PREFIX
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(UserRole.ADMIN)                          // ~ Authorization(allowed_role=ADMIN)
export class IncidentsController {
  constructor(private readonly service: IncidentsService) {}

  @Get()                                        // GET /incidents
  async list(
    @Query('search') search?: string,
    @Query('page') page = 1,
    @Query('pageSize') pageSize = 10,
  ) {
    const data = await this.service.getAll(search, +page, +pageSize);
    return new ResponseDto(data, 'INCIDENT_GET_LIST');
  }

  @Get('statistic')                             // GET /incidents/statistic
  async statistic() {
    return new ResponseDto(await this.service.getStatistics(), 'INCIDENT_STATISTIC');
  }

  @Get(':id')                                   // GET /incidents/:id
  async getOne(@Param('id', ParseUUIDPipe) id: string) {
    return new ResponseDto(await this.service.getById(id), 'INCIDENT_GET');
  }

  @Post()                                       // POST /incidents
  @HttpCode(201)
  async create(@Body() dto: CreateIncidentDto) {
    return new ResponseDto(await this.service.create(dto), 'INCIDENT_CREATE');
  }

  @Put(':id')                                   // PUT /incidents/:id
  async update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateIncidentDto,
    @CurrentUser() user: User,                  // ~ current_user = Depends(Authorization(...))
  ) {
    return new ResponseDto(await this.service.update(id, dto, user.id), 'INCIDENT_UPDATE');
  }

  @Delete(':id')                                // DELETE /incidents/:id
  async remove(@Param('id', ParseUUIDPipe) id: string) {
    await this.service.remove(id);
    return new ResponseDto(null, 'INCIDENT_DELETE');
  }
}
```

**Giải thích:**
- `@UseGuards(JwtAuthGuard, RolesGuard)` + `@Roles(UserRole.ADMIN)` ở cấp class = mọi route
  đòi ADMIN, đúng như `dependencies=[Depends(Authorization(allowed_role=ADMIN))]` cấp router.
- `@CurrentUser()` (param decorator, xem [`03-auth-va-authorization.md`](03-auth-va-authorization.md))
  thay cho `current_user: ... = Depends(Authorization(...))` trong `update_incident`.
- `ParseUUIDPipe` ép path param là UUID hợp lệ (giống `incident_id: uuid.UUID`).
- **Lưu ý thứ tự route:** `@Get('statistic')` phải khai **trước** `@Get(':id')`, nếu không
  `statistic` sẽ bị nuốt vào `:id`. (FastAPI né chuyện này nhờ path riêng biệt trong enum.)

---

## 9. Module — `src/incidents/incidents.module.ts` (ráp mọi thứ)

```typescript
// src/incidents/incidents.module.ts
import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { BullModule } from '@nestjs/bullmq';
import { IncidentsController } from './incidents.controller';
import { IncidentsService } from './incidents.service';
import { IncidentsRepository } from './incidents.repository';
import { IncidentProcessor } from './incident.processor';
import { Incident } from './entities/incident.entity';
import { ElevatorsModule } from '../elevators/elevators.module';   // để dùng ElevatorsRepository
import { AlarmsModule } from '../alarms/alarms.module';
import { SearchModule } from '../search/search.module';
import { NotificationsModule } from '../notifications/notifications.module';
import { IdempotencyModule } from '../idempotency/idempotency.module';

@Module({
  imports: [
    TypeOrmModule.forFeature([Incident]),
    BullModule.registerQueue({
      name: 'incident',
      defaultJobOptions: {
        attempts: 4,                                        // 1 + 3 retry (~ MQ_MAX_RETRIES)
        backoff: { type: 'exponential', delay: 1000 },     // ~ retry_backoff
        removeOnComplete: 1000,
        removeOnFail: false,                                // giữ job fail để soi dead-letter
      },
    }),
    ElevatorsModule,      // export ElevatorsRepository
    AlarmsModule,         // export AlarmService
    SearchModule,
    NotificationsModule,
    IdempotencyModule,
  ],
  controllers: [IncidentsController],
  providers: [IncidentsService, IncidentsRepository, IncidentProcessor],
  exports: [IncidentsService],
})
export class IncidentsModule {}
```

**Giải thích:** module là nơi khai báo "feature này gồm những gì + phụ thuộc gì". Muốn dùng
`ElevatorsRepository`/`AlarmService`/... của module khác thì **import module đó** (và module
kia phải `exports` chúng). Đây là bản NestJS của việc `incident_service.py` `import` class từ
các package repository/service khác. `IncidentProcessor` khai trong `providers` để BullMQ tự
khởi động worker cho queue `incident`.

---

## 10. Test — `src/incidents/incidents.service.spec.ts`

Bám tinh thần pytest: test service với repo mock, khẳng định **đúng thứ tự commit → enqueue**.

```typescript
// src/incidents/incidents.service.spec.ts
import { Test } from '@nestjs/testing';
import { getQueueToken } from '@nestjs/bullmq';
import { DataSource } from 'typeorm';
import { IncidentsService } from './incidents.service';
import { IncidentsRepository } from './incidents.repository';
import { ElevatorsRepository } from '../elevators/elevators.repository';
import { AlarmService } from '../alarms/alarm.service';
import { SearchIndexService } from '../search/search-index.service';
import { IncidentPriority, IncidentStatus } from '../common/enums/incident.enum';

describe('IncidentsService', () => {
  let service: IncidentsService;
  const queue = { add: jest.fn() };
  const alarm = { raiseForIncident: jest.fn() };
  // manager giả cho callback transaction
  const manager = {
    findOne: jest.fn().mockResolvedValue({ id: 'elv1' }),         // elevator tồn tại
    create: jest.fn((_e: any, data: any) => ({ id: 'inc1', ...data })),
    save: jest.fn(),
  };
  const dataSource = { transaction: jest.fn((cb: any) => cb(manager)) };

  beforeEach(async () => {
    const mod = await Test.createTestingModule({
      providers: [
        IncidentsService,
        { provide: DataSource, useValue: dataSource },
        { provide: getQueueToken('incident'), useValue: queue },
        { provide: AlarmService, useValue: alarm },
        { provide: IncidentsRepository, useValue: {} },
        { provide: ElevatorsRepository, useValue: {} },
        { provide: SearchIndexService, useValue: {} },
      ],
    }).compile();
    service = mod.get(IncidentsService);
    jest.clearAllMocks();
  });

  it('LOW priority: KHÔNG sinh alarm, vẫn enqueue sau commit', async () => {
    await service.create({
      title: 'kẹt cửa', elevatorId: 'aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee',
      priority: IncidentPriority.LOW, status: IncidentStatus.NEW,
    } as any);

    expect(alarm.raiseForIncident).not.toHaveBeenCalled();
    // KD-04: enqueue được gọi (sau khi transaction đã resolve = đã commit)
    expect(queue.add).toHaveBeenCalledWith('process_side_effects', { incidentId: 'inc1' });
  });

  it('HIGH priority: sinh alarm trong transaction', async () => {
    await service.create({
      title: 'rơi tự do', elevatorId: 'aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee',
      priority: IncidentPriority.HIGH, status: IncidentStatus.NEW,
    } as any);

    expect(alarm.raiseForIncident).toHaveBeenCalledWith(manager, expect.objectContaining({ id: 'inc1' }));
  });
});
```

E2E thì dùng Supertest gọi `POST /incidents` thật, kiểm response 201 + `{ code, message, data }`.

---

## 11. Checklist "làm tương tự cho feature khác"

Với mỗi feature mới (Contract, Maintenance, Notification...), lặp lại đúng bộ file này:

- [ ] `common/enums/*.enum.ts` — copy giá trị số từ `enums.py`
- [ ] `entities/*.entity.ts` — mỗi cột + quan hệ ánh xạ từ `*_model.py` (giữ FK `onDelete`)
- [ ] `dto/create-*.dto.ts`, `dto/update-*.dto.ts` (PartialType), `dto/*-response.dto.ts`
- [ ] `*.repository.ts` — **chỉ query đọc + build**, KHÔNG commit
- [ ] `*.service.ts` — nghiệp vụ; ghi trong `dataSource.transaction`; **commit trước, enqueue sau**
- [ ] `*.processor.ts` — nếu có side-effect nền (reindex/notify/...): tự mở tx, idempotency, dead-letter
- [ ] `*.controller.ts` — mỏng, guard + `@Roles`, bọc `ResponseDto`
- [ ] `*.module.ts` — `forFeature` + `registerQueue` + import module phụ thuộc + `exports`
- [ ] `*.spec.ts` — test service (mock repo) + e2e (Supertest)
- [ ] Đăng ký module vào `app.module.ts`

Bốn nguyên tắc phải khắc cốt cho mọi feature:
1. **Repo không commit** — transaction do service điều phối.
2. **Ghi nhiều bảng liên quan trong CÙNG `dataSource.transaction`** (như incident + alarm + outbox).
3. **Commit nghiệp vụ chính TRƯỚC, enqueue side-effect SAU**, job chỉ nhận **id**.
4. **Job nền phải idempotent** (hoặc bọc `IdempotencyService`) vì at-least-once → có thể chạy lại.

---

Các file còn lại của guide vẫn giữ nguyên: xem
[`02-database-va-orm.md`](02-database-va-orm.md) (TypeORM/migration),
[`03-auth-va-authorization.md`](03-auth-va-authorization.md) (JWT/guard/MFA/SSO),
[`04-realtime-va-background.md`](04-realtime-va-background.md) (WebSocket/BullMQ/alarm phân tán),
[`05-devops-va-cau-hinh.md`](05-devops-va-cau-hinh.md) (Docker/compose/CI).
