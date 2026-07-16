import { Expose, Type } from 'class-transformer'

import { Elevator } from '@/elevators/entities/elevator.entity'
import { User } from '@/users/entities/user.entity'

export class IncidentResponseDto {
	@Expose() id: string
	@Expose() title: string
	@Expose() description: string | null
	@Expose() priority: number
	@Expose() status: number
	@Expose() createAt: Date
	@Expose() updateAt: Date
	@Expose() @Type(() => Object) elevator: Elevator
	@Expose() @Type(() => Object) updatedByUser: User
}

export class IncidentListResponseDto {
	items: IncidentResponseDto[]
	total: number
}

export class IncidentStatisticDto {
	total: number
	new: number
	inProgress: number
	inReview: number
	close: number
	reopen: number
}
