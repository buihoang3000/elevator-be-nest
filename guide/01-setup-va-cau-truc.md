# 1. Cài đặt, cấu trúc thư mục & convention

Mục tiêu file này: dựng skeleton NestJS có cùng "hình dạng" với dự án FastAPI, hiểu cách
NestJS tổ chức **module / controller / service / repository** và cách **Dependency Injection**
thay thế cho `dependencies.py`.

---

## 1.1 Khởi tạo dự án

```bash
# Cài Nest CLI
npm i -g @nestjs/cli

# Tạo dự án (chọn npm/pnpm tuỳ ý)
nest new elevator-backend-nest
cd elevator-backend-nest

# Các package lõi sẽ dùng xuyên suốt
npm i @nestjs/config @nestjs/typeorm typeorm mysql2 \
      @nestjs/jwt @nestjs/passport passport passport-jwt bcrypt \
      class-validator class-transformer \
      @nestjs/bullmq bullmq ioredis \
      @nestjs/schedule @nestjs/websockets @nestjs/platform-socket.io \
      @aws-sdk/client-s3 @aws-sdk/s3-request-presigner otplib nestjs-pino pino-http

npm i -D @types/passport-jwt @types/bcrypt
```

## 1.2 Cấu trúc thư mục (ánh xạ 1–1 với FastAPI)

Dự án FastAPI gom theo **layer** (`routers/`, `services/`, `repositories/`, `models/`,
`schemas/`). NestJS khuyến khích gom theo **feature module** (mỗi domain một thư mục chứa
đủ controller + service + entity + dto). Đây là điểm khác biệt lớn nhất về tổ chức — và là
cách nên theo, vì nó tận dụng được hệ module của Nest.

```
src/
├── main.ts                     # ~ app/main.py (bootstrap)
├── app.module.ts               # module gốc, import mọi feature module
│
├── common/                     # ~ app/schemas/common.py + utils dùng chung
│   ├── dto/
│   │   ├── response.dto.ts      # ResponseSchema { code, message, data }
│   │   └── pagination.dto.ts    # PaginationParams
│   ├── filters/
│   │   └── http-exception.filter.ts   # ~ exception handler ở main.py
│   ├── interceptors/
│   │   └── response.interceptor.ts    # tự bọc data vào ResponseSchema
│   ├── enums/                   # ~ app/models/enums.py
│   └── decorators/
│
├── config/                     # ~ app/core/config.py
│   └── configuration.ts
│
├── database/                   # ~ app/database.py
│   ├── database.module.ts
│   └── seeds/seed-admin.ts      # ~ init_db() tạo admin mặc định
│
├── auth/                       # ~ auth_router + auth_service + auth_utils
│   ├── auth.module.ts
│   ├── auth.controller.ts
│   ├── auth.service.ts
│   ├── guards/                  # ~ dependencies.py Authorization
│   ├── strategies/              # passport-jwt strategy
│   └── dto/
│
├── users/                      # mỗi domain = 1 module
│   ├── users.module.ts
│   ├── users.controller.ts      # ~ user_router.py
│   ├── users.service.ts         # ~ user_service.py
│   ├── users.repository.ts      # ~ user_repository.py
│   ├── entities/user.entity.ts  # ~ user_model.py
│   └── dto/                      # ~ user_schema.py
│
├── elevators/                  # tương tự users
├── contracts/
├── incidents/
├── maintenance/
├── notifications/
├── uploads/                    # upload thường + multipart
├── alarms/                     # alarm phân tán + outbox + internal controller
├── realtime/                   # WebSocket gateway + redis bridge
└── redis/                      # RedisModule (ioredis singleton)
```

> Quy tắc đặt tên NestJS: `feature.controller.ts`, `feature.service.ts`, `feature.module.ts`,
> `entities/x.entity.ts`, `dto/create-x.dto.ts`. Class tương ứng: `ElevatorsController`,
> `ElevatorsService`, `Elevator`, `CreateElevatorDto`.

## 1.3 Module — trái tim của NestJS

Trong FastAPI, bạn `include_router()` từng router vào `app` trong `main.py`. Trong NestJS,
mỗi feature là một **module** khai báo controller + provider, rồi `AppModule` import chúng.

```typescript
// src/elevators/elevators.module.ts
import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ElevatorsController } from './elevators.controller';
import { ElevatorsService } from './elevators.service';
import { ElevatorsRepository } from './elevators.repository';
import { Elevator } from './entities/elevator.entity';

@Module({
  imports: [TypeOrmModule.forFeature([Elevator])], // đăng ký entity cho DI
  controllers: [ElevatorsController],
  providers: [ElevatorsService, ElevatorsRepository],
  exports: [ElevatorsService], // cho module khác dùng lại (vd UserRepository dùng trong ElevatorService)
})
export class ElevatorsModule {}
```

