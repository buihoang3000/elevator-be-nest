# 2. Database & ORM (SQLAlchemy → TypeORM)

File này ánh xạ tầng dữ liệu: engine/session, model, migration, repository pattern và
transaction. Chọn **TypeORM** vì nó gần SQLAlchemy nhất (có `Repository`, migration, quan
hệ khai báo). Nếu thích type-safe hơn và schema-first, có thể dùng **Prisma** — phần cuối
có ghi chú so sánh.

---

## 2.1 Kết nối DB ~ `database.py`

`database.py` tạo `engine` + `SessionLocal` + `get_db()`. Trong NestJS, `TypeOrmModule`
lo toàn bộ pool connection và cấp `Repository` qua DI.

```typescript
// src/database/database.module.ts  ~ create_engine + SessionLocal
import { Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { TypeOrmModule } from '@nestjs/typeorm';

@Module({
  imports: [
    TypeOrmModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (cfg: ConfigService) => ({
        type: 'mysql',
        host: cfg.get('DB_HOST'),
        port: cfg.get<number>('DB_PORT'),
        username: cfg.get('DB_USERNAME'),
        password: cfg.get('DB_PASSWORD'),
        database: cfg.get('DB_NAME'),
        charset: 'utf8mb4',
        autoLoadEntities: true,   // tự nạp entity đã forFeature (~ configure_mappers)
        // QUAN TRỌNG: KHÔNG dùng synchronize:true ở production. Dùng migration.
        synchronize: cfg.get('NODE_ENV') !== 'production',
        logging: cfg.get('NODE_ENV') !== 'production', // ~ echo=True
      }),
    }),
  ],
})
export class DatabaseModule {}
```

> **Lưu ý về `synchronize`**: giống việc dự án FastAPI gọi `Base.metadata.create_all()` khi
> khởi động (thấy trong `init_db()` và lifespan). Tiện cho dev/demo, nhưng production nên
> tắt và chạy **migration** (giống Alembic). Xem 2.4.

## 2.2 Entity ~ Model (SQLAlchemy)

So sánh trực tiếp với `elevator_model.py` + `base.py`:

```typescript
// src/common/entities/base.entity.ts  ~ UUIDMixin + timestamps
// Kiểu "native TypeORM": DB sinh UUID chuẩn, TypeORM tự quản 2 mốc thời gian.
import { PrimaryGeneratedColumn, CreateDateColumn, UpdateDateColumn } from 'typeorm';

export abstract class UuidBaseEntity {
  // DB sinh UUID v4 (chuỗi 36 ký tự, CÓ dấu '-'). Sau save() mới có id.
  @PrimaryGeneratedColumn('uuid')
  id: string;

  // TypeORM tự set khi INSERT (kiểu datetime). Không cần @BeforeInsert.
  @CreateDateColumn({ type: 'datetime' })
  createdAt: Date;

  // TypeORM tự cập nhật mỗi lần save() một entity đã tồn tại (~ onupdate).
  @UpdateDateColumn({ type: 'datetime' })
  updatedAt: Date;
}
```

> **Lưu ý:** bản này dùng UUID chuẩn 36 ký tự + `datetime`, **khác** bản FastAPI (32-hex +
> `bigint` unix-second). Gọn và idiomatic hơn, nhưng schema KHÔNG tương thích trực tiếp với
> DB cũ. Nếu cần chạy song song dữ liệu cũ, quay lại kiểu `@PrimaryColumn({ type: 'char',
> length: 32 })` + `@BeforeInsert` sinh `randomUUID().replace(/-/g, '')` và cột `bigint`.

```typescript
// src/elevators/entities/elevator.entity.ts  ~ ElevatorModel
import { Entity, Column, ManyToMany, JoinTable } from 'typeorm';
import { UuidBaseEntity } from '../../common/entities/base.entity';
import { ElevatorStatus } from '../../common/enums/elevator-status.enum';
import { User } from '../../users/entities/user.entity';

@Entity('elevators')                          // ~ __tablename__ = "elevators"
export class Elevator extends UuidBaseEntity {
  @Column({ type: 'varchar', length: 100, unique: true })
  code: string;

  @Column({ type: 'varchar', length: 255, nullable: true })
  name: string | null;

  @Column({ type: 'varchar', length: 255 })
  address: string;

  @Column({ type: 'int' })
  minFloor: number;

  @Column({ type: 'int' })
  maxFloor: number;

  @Column({ type: 'enum', enum: ElevatorStatus })
  status: ElevatorStatus;

  // ~ relationship("UserModel", secondary="elevators_operators")
  @ManyToMany(() => User)
  @JoinTable({ name: 'elevators_operators' })
  operators: User[];
}
```

