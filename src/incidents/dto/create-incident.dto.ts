import { IsEnum, IsOptional, IsString, IsUUID, MaxLength } from 'class-validator'

import { IncidentPriority, IncidentStatus } from '@/common/enums/incident.enum'

export class CreateIncidentDto {
	@IsString()
	@MaxLength(255)
	title: string

	@IsOptional()
	@IsString()
	@MaxLength(255)
	description?: string

	@IsEnum(IncidentPriority)
	priority: IncidentPriority

	@IsEnum(IncidentStatus)
	status: IncidentStatus

	@IsUUID()
	elevatorId: string
}
