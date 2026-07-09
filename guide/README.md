# 🏗️ Hướng dẫn dựng lại Elevator Backend bằng NestJS

Bộ tài liệu này hướng dẫn xây dựng **một dự án tương đương** backend Elevator hiện tại
(đang viết bằng FastAPI/Python) nhưng bằng **NestJS (TypeScript)**. Mục tiêu là giữ
nguyên kiến trúc, convention và các tính năng cốt lõi, chỉ đổi ngôn ngữ + framework.

> Đọc theo thứ tự các file trong thư mục này. Mỗi file là một mảng kiến thức độc lập,
> có ví dụ code bám sát cách dự án FastAPI đang tổ chức.

---

## 📑 Mục lục tài liệu

| # | File | Nội dung |
|---|------|----------|
| 0 | `README.md` (file này) | Tổng quan, mapping FastAPI → NestJS, lộ trình |
| 1 | [`01-setup-va-cau-truc.md`](01-setup-va-cau-truc.md) | Cài đặt, cấu trúc thư mục, module & convention, DI |
| 2 | [`02-database-va-orm.md`](02-database-va-orm.md) | TypeORM, entity, migration, repository pattern, transaction |
| 3 | [`03-auth-va-authorization.md`](03-auth-va-authorization.md) | JWT, Guard, Passport, MFA/TOTP, SSO/OIDC, phân quyền |
| 4 | [`04-realtime-va-background.md`](04-realtime-va-background.md) | WebSocket Gateway + Redis, BullMQ queue/cron, alarm phân tán (outbox + heartbeat) |
| 5 | [`05-devops-va-cau-hinh.md`](05-devops-va-cau-hinh.md) | Config env, logging, Docker, docker-compose, CI/CD |

---

## 1. Ứng dụng này làm gì?

Đây là backend quản lý **thang máy** (elevator) gồm các domain chính:

- **User / Auth**: đăng nhập JWT, MFA (TOTP), SSO qua Keycloak (OIDC), phân quyền theo role
  (`ADMIN` / `OPERATOR` / `USER`).
- **Elevator**: CRUD thang máy, gán operator, thống kê.
- **Contract / Maintenance / Incident**: hợp đồng, lịch bảo trì, sự cố.
- **Notification**: thông báo cho user.
- **Upload**: upload file thường + upload file lớn theo chunk (S3/MinIO multipart).
- **Online status**: theo dõi user online bằng Redis bitmap.
- **Idempotency**: chống double-submit qua header `Idempotency-Key`.
- **Alarm phân tán (Phase 9)**: cụm nhiều node (1 master + N slave), lan truyền cảnh báo
  qua **outbox pattern** + **heartbeat / bầu master**.

## 2. Triết lý kiến trúc (giữ nguyên khi sang NestJS)

Dự án FastAPI theo kiến trúc **phân lớp rạch ròi**:

```
HTTP Request
   │
   ▼
Router (controller)  ── nhận request, validate, gọi service, format response
   │
   ▼
Service              ── business logic, quản lý transaction (commit/rollback)
   │
   ▼
Repository           ── truy cập DB thuần (select/insert/update/delete), KHÔNG commit
   │
   ▼
Model (ORM entity)   ── ánh xạ bảng DB
```

Nguyên tắc quan trọng nhất cần mang sang NestJS:

1. **Repository chỉ đọc/ghi, không commit.** Việc `commit()` / `rollback()` thuộc về
   **service**, để nhiều thao tác nằm chung một transaction.
2. **Service không biết gì về HTTP** (không đọc header, không trả `Response`) — trừ việc
   ném lỗi dạng exception nghiệp vụ.
3. **Controller mỏng**: chỉ điều phối, không chứa logic.
4. **Response bọc chuẩn**: mọi API trả về `{ code, message, data }` (xem `ResponseSchema`).
5. **JSON dùng camelCase** ở tầng API, nhưng code nội bộ dùng camelCase của TS (FastAPI
   dùng `snake_case` trong code, camelCase ngoài API — TS thì camelCase cả hai, đơn giản hơn).

## 3. Bảng ánh xạ FastAPI → NestJS

| Khái niệm | FastAPI (hiện tại) | NestJS (tương đương) |
|-----------|--------------------|-----------------------|
| Ngôn ngữ | Python 3.12 | TypeScript / Node.js |
| Web framework | FastAPI + Starlette | NestJS (Express hoặc Fastify) |
| Entry point | `app/main.py` | `src/main.ts` + `AppModule` |
| Router | `APIRouter` (`*_router.py`) | `@Controller()` |
| Service | class thuần trong `services/` | `@Injectable()` provider |
| Repository | class nhận `Session` | TypeORM `Repository<T>` hoặc custom repo |
| Model/ORM | SQLAlchemy `Base` + `Mapped` | TypeORM `@Entity()` |
| Migration | Alembic | TypeORM migrations |
| Schema/DTO | Pydantic `BaseModel` | class + `class-validator` (DTO) |
| Validation | Pydantic | `ValidationPipe` + `class-validator` |
| Dependency Injection | `Depends(...)` + `dependencies.py` | DI container tự động qua constructor |
| Config | `pydantic-settings` `Settings` | `@nestjs/config` `ConfigService` |
| Auth token | `python-jose` (JWT) | `@nestjs/jwt` + Passport |
| Password hash | `passlib` / `bcrypt` | `bcrypt` |
| MFA/TOTP | `pyotp` | `otplib` |
| Route guard/quyền | `Depends(Authorization(...))` | `@UseGuards(...)` (Guard) |
| Exception | `HTTPException` | `HttpException` + Exception Filter |
| Background task | Celery + Redis | **BullMQ** (`@nestjs/bullmq`) + Redis |
| Cron/beat | Celery beat | `@nestjs/schedule` (`@Cron`) |
| WebSocket | Starlette WebSocket + `ConnectionManager` | `@WebSocketGateway()` (socket.io/ws) |
| Redis pub/sub bridge | `redis.asyncio` | `ioredis` pub/sub |
| Object storage | `boto3` (S3/MinIO) | `@aws-sdk/client-s3` |
| Logging | `logging` + context request_id | `nestjs-pino` / Winston + AsyncLocalStorage |
| Test | pytest | Jest + `@nestjs/testing` |
| Lint | ruff + bandit | ESLint + Prettier |

## 4. Điểm khác biệt then chốt về mô hình chạy

FastAPI ở đây dùng **route sync `def`** → chạy trong threadpool, session DB đồng bộ. NestJS
mặc định **async toàn bộ** (Promise). Vài hệ quả:

- Trong NestJS, mọi hàm service/repo trả `Promise`, gọi bằng `await`. Không còn chuyện
  "đẩy message từ worker thread về event loop" như `ConnectionManager.bind_loop()` — vì
  Node chỉ có một event loop.
- Celery (process worker riêng) → BullMQ (worker chạy trong process Node, hoặc process
  riêng). Cùng dùng Redis làm broker, cùng nguyên tắc **at-least-once + idempotency**.

## 5. Lộ trình đề xuất

1. **Ngày 1–2**: File 1 + 2 — dựng skeleton, config, DB, một module CRUD (Elevator) end-to-end.
2. **Ngày 3–4**: File 3 — auth JWT, guard phân quyền, MFA, SSO.
3. **Ngày 5–6**: File 4 — WebSocket, BullMQ queue + cron, rồi alarm phân tán.
4. **Ngày 7**: File 5 — Docker hoá, compose multi-node, CI/CD.

> Bắt đầu ở [`01-setup-va-cau-truc.md`](01-setup-va-cau-truc.md).