```typescript
// src/app.module.ts  ~ tương đương phần include_router trong main.py
import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { ScheduleModule } from '@nestjs/schedule';
import { DatabaseModule } from './database/database.module';
import { AuthModule } from './auth/auth.module';
import { UsersModule } from './users/users.module';
import { ElevatorsModule } from './elevators/elevators.module';
// ... các module khác

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true, load: [configuration] }),
    ScheduleModule.forRoot(),
    DatabaseModule,
    AuthModule,
    UsersModule,
    ElevatorsModule,
    // ContractsModule, IncidentsModule, ...
  ],
})
export class AppModule {}
```

## 1.4 Controller ~ Router

So sánh trực tiếp với `elevator_router.py`:

```typescript
// src/elevators/elevators.controller.ts
import {
  Controller, Get, Post, Body, Param, Query, ParseUUIDPipe, UseGuards,
} from '@nestjs/common';
import { ElevatorsService } from './elevators.service';
import { CreateElevatorDto } from './dto/create-elevator.dto';
import { ResponseDto } from '../common/dto/response.dto';
import { Roles } from '../auth/decorators/roles.decorator';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { UserRole } from '../common/enums/user-role.enum';

@Controller('elevators')                       // ~ prefix=ELEVATOR_PREFIX
@UseGuards(JwtAuthGuard, RolesGuard)           // ~ dependencies=[Depends(Authorization(...))]
@Roles(UserRole.ADMIN)                          // ~ allowed_role=UserRoleEnum.ADMIN
export class ElevatorsController {
  constructor(private readonly service: ElevatorsService) {} // DI tự động

  @Get()                                        // ~ @router.get(CHILD_PATH)
  async list(
    @Query('search') search?: string,
    @Query('page') page = 1,
    @Query('pageSize') pageSize = 10,
  ) {
    const data = await this.service.getAll(search, +page, +pageSize);
    return new ResponseDto(data, 'ELEVATOR_GET_LIST');
  }

  @Get(':id')                                   // ~ GET_UPDATE_DELETE_ELEVATOR
  async getOne(@Param('id', ParseUUIDPipe) id: string) {
    const data = await this.service.getById(id);
    return new ResponseDto(data, 'ELEVATOR_GET');
  }

  @Post()
  async create(@Body() dto: CreateElevatorDto) {
    const data = await this.service.create(dto);
    return new ResponseDto(data, 'ELEVATOR_CREATE');
  }
}
```

Điểm tương đương:
- `@Controller('elevators')` ≈ `APIRouter(prefix=...)`.
- `@UseGuards(...)` ở cấp class ≈ `dependencies=[Depends(Authorization(...))]` ở cấp router.
- `@Query`, `@Param`, `@Body` ≈ tham số `Query(...)`, path param, và body Pydantic.
- `ParseUUIDPipe` ≈ FastAPI ép kiểu `uuid.UUID` cho path param.

## 1.5 Service ~ Service (business logic)

```typescript
// src/elevators/elevators.service.ts
import { Injectable, InternalServerErrorException, NotFoundException } from '@nestjs/common';
import { ElevatorsRepository } from './elevators.repository';
import { UsersRepository } from '../users/users.repository';
import { CreateElevatorDto } from './dto/create-elevator.dto';

@Injectable()
export class ElevatorsService {
  // DI: Nest tự inject repo qua constructor — thay cho việc new ElevatorRepository(db)
  constructor(
    private readonly repo: ElevatorsRepository,
    private readonly usersRepo: UsersRepository,
  ) {}

  async getAll(search?: string, page = 1, pageSize = 10) {
    const skip = (page - 1) * pageSize;
    try {
      const [items, total] = await this.repo.listAndCount(search, skip, pageSize);
      return { total, items };
    } catch {
      throw new InternalServerErrorException('INTERNAL_SERVER_ERROR');
    }
  }

  async getById(id: string) {
    const elevator = await this.repo.findById(id);
    if (!elevator) throw new NotFoundException('ELEVATOR_NOT_FOUND');
    return elevator;
  }
}
```

So với `ElevatorService.__init__(self, db)` tự `new` các repo: NestJS **inject sẵn** repo
qua constructor. Bạn không truyền `db` thủ công nữa — TypeORM quản lý connection/EntityManager.

## 1.6 Dependency Injection — thay thế `dependencies.py`

`dependencies.py` của FastAPI là nơi khai báo hàng loạt `get_x_service(db=Depends(get_db))`.
Trong NestJS, **toàn bộ file đó biến mất**: DI container tự resolve theo kiểu ở constructor.

