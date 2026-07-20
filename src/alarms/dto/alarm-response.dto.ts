import { Expose } from 'class-transformer'

export class AlarmResponseDto {
	@Expose() id: string
	@Expose() incidentId: string
	@Expose() elevatorCode: string | null
	@Expose() title: string
	@Expose() severity: string
	@Expose() status: string
	@Expose() originNodeId: string
	@Expose() handledBy: string | null
	@Expose() createdAt: number
	@Expose() updatedAt: number
	@Expose() statusChangedAt: number
}

export class AlarmListResponseDto {
	@Expose() items: AlarmResponseDto[]
	@Expose() total: number
}
