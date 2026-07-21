import { Expose } from 'class-transformer'
import { IsNumber } from 'class-validator'

export class ResponseDto<T> {
	@Expose() code: number = 200
	@Expose() message?: string = ''
	@Expose() data?: T
}

export class PaginationParamsDto {
	@IsNumber()
	page: number = 1

	@IsNumber()
	pageSize: number = 10
}
