import { CallHandler, ExecutionContext, Injectable, NestInterceptor, UseInterceptors, type Type } from '@nestjs/common'
import { plainToInstance } from 'class-transformer'
import { map, Observable } from 'rxjs'

export function Serialize<T>(dto: Type<T>) {
	return UseInterceptors(new SerializeInterceptor(dto))
}

@Injectable()
export class SerializeInterceptor implements NestInterceptor {
	constructor(private readonly dto: Type<unknown>) {}

	intercept(_ctx: ExecutionContext, next: CallHandler): Observable<unknown> {
		return next.handle().pipe(
			map((data) =>
				plainToInstance(this.dto, data, {
					excludeExtraneousValues: true,
					exposeUnsetFields: false
				})
			)
		)
	}
}
