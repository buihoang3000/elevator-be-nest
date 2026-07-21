import { IsArray, IsDate, IsNumber, IsOptional, IsString, IsUUID } from 'class-validator'

export class CreateContractDto {
	@IsString()
	code: string

	@IsUUID()
	customerId: string

	@IsDate()
	signedAt: Date

	@IsDate()
	expiredAt: Date

	@IsNumber()
	contractValue: number

	@IsOptional()
	@IsString()
	description?: string

	@IsNumber()
	priority: number

	@IsOptional()
	@IsArray()
	@IsUUID('all', { each: true })
	elevatorIds?: string[]
}
