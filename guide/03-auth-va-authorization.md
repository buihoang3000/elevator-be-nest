# 3. Authentication & Authorization

Dự án FastAPI có: JWT (access token + MFA token có `scope`), hash mật khẩu bằng bcrypt,
MFA/TOTP (pyotp), SSO/OIDC qua Keycloak, và phân quyền theo role qua
`Depends(Authorization(allowed_role=...))`. File này dựng tương đương bằng
**@nestjs/jwt + Passport + Guard**.

---

## 3.1 Hash mật khẩu ~ `auth_utils.hash_password`

```typescript
// src/auth/password.util.ts  ~ passlib CryptContext(bcrypt)
import * as bcrypt from 'bcrypt';

export const hashPassword = (plain: string) => bcrypt.hash(plain, 10);
export const verifyPassword = (plain: string, hashed: string) => bcrypt.compare(plain, hashed);
```

## 3.2 Tạo JWT ~ `create_access_token` / `create_mfa_token`

FastAPI nhét vào token các claim: `sub`, `aud`, `iss`, `role`, `jti` (= user id), `scope`
(`ACCESS`/`MFA`), `exp`, `iat`. Ta giữ nguyên bộ claim đó.

```typescript
// src/auth/auth.module.ts
import { Module } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';
import { PassportModule } from '@nestjs/passport';
import { ConfigService } from '@nestjs/config';
import { JwtStrategy } from './strategies/jwt.strategy';

@Module({
  imports: [
    PassportModule,
    JwtModule.registerAsync({
      inject: [ConfigService],
      useFactory: (cfg: ConfigService) => ({
        secret: cfg.get('SECRET_KEY'),
        signOptions: {
          algorithm: cfg.get('ALGORITHM') ?? 'HS256',
          expiresIn: `${cfg.get('ACCESS_TOKEN_EXPIRE_MINUTES')}m`,
          audience: cfg.get('AUDIENCE'),
          issuer: cfg.get('ISS'),
        },
      }),
    }),
  ],
  providers: [JwtStrategy /* + AuthService, ... */],
})
export class AuthModule {}
```

```typescript
// src/auth/auth.service.ts (trích tạo token)
import { Injectable } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { TokenScope } from '../common/enums/token-scope.enum';

@Injectable()
export class AuthService {
  constructor(private readonly jwt: JwtService) {}

  createAccessToken(user: User): string {
    return this.jwt.sign({
      sub: user.email ?? user.phone,
      role: user.role,
      jti: user.id,
      scope: TokenScope.ACCESS,       // ~ TokenScopeEnum.ACCESS
    });
  }

  createMfaToken(user: User, mfaEnrolled: boolean): string {
    return this.jwt.sign(
      { sub: user.email ?? user.phone, jti: user.id, scope: TokenScope.MFA, mfaEnrolled },
      { expiresIn: '5m' },            // ~ MFA_TOKEN_EXPIRE_MINUTES
    );
  }
}
```

## 3.3 Xác thực token ~ `verify_token` + `is_logged_in`

`dependencies.py` có `oauth2_scheme = HTTPBearer()` và `is_logged_in` để lấy user hiện tại.
NestJS chuẩn hoá bằng **Passport JWT Strategy** + **JwtAuthGuard**.

```typescript
// src/auth/strategies/jwt.strategy.ts
import { Injectable, UnauthorizedException } from '@nestjs/common';
import { PassportStrategy } from '@nestjs/passport';
import { ExtractJwt, Strategy } from 'passport-jwt';
import { ConfigService } from '@nestjs/config';
import { TokenScope } from '../../common/enums/token-scope.enum';
import { UsersRepository } from '../../users/users.repository';

@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy) {
  constructor(cfg: ConfigService, private readonly users: UsersRepository) {
    super({
      jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(), // ~ HTTPBearer
      secretOrKey: cfg.get('SECRET_KEY'),
      audience: cfg.get('AUDIENCE'),
      issuer: cfg.get('ISS'),
    });
  }

  // Giá trị trả về ở đây gắn vào req.user (~ UserResponse trong is_logged_in)
  async validate(payload: any) {
    // Chỉ chấp nhận access token cho route thường (chặn MFA token dùng nhầm)
    if (payload.scope !== TokenScope.ACCESS) throw new UnauthorizedException('INVALID_SCOPE');
    const user = await this.users.findById(payload.jti);
    if (!user || !user.isActive) throw new UnauthorizedException('USER_INACTIVE');
    return user;
  }
}
```

```typescript
// src/auth/guards/jwt-auth.guard.ts
import { Injectable } from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';

@Injectable()
export class JwtAuthGuard extends AuthGuard('jwt') {}
```

Lấy user hiện tại trong controller (thay cho `Depends(is_logged_in)`):

```typescript
// src/auth/decorators/current-user.decorator.ts
import { createParamDecorator, ExecutionContext } from '@nestjs/common';

export const CurrentUser = createParamDecorator(
  (_data, ctx: ExecutionContext) => ctx.switchToHttp().getRequest().user,
);

// dùng: async me(@CurrentUser() user: User) { ... }
```

## 3.4 Phân quyền theo role ~ `Authorization(allowed_role=...)`

FastAPI: `dependencies=[Depends(Authorization(allowed_role=UserRoleEnum.ADMIN))]`. NestJS:
một **decorator `@Roles(...)`** + một **`RolesGuard`** đọc metadata.