Bảng ánh xạ kiểu cột:

| SQLAlchemy | TypeORM |
|------------|---------|
| `mapped_column(String(100))` | `@Column({ type: 'varchar', length: 100 })` |
| `Mapped[str \| None]` + `nullable=True` | `@Column({ nullable: true })` + `name: string \| null` |
| `Enum(SomeEnum)` | `@Column({ type: 'enum', enum: SomeEnum })` |
| `BigInteger` | `@Column({ type: 'bigint' })` (field số lớn), hoặc `datetime` cho thời gian |
| `created_at`/`updated_at` | `@CreateDateColumn`/`@UpdateDateColumn` (kế thừa từ base) |
| PK `uuid4().hex` | `@PrimaryGeneratedColumn('uuid')` |
| `unique=True` | `@Column({ unique: true })` |
| `relationship(..., secondary=...)` | `@ManyToMany()` + `@JoinTable()` |
| `relationship(...)` (1-n) | `@OneToMany()` / `@ManyToOne()` |

> **Bẫy `bigint`**: với các field số lớn còn giữ kiểu `bigint` (vd `installationAt` của
> Elevator), MySQL driver trả về **string** — ép `Number(...)` khi cần. Riêng `createdAt`/
> `updatedAt` ở bản này đã chuyển sang `datetime` (TypeORM trả `Date`), không còn là số.

## 2.3 Repository pattern — giữ đúng triết lý "repo không commit"

Đây là điểm cốt lõi trong `base_repository.py`:

> Repository CHỈ truy cập dữ liệu (select/add/delete/execute). Nó KHÔNG gọi commit/rollback —
> việc đó thuộc service, để nhiều thao tác nằm chung một transaction.

TypeORM có sẵn `Repository<T>` với `save/find/delete`, nhưng các hàm đó **tự commit từng lệnh**.
Để giữ đúng triết lý trên (commit ở tầng service), ta dùng `EntityManager`/`QueryRunner` cho
những luồng nhiều bước, còn CRUD đơn giản thì dùng repo tiêm sẵn.

**Cách A — custom repository mỏng (khuyến nghị, sát FastAPI nhất):**

```typescript
// src/elevators/elevators.repository.ts  ~ elevator_repository.py
import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, Like } from 'typeorm';
import { Elevator } from './entities/elevator.entity';

@Injectable()
export class ElevatorsRepository {
  constructor(
    @InjectRepository(Elevator) private readonly repo: Repository<Elevator>,
  ) {}

  // Chỉ đọc/ghi, KHÔNG commit thủ công (repo.save tự flush 1 lệnh là chấp nhận được cho CRUD lẻ)
  async findById(id: string): Promise<Elevator | null> {
    return this.repo.findOne({ where: { id }, relations: { operators: true } });
  }

  async listAndCount(search: string | undefined, skip: number, take: number) {
    const qb = this.repo.createQueryBuilder('e');
    if (search) {
      qb.where('e.code LIKE :s OR e.address LIKE :s', { s: `%${search}%` });
    }
    return qb.orderBy('e.createdAt', 'DESC').skip(skip).take(take).getManyAndCount();
  }

  create(data: Partial<Elevator>): Elevator {
    return this.repo.create(data); // chỉ tạo instance, CHƯA lưu DB
  }
}
```

## 2.4 Transaction — commit/rollback ở tầng service

`user_service.py` gọi `self.db.commit()` / `self.db.rollback()` bao quanh nhiều thao tác.
Tương đương trong NestJS: dùng `DataSource.transaction()` để gói nhiều bước vào một tx,
commit/rollback tự động.

```typescript
// src/users/users.service.ts  ~ user_service tạo user + side-effect trong 1 tx
import { Injectable, BadRequestException } from '@nestjs/common';
import { DataSource } from 'typeorm';
import * as bcrypt from 'bcrypt';
import { User } from './entities/user.entity';

@Injectable()
export class UsersService {
  constructor(private readonly dataSource: DataSource) {}

  async create(dto: CreateUserDto) {
    // Toàn bộ callback nằm trong 1 transaction: throw ở bất kỳ đâu -> rollback tự động.
    return this.dataSource.transaction(async (manager) => {
      const exists = await manager.findOne(User, { where: { email: dto.email } });
      if (exists) throw new BadRequestException('EMAIL_ALREADY_EXISTS');

      const user = manager.create(User, {
        email: dto.email,
        password: await bcrypt.hash(dto.password, 10),
        role: dto.role,
        fullName: dto.fullName,
        isActive: true,
      });
      await manager.save(user);           // ~ db.add + flush
      // ... thao tác khác dùng CHUNG manager -> chung transaction
      return user;                        // return -> commit; throw -> rollback
    });
  }
}
```

