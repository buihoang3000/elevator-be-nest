import { createParamDecorator, ExecutionContext } from '@nestjs/common'
import { Request } from 'express'

import { TokenPayload } from '@/common/interfaces/token-payload.interface'

export const CurrentUser = createParamDecorator((_data: unknown, ctx: ExecutionContext): TokenPayload => {
	const req = ctx.switchToHttp().getRequest<Request & { user: TokenPayload }>()
	return req.user
})