```typescript
// src/auth/decorators/roles.decorator.ts
import { SetMetadata } from '@nestjs/common';
import { UserRole } from '../../common/enums/user-role.enum';
export const ROLES_KEY = 'roles';
export const Roles = (...roles: UserRole[]) => SetMetadata(ROLES_KEY, roles);
```

```typescript
// src/auth/guards/roles.guard.ts
import { CanActivate, ExecutionContext, ForbiddenException, Injectable } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { ROLES_KEY } from '../decorators/roles.decorator';
import { UserRole } from '../../common/enums/user-role.enum';

@Injectable()
export class RolesGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  canActivate(ctx: ExecutionContext): boolean {
    const required = this.reflector.getAllAndOverride<UserRole[]>(ROLES_KEY, [
      ctx.getHandler(),
      ctx.getClass(),
    ]);
    if (!required?.length) return true;
    const { user } = ctx.switchToHttp().getRequest();
    // Role là số (ADMIN=999...), cho phép "role đủ lớn" giống so sánh cấp bậc bên Python.
    const ok = required.some((r) => user?.role >= r);
    if (!ok) throw new ForbiddenException('PERMISSION_DENIED');
    return true;
  }
}
```

Dùng ở controller (đã thấy ở file 1):

```typescript
@Controller('elevators')
@UseGuards(JwtAuthGuard, RolesGuard)   // thứ tự: xác thực trước, phân quyền sau
@Roles(UserRole.ADMIN)
export class ElevatorsController { /* ... */ }
```

## 3.5 MFA / TOTP ~ `mfa_utils` (pyotp)

`pyotp` → `otplib`. Luồng giữ nguyên: login đúng mật khẩu nhưng đã bật MFA → trả **MFA token**
(scope=MFA), client nhập mã 6 số → verify → cấp access token.

```typescript
// src/auth/mfa.util.ts
import { authenticator } from 'otplib';

authenticator.options = { window: 1 }; // ~ MFA_VALID_WINDOW = 1

export const generateMfaSecret = () => authenticator.generateSecret();

export const buildOtpAuthUri = (secret: string, account: string) =>
  authenticator.keyuri(account, 'Elevator', secret); // ~ MFA_ISSUER_NAME

export const verifyTotp = (token: string, secret: string) =>
  authenticator.verify({ token, secret });
```

Verify MFA token cần một guard riêng (chỉ chấp nhận `scope=MFA`), tương đương
`get_mfa_token_payload`. Tạo `MfaAuthGuard` giống `JwtAuthGuard` nhưng kiểm `scope=MFA`.

> QR code: dùng `qrcode` (npm) sinh ảnh từ `otpauth://` URI, thay cho `qrcode[pil]` bên Python.

## 3.6 SSO / OIDC (Keycloak) ~ `sso_service`

Config OIDC (issuer, client id/secret, redirect uri) đã có trong `config.py`. Có 2 hướng:

- **`passport-openidconnect` / `openid-client`**: strategy chuẩn OIDC, tự lo authorization
  code flow + đổi code lấy token.
- **Tự gọi HTTP** tới Keycloak (giống `sso_service` dùng `httpx`): dùng `HttpModule`
  (`@nestjs/axios`) đổi `code` → token, rồi verify `id_token` bằng JWKS của Keycloak.

```typescript
// src/auth/sso.service.ts (hướng tự gọi HTTP, sát sso_service hiện tại)
import { Injectable } from '@nestjs/common';
import { HttpService } from '@nestjs/axios';
import { ConfigService } from '@nestjs/config';
import { firstValueFrom } from 'rxjs';

@Injectable()
export class SsoService {
  constructor(private readonly http: HttpService, private readonly cfg: ConfigService) {}

  async exchangeCode(code: string) {
    const issuer = this.cfg.get('OIDC_ISSUER');
    const res = await firstValueFrom(
      this.http.post(`${issuer}/protocol/openid-connect/token`, new URLSearchParams({
        grant_type: 'authorization_code',
        code,
        client_id: this.cfg.get('OIDC_CLIENT_ID'),
        client_secret: this.cfg.get('OIDC_CLIENT_SECRET'),
        redirect_uri: this.cfg.get('OIDC_REDIRECT_URI'),
      })),
    );
    // res.data.id_token / access_token -> decode + upsert user (role mặc định OIDC_DEFAULT_ROLE)
    return res.data;
  }
}
```

## 3.7 Idempotency ~ header `Idempotency-Key`

`get_idempotency_key` bắt buộc header `Idempotency-Key`. Trong NestJS làm bằng một
**Interceptor** hoặc **Guard**: đọc header, tra `idempotency_keys` (DB), nếu key đã có kết
quả thì trả lại luôn; nếu chưa thì chạy handler rồi lưu kết quả.

```typescript
// src/common/interceptors/idempotency.interceptor.ts (khung sườn)
@Injectable()
export class IdempotencyInterceptor implements NestInterceptor {
  constructor(private readonly store: IdempotencyService) {}
  async intercept(ctx: ExecutionContext, next: CallHandler) {
    const req = ctx.switchToHttp().getRequest();
    const key = req.headers['idempotency-key'];
    if (!key?.trim()) throw new BadRequestException('IDEMPOTENCY_KEY_REQUIRED');
    const cached = await this.store.get(key);
    if (cached) return of(cached);                 // trả kết quả cũ, không chạy lại
    return next.handle().pipe(tap((res) => this.store.save(key, res)));
  }
}
```

---

**Tiếp theo →** [`04-realtime-va-background.md`](04-realtime-va-background.md): WebSocket, queue, cron, alarm phân tán.
