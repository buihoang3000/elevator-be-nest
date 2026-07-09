# 5. Config, Logging, Docker & CI/CD

File cuối gói phần vận hành: config env, logging tập trung, Docker hoá và docker-compose
mô phỏng cụm multi-node (giống Phase 9), rồi CI/CD.

---

## 5.1 Config env ~ `config.py` (pydantic-settings)

`Settings(BaseSettings)` đọc `.env` và ép kiểu. Tương đương `@nestjs/config` với một hàm
`configuration()` + validate bằng `Joi` (hoặc `class-validator`).

```typescript
// src/config/configuration.ts  ~ Settings
export default () => ({
  // Database
  DB_HOST: process.env.DB_HOST ?? 'localhost',
  DB_PORT: +(process.env.DB_PORT ?? 3306),
  DB_USERNAME: process.env.DB_USERNAME ?? '',
  DB_PASSWORD: process.env.DB_PASSWORD ?? '',
  DB_NAME: process.env.DB_NAME ?? '',
  // Token
  SECRET_KEY: process.env.SECRET_KEY ?? '',
  ALGORITHM: process.env.ALGORITHM ?? 'HS256',
  ACCESS_TOKEN_EXPIRE_MINUTES: +(process.env.ACCESS_TOKEN_EXPIRE_MINUTES ?? 60),
  // Redis / queue
  REDIS_URL: process.env.REDIS_URL ?? 'redis://localhost:6379/0',
  // S3 / MinIO
  S3_ENDPOINT_URL: process.env.S3_ENDPOINT_URL ?? 'http://localhost:9000',
  BUCKET_NAME: process.env.BUCKET_NAME ?? 'elevator-files',
  // Node cluster (Phase 9)
  NODE_ROLE: process.env.NODE_ROLE ?? 'master',
  NODE_ID: process.env.NODE_ID ?? 'master',
  NODE_PRIORITY: +(process.env.NODE_PRIORITY ?? 100),
  MASTER_URL: process.env.MASTER_URL ?? '',
  SLAVE_URLS: (process.env.SLAVE_URLS ?? '').split(',').filter(Boolean), // ~ slave_url_list
  NODE_SHARED_SECRET: process.env.NODE_SHARED_SECRET ?? '',
});
```

```typescript
// đăng ký (ở app.module.ts) với validate + biến global
ConfigModule.forRoot({
  isGlobal: true,
  load: [configuration],
  validationSchema: Joi.object({
    SECRET_KEY: Joi.string().required(),
    DB_HOST: Joi.string().required(),
    REDIS_URL: Joi.string().required(),
  }),
});
```

Giữ nguyên file `.env` / `.env.example` như dự án hiện tại — tên biến trùng để dễ so đối.

## 5.2 Logging tập trung ~ `logging_config` + `logging_context`

FastAPI cấu hình logging tập trung và gắn `request_id` vào mỗi log qua context (middleware
`request_context.py`). NestJS làm bằng **nestjs-pino** + **AsyncLocalStorage** để có
`request_id` xuyên suốt một request (kể cả trong service/worker).

```typescript
// app.module.ts
import { LoggerModule } from 'nestjs-pino';

LoggerModule.forRoot({
  pinoHttp: {
    // Gắn requestId cho mỗi request (~ request_context middleware)
    genReqId: (req) => (req.headers['x-request-id'] as string) ?? randomUUID(),
    customProps: (req) => ({ requestId: req.id }),
    // JSON log ở prod, pretty ở dev
    transport: process.env.NODE_ENV !== 'production' ? { target: 'pino-pretty' } : undefined,
  },
});
```

Để log trong **BullMQ worker** cũng mang `requestId` (giống Celery signal `task_prerun`
bind task_id), truyền `requestId` trong `job.data` rồi set vào AsyncLocalStorage đầu
`process()`.

## 5.3 Dockerfile ~ `Dockerfile` hiện tại

Dockerfile hiện tại multi-purpose (API + worker dùng chung image, worker override command).
Giữ đúng tinh thần đó nhưng build TS → JS.

```dockerfile
# ---- build stage ----
FROM node:20-slim AS build
WORKDIR /app
COPY package*.json ./
RUN npm ci
COPY . .
RUN npm run build           # sinh dist/

# ---- runtime stage ----
FROM node:20-slim
WORKDIR /app
COPY package*.json ./
RUN npm ci --omit=dev
COPY --from=build /app/dist ./dist
# Mặc định chạy API; worker override command trong compose.
CMD ["node", "dist/main.js"]
```

> Worker BullMQ: nếu tách process worker riêng, tạo entry `dist/worker.js` chỉ khởi tạo
> các module queue + scheduler (không mở HTTP), rồi compose override `command: node dist/worker.js`.
> Đây đúng mô hình "một image, hai vai trò" như API/worker Celery hiện tại.

## 5.4 docker-compose multi-node ~ Phase 9

Compose hiện tại dựng: `minio`, `redis`, `mysql` (3 schema), rồi `master` + `building-1/2`,
mỗi node phân biệt hoàn toàn bằng block `environment`. Bản NestJS giữ nguyên cấu trúc, chỉ
đổi image/command.