Ánh xạ khái niệm:

| FastAPI / SQLAlchemy | TypeORM |
|----------------------|---------|
| `SessionLocal()` | `DataSource` / `EntityManager` |
| `db.add(x)` | `manager.save(x)` / `repo.save(x)` |
| `db.commit()` | kết thúc `transaction()` callback (auto commit) |
| `db.rollback()` | `throw` trong callback (auto rollback) |
| `db.refresh(x)` | `manager.save()` đã trả entity đã cập nhật |
| `select(Model).where(...)` | `repo.find({ where })` / QueryBuilder |
| `db.scalars(select(...)).all()` | `repo.find(...)` |
| eager `joinedload` | `relations: { x: true }` hoặc `leftJoinAndSelect` |

## 2.5 Migration ~ Alembic

Alembic viết migration tăng dần trong `alembic/versions/`. TypeORM có cơ chế tương tự.

```typescript
// src/database/data-source.ts  (dùng riêng cho CLI migration)
import { DataSource } from 'typeorm';
import 'dotenv/config';

export default new DataSource({
  type: 'mysql',
  host: process.env.DB_HOST,
  port: +process.env.DB_PORT!,
  username: process.env.DB_USERNAME,
  password: process.env.DB_PASSWORD,
  database: process.env.DB_NAME,
  entities: ['src/**/*.entity.ts'],
  migrations: ['src/database/migrations/*.ts'],
});
```

```jsonc
// package.json scripts  ~ alembic revision / upgrade
{
  "scripts": {
    "typeorm": "typeorm-ts-node-commonjs -d src/database/data-source.ts",
    "migration:generate": "npm run typeorm -- migration:generate src/database/migrations/Change",
    "migration:run": "npm run typeorm -- migration:run",       // ~ alembic upgrade head
    "migration:revert": "npm run typeorm -- migration:revert"  // ~ alembic downgrade -1
  }
}
```

| Alembic | TypeORM |
|---------|---------|
| `alembic revision --autogenerate` | `migration:generate` |
| `alembic upgrade head` | `migration:run` |
| `alembic downgrade -1` | `migration:revert` |
| `alembic/versions/*.py` | `src/database/migrations/*.ts` |

## 2.6 Seed dữ liệu ~ `init_db()` tạo admin mặc định

`init_db()` tạo tài khoản admin nếu chưa có. Trong NestJS, chạy seed khi app khởi động
qua hook `OnApplicationBootstrap` (hoặc script seed riêng).

```typescript
// src/database/seeds/seed-admin.service.ts
import { Injectable, OnApplicationBootstrap } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import * as bcrypt from 'bcrypt';
import { User } from '../../users/entities/user.entity';
import { UserRole } from '../../common/enums/user-role.enum';

@Injectable()
export class SeedAdminService implements OnApplicationBootstrap {
  constructor(@InjectRepository(User) private readonly users: Repository<User>) {}

  async onApplicationBootstrap() {
    const email = 'admin@example.com';
    const exists = await this.users.findOne({ where: { email } });
    if (exists) return; // ~ "Admin already exists. Skipping..."
    await this.users.save(
      this.users.create({
        email,
        password: await bcrypt.hash('admin123', 10),
        role: UserRole.ADMIN,
        fullName: 'Admin',
        isActive: true,
      }),
    );
  }
}
```

## 2.7 Phân trang & tìm kiếm ~ `PaginationParams`

FastAPI dùng `page/pageSize`, tính `skip = (page-1)*page_size`, trả `{ total, items }`.
Y hệt trong `listAndCount` ở 2.3 — `getManyAndCount()` trả `[items, total]`.

## 2.8 Ghi chú: nếu chọn Prisma thay TypeORM

- Ưu: type-safe tuyệt đối, schema-first (`schema.prisma`), migration rất mượt.
- Nhược: không có "repository/entity class" kiểu SQLAlchemy → mô hình repo phải tự bọc;
  transaction dùng `prisma.$transaction([...])` hoặc interactive transaction.
- Khuyến nghị: **dự án này nên dùng TypeORM** vì ánh xạ 1–1 với repository pattern hiện có,
  ít phải "dịch lại" tư duy.

---

**Tiếp theo →** [`03-auth-va-authorization.md`](03-auth-va-authorization.md): JWT, Guard, MFA, SSO.
