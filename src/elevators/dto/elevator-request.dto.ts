import { OmitType, PartialType } from '@nestjs/mapped-types'
import { IsArray, IsDate, IsEnum, IsNumber, IsOptional, IsString, IsUUID } from 'class-validator'

import { ElevatorStatusEnum } from '@/common/enums/elevator.enum'

export class ElevatorCreateDto {
	@IsString()
	code: string

	@IsOptional()
	@IsString()
	name?: string

	@IsString()
	address: string

	@IsOptional()
	@IsString()
	description?: string

	@IsNumber()
	minFloor: number

	@IsNumber()
	maxFloor: number

	@IsEnum(ElevatorStatusEnum)
	status: ElevatorStatusEnum

	@IsOptional()
	@IsDate()
	installationAt?: Date

	@IsArray()
	@IsUUID('all', { each: true })
	elevatorIds?: string[]
}

export class ElevatorUpdateDto extends PartialType(OmitType(ElevatorCreateDto, ['code' as const])) {}
