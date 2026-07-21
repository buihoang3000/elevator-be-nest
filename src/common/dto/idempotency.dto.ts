import { Expose } from 'class-transformer'

export class StoredResponseDto {
	@Expose() statusCode: number
	@Expose() body: any
}
