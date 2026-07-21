import { OmitType, PartialType } from '@nestjs/mapped-types'
import { IsEnum, IsOptional, IsString, IsUUID, MaxLength } from 'class-validator'

import { IncidentPriorityEnum, IncidentStatusEnum } from '@/common/enums/incident.enum'

export class CreateIncidentDto {
	@IsString()
	@MaxLength(255)
	title: string

	@IsOptional()
	@IsString()
	@MaxLength(255)
	description?: string

	@IsEnum(IncidentPriorityEnum)
	priority: IncidentPriorityEnum

	@IsEnum(IncidentStatusEnum)
	status: IncidentStatusEnum

	@IsUUID()
	elevatorId: string
}

export class UpdateIncidentDto extends PartialType(OmitType(CreateIncidentDto, ['elevatorId' as const])) {}
