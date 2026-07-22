import { CallHandler, ExecutionContext, Injectable, NestInterceptor } from '@nestjs/common'
import { Reflector } from '@nestjs/core'
import { Response } from 'express'
import { Observable } from 'rxjs'
import { map } from 'rxjs/operators'

import { RESPONSE_CODE_KEY, RESPONSE_MESSAGE_KEY } from '../decorators/response-meta.decorator'
import { ResponseDto } from '../dto/base.dto'

@Injectable()
export class ResponseInterceptor<T> implements NestInterceptor<T, ResponseDto<T>> {
	constructor(private readonly reflector: Reflector) {}

	intercept(context: ExecutionContext, next: CallHandler<T>): Observable<ResponseDto<T>> {
		const res = context.switchToHttp().getResponse<Response>()
		const targets = [context.getHandler(), context.getClass()]

		const message = this.reflector.getAllAndOverride<string>(RESPONSE_MESSAGE_KEY, targets) ?? ''
		const code = this.reflector.getAllAndOverride<number>(RESPONSE_CODE_KEY, targets) ?? res.statusCode

		return next.handle().pipe(
			map((data) => ({
				code,
				message,
				data
			}))
		)
	}
}