| `dependencies.py` | NestJS |
|-------------------|--------|
| `get_db()` yield Session | TypeORM tự cấp `Repository`/`EntityManager` |
| `get_elevator_service(db)` | inject `ElevatorsService` qua constructor |
| `get_token_info` / `is_logged_in` | `JwtAuthGuard` + `@CurrentUser()` decorator |
| `Authorization(allowed_role=...)` | `RolesGuard` + `@Roles(...)` decorator |
| `get_idempotency_key` (Header) | Guard/Interceptor đọc header `Idempotency-Key` |

Muốn dùng service của module khác? `export` nó ở module sở hữu rồi `import` module đó — đúng
như FastAPI import class service từ module khác.

## 1.7 DTO & Validation ~ Pydantic Schema

Pydantic vừa validate vừa serialize. NestJS tách hai việc: **DTO + `class-validator`** để
validate input, và **`ValidationPipe`** để kích hoạt.

```typescript
// src/elevators/dto/create-elevator.dto.ts  ~ ElevatorCreate (Pydantic)
import { IsInt, IsOptional, IsString, MaxLength, Min } from 'class-validator';

export class CreateElevatorDto {
  @IsString() @MaxLength(100)
  code: string;

  @IsOptional() @IsString() @MaxLength(255)
  name?: string;

  @IsString() @MaxLength(255)
  address: string;

  @IsInt()
  minFloor: number;

  @IsInt() @Min(0)
  maxFloor: number;
}
```

Bật validate toàn cục trong `main.ts`:

```typescript
// src/main.ts
import { ValidationPipe } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';
import { HttpExceptionFilter } from './common/filters/http-exception.filter';
import { ResponseInterceptor } from './common/interceptors/response.interceptor';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  app.setGlobalPrefix('api');                 // ~ prefix chung
  app.enableCors();                            // ~ CORSMiddleware
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,        // loại field thừa (~ Pydantic bỏ field lạ)
      transform: true,        // ép kiểu theo DTO (~ Pydantic coerce)
      forbidNonWhitelisted: true,
    }),
  );
  app.useGlobalFilters(new HttpExceptionFilter());   // ~ exception_handler
  await app.listen(8000);
}
bootstrap();
```

## 1.8 Response bọc chuẩn `{ code, message, data }`

FastAPI dùng `ResponseSchema[T]`. NestJS dùng một DTO + interceptor để mọi response có cùng
khung. Có 2 cách: (a) controller tự tạo `ResponseDto`, hoặc (b) một **interceptor** bọc tự động.

```typescript
// src/common/dto/response.dto.ts
export class ResponseDto<T> {
  code: number;
  message: string;
  data: T | null;
  constructor(data: T | null = null, message = '', code = 200) {
    this.code = code;
    this.message = message;
    this.data = data;
  }
}
```

```typescript
// src/common/interceptors/response.interceptor.ts  (cách tự động)
import { CallHandler, ExecutionContext, Injectable, NestInterceptor } from '@nestjs/common';
import { map, Observable } from 'rxjs';

@Injectable()
export class ResponseInterceptor<T> implements NestInterceptor<T, ResponseDto<T>> {
  intercept(_ctx: ExecutionContext, next: CallHandler): Observable<ResponseDto<T>> {
    // Nếu controller đã trả ResponseDto thì giữ nguyên, ngược lại bọc lại.
    return next.handle().pipe(
      map((data) => (data instanceof ResponseDto ? data : new ResponseDto(data))),
    );
  }
}
```

## 1.9 Exception Filter ~ exception handler trong main.py

FastAPI đăng ký handler cho `HTTPException` / `RequestValidationError`. NestJS dùng
**Exception Filter** để chuẩn hoá body lỗi về đúng khung `{ code, message, data }`.

```typescript
// src/common/filters/http-exception.filter.ts
import { ArgumentsHost, Catch, ExceptionFilter, HttpException, HttpStatus } from '@nestjs/common';
import { Response } from 'express';

@Catch()
export class HttpExceptionFilter implements ExceptionFilter {
  catch(exception: unknown, host: ArgumentsHost) {
    const res = host.switchToHttp().getResponse<Response>();
    const status =
      exception instanceof HttpException ? exception.getStatus() : HttpStatus.INTERNAL_SERVER_ERROR;
    const payload = exception instanceof HttpException ? exception.getResponse() : 'INTERNAL_SERVER_ERROR';
    const message = typeof payload === 'string' ? payload : (payload as any).message;
    res.status(status).json({ code: status, message, data: null });
  }
}
```

## 1.10 Enums dùng chung

```typescript
// src/common/enums/user-role.enum.ts  ~ UserRoleEnum trong enums.py
export enum UserRole {
  ADMIN = 999,
  OPERATOR = 99,
  USER = 1,
}
```

Giữ nguyên giá trị số như bên Python (`ADMIN=999`, `OPERATOR=99`, `USER=1`) để tương thích
dữ liệu và logic so sánh quyền.

---

**Tiếp theo →** [`02-database-va-orm.md`](02-database-va-orm.md): dựng tầng dữ liệu với TypeORM.
