import { Expose, Type } from 'class-transformer'

import { MaintenanceStatusEnum } from '@/common/enums/maintenance.enum'
import { ElevatorResponseDto } from '@/elevators/dto/elevator-response.dto'
import { UserResponseDto } from '@/users/dto/user-response.dto'

export class MaintenanceResponseDto {
	@Expose() id: string
	@Expose() scheduledStartAt: Date
	@Expose() status: MaintenanceStatusEnum
	@Expose() notes?: string
	@Expose() createdAt: Date
	@Expose() updatedAt: Date
	@Expose() completedAt?: Date
	@Expose() @Type(() => ElevatorResponseDto) elevator?: ElevatorResponseDto
	@Expose() @Type(() => UserResponseDto) updatedByUser?: UserResponseDto
}

export class MaintenanceListResponseDto {
	@Expose() @Type(() => MaintenanceResponseDto) items: MaintenanceResponseDto[]
	@Expose() total: number
}

export class MaintenanceStatisticsResponseDto {
	@Expose() total: number
	@Expose() scheduled: number
	@Expose() upcoming: number
	@Expose() overdue: number
	@Expose() inProgress: number
	@Expose() underReview: number
	@Expose() completed: number
	@Expose() failed: number
}
