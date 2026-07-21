import { IsDate, IsEnum, IsOptional, IsString, IsUUID } from 'class-validator'

import { MaintenanceStatusEnum } from '@/common/enums/maintenance.enum'

export class MaintenanceCreateDto {
	@IsUUID()
	elevatorId: string

	@IsDate()
	scheduledStartAt: Date

	@IsEnum(MaintenanceStatusEnum)
	maintenanceStatus: MaintenanceStatusEnum

	@IsOptional()
	@IsString()
	notes?: string
}

export class MaintenanceUpdateDto {
	@IsOptional()
	@IsUUID()
	elevatorId: string

	@IsOptional()
	@IsDate()
	scheduledStartAt?: Date

	@IsOptional()
	@IsEnum(MaintenanceStatusEnum)
	maintenanceStatus?: MaintenanceStatusEnum

	@IsOptional()
	@IsString()
	notes?: string

	@IsOptional()
	@IsDate()
	completedAt?: Date
}
