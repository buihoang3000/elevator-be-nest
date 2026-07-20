export class ResponseDto<T> {
	code: number = 200
	message?: string = ''
	data?: T
}

export class PaginationParamsDto {
	page: number = 1
	pageSize: number = 10
}
