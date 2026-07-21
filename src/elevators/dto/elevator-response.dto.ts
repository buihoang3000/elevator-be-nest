import { Expose, Type } from 'class-transformer'

import { ElevatorStatusEnum } from '@/common/enums/elevator.enum'
import { UserResponseDto } from '@/users/dto/user-response.dto'

export class ElevatorResponseDto {
	@Expose() id: string
	@Expose() code: string
	@Expose() name?: string
	@Expose() description?: string
	@Expose() minFloor: number
	@Expose() maxFloor: number
	@Expose() status: ElevatorStatusEnum
	@Expose() installationAt: Date
	@Expose() createdAt: Date
	@Expose() updatedAt: Date
	@Expose() @Type(() => UserResponseDto) operator: UserResponseDto
}

export class ElevatorListResponseDto {
	@Expose() @Type(() => ElevatorResponseDto) items: ElevatorResponseDto[]
	@Expose() total: number
}

export class ElevatorStatisticResponseDto {
	@Expose() total: number
	@Expose() active: number
	@Expose() inactive: number
}
