import { Expose, Type } from 'class-transformer'

import { AlarmSeverityEnum, AlarmStatusEnum } from '@/common/enums/alarm.enum'

export class AlarmResponseDto {
	@Expose() id: string
	@Expose() incidentId: string
	@Expose() elevatorCode?: string
	@Expose() title: string
	@Expose() severity: AlarmSeverityEnum
	@Expose() status: AlarmStatusEnum
	@Expose() originNodeId: string
	@Expose() handledBy?: string
	@Expose() createdAt: Date
	@Expose() updatedAt: Date
	@Expose() statusChangedAt: Date
}

export class AlarmListResponseDto {
	@Expose() @Type(() => AlarmResponseDto) items: AlarmResponseDto[]
	@Expose() total: number
}
