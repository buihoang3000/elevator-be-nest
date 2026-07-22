import { CanActivate, ExecutionContext, ForbiddenException, Injectable } from '@nestjs/common'
import { Reflector } from '@nestjs/core'
import { Request } from 'express'

import { UserRoleEnum } from '@/common/enums/user.enum'
import { TokenPayload } from '@/common/interfaces/token-payload.interface'

import { ROLES_KEY } from '../decorators/roles.decorator'

@Injectable()
export class RolesGuard implements CanActivate {
	constructor(private readonly reflector: Reflector) {}

	canActivate(context: ExecutionContext): boolean {
		const required = this.reflector.getAllAndOverride<UserRoleEnum[]>(ROLES_KEY, [
			context.getHandler(),
			context.getClass()
		])
		if (!required?.length) return true

		const req = context.switchToHttp().getRequest<Request & { user?: TokenPayload }>()
		if (!req.user || !required.includes(req.user.role!)) {
			throw new ForbiddenException('FORBIDDEN')
		}
		return true
	}
}
