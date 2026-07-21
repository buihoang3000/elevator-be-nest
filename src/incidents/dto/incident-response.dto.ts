import { Expose, Type } from 'class-transformer'

import { IncidentPriorityEnum, IncidentStatusEnum } from '@/common/enums/incident.enum'
import { Elevator } from '@/elevators/entities/elevator.entity'
import { User } from '@/users/entities/user.entity'

export class IncidentResponseDto {
	@Expose() id: string
	@Expose() title: string
	@Expose() description: string | null
	@Expose() priority: IncidentPriorityEnum
	@Expose() status: IncidentStatusEnum
	@Expose() createAt: Date
	@Expose() updateAt: Date
	@Expose() @Type(() => Object) elevator: Elevator
	@Expose() @Type(() => Object) updatedByUser: User
}

export class IncidentListResponseDto {
	@Expose() @Type(() => IncidentResponseDto) items: IncidentResponseDto[]
	@Expose() total: number
}

export class IncidentStatisticDto {
	@Expose() total: number
	@Expose() new: number
	@Expose() inProgress: number
	@Expose() inReview: number
	@Expose() close: number
	@Expose() reopen: number
}
