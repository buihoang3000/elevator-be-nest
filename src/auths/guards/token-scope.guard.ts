import { CanActivate, ExecutionContext, Injectable, mixin, Type, UnauthorizedException } from '@nestjs/common'
import { Request } from 'express'

import { TokenScopeEnum } from '@/common/enums/auth.enum'
import { TokenPayload } from '@/common/interfaces/token-payload.interface'

import { TokenService } from '../token.service'

export function TokenScopeGuard(scope: TokenScopeEnum = TokenScopeEnum.ACCESS): Type<CanActivate> {
	@Injectable()
	class ScopeGuard implements CanActivate {
		constructor(private readonly tokenService: TokenService) {}

		canActivate(context: ExecutionContext): boolean {
			const req = context.switchToHttp().getRequest<Request & { user?: TokenPayload }>()

			const header = req.headers.authorization
			if (!header?.startsWith('Bearer ')) throw new UnauthorizedException('MISSING_TOKEN')

			let payload: TokenPayload
			try {
				payload = this.tokenService.verifyToken(header.slice(7).trim())
			} catch {
				throw new UnauthorizedException('INVALID_TOKEN')
			}

			if (payload.scope !== scope) throw new UnauthorizedException('INVALID_TOKEN_SCOPE')

			req.user = payload
			return true
		}
	}

	return mixin(ScopeGuard)
}