```yaml
# docker-compose.yml (rút gọn — bám cấu trúc hiện tại)
x-node-db: &node-db
  DB_HOST: mysql
  DB_PORT: "3306"
  DB_USERNAME: root
  DB_PASSWORD: root1234

services:
  redis:
    image: redis:7-alpine
    command: ["redis-server", "--appendonly", "yes"]
    healthcheck: { test: ["CMD", "redis-cli", "ping"], interval: 5s, retries: 5 }

  mysql:
    image: mysql:8
    environment: { MYSQL_ROOT_PASSWORD: root1234 }
    ports: ["3307:3306"]
    volumes:
      - ./scripts/init-multi-db.sql:/docker-entrypoint-initdb.d/init.sql  # tạo 3 schema

  minio:
    image: minio/minio
    command: server /data --console-address ":9001"
    environment: { MINIO_ROOT_USER: root, MINIO_ROOT_PASSWORD: root1234 }

  master:
    build: .
    command: node dist/main.js
    ports: ["8000:8000"]
    environment:
      <<: *node-db
      NODE_ROLE: master
      NODE_ID: master
      NODE_PRIORITY: "100"
      SLAVE_URLS: "http://building-1:8000,http://building-2:8000"
      NODE_SHARED_SECRET: shared-secret-demo
      DB_NAME: elevator_master
      REDIS_URL: redis://redis:6379/2

  # worker + scheduler cho master (drain outbox, heartbeat, cron)
  master-worker:
    build: .
    command: node dist/worker.js
    environment:
      <<: *node-db
      NODE_ROLE: master
      NODE_ID: master
      DB_NAME: elevator_master
      REDIS_URL: redis://redis:6379/2

  building-1:
    build: .
    command: node dist/main.js
    environment:
      <<: *node-db
      NODE_ROLE: slave
      NODE_ID: building-1
      NODE_PRIORITY: "90"
      MASTER_URL: "http://master:8000"
      NODE_SHARED_SECRET: shared-secret-demo
      DB_NAME: elevator_building_1
      REDIS_URL: redis://redis:6379/3
  # building-2 tương tự với NODE_PRIORITY thấp hơn
```

Điểm giữ nguyên từ bản FastAPI:
- Dùng **chung 1 Redis** nhưng **tách DB index** (`/2`, `/3`...) theo node.
- Dùng **chung 1 MySQL** với nhiều schema (`scripts/init-multi-db.sql`).
- Phân biệt node **hoàn toàn bằng biến môi trường**.
- App tự tạo bảng khi khởi động (dev/demo) — tương đương `synchronize` / `create_all`.

## 5.5 CI/CD ~ GitHub Actions

Dự án đã có workflow CI/CD. Bản NestJS tương đương:

```yaml
# .github/workflows/ci.yml
name: CI
on: { push: { branches: [main, dev] }, pull_request: {} }
jobs:
  test:
    runs-on: ubuntu-latest
    services:
      redis: { image: redis:7, ports: ['6379:6379'] }
      mysql:
        image: mysql:8
        env: { MYSQL_ROOT_PASSWORD: root1234, MYSQL_DATABASE: elevator_test }
        ports: ['3306:3306']
        options: >-
          --health-cmd="mysqladmin ping -h localhost -uroot -proot1234"
          --health-interval=5s --health-retries=10
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with: { node-version: 20, cache: npm }
      - run: npm ci
      - run: npm run lint        # ~ ruff
      - run: npm run build       # ~ kiểm compile
      - run: npm run test        # ~ pytest (Jest)
      - run: npm run test:e2e     # test e2e (Supertest)
```

| Dự án hiện tại | NestJS |
|----------------|--------|
| ruff (lint) + bandit (security) | ESLint + `npm audit` / Snyk |
| pytest | Jest (`@nestjs/testing`) |
| test client `httpx`/`TestClient` | Supertest (`app.getHttpServer()`) |
| Alembic upgrade trong pipeline | `migration:run` trước test integration |

## 5.6 Testing — nhắc nhanh

- **Unit test service**: dùng `Test.createTestingModule` + mock repository (`useValue`).
- **E2E**: `app.getHttpServer()` + Supertest gọi thật qua HTTP.
- **Eager mode**: FastAPI dùng `CELERY_TASK_ALWAYS_EAGER` để chạy task đồng bộ trong test.
  Với BullMQ, trong test hãy **gọi thẳng processor** hoặc dùng queue in-memory, tránh phụ
  thuộc Redis thật.

---

## Checklist hoàn thành dự án NestJS

- [ ] Skeleton + module cho từng domain (file 1)
- [ ] TypeORM entity + migration + seed admin (file 2)
- [ ] Repository giữ đúng "không commit ở repo, commit ở service" (file 2)
- [ ] JWT + RolesGuard + MFA + SSO + Idempotency (file 3)
- [ ] WebSocket gateway + Redis bridge (file 4)
- [ ] BullMQ queue + @nestjs/schedule cron (file 4)
- [ ] Alarm phân tán: outbox + heartbeat + internal controller + shared secret (file 4)
- [ ] Upload S3 multipart + cleanup cron (file 4)
- [ ] Config + logging + Docker + compose multi-node + CI (file 5)

Xong bộ này bạn có một backend NestJS **tương đương chức năng và kiến trúc** với bản FastAPI.
