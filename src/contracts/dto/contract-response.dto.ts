import { Expose, Type } from 'class-transformer'

import { ElevatorResponseDto } from '@/elevators/dto/elevator-response.dto'
import { UserResponseDto } from '@/users/dto/user-response.dto'

export class ContractResponseDto {
	@Expose() id: string
	@Expose() code: string
	@Expose() customerId: string
	@Expose() signedAt: Date
	@Expose() expiredAt: Date
	@Expose() contractValue: number
	@Expose() description?: string
	@Expose() priority: number
	@Expose() createdAt: Date
	@Expose() updatedAt: Date
	@Expose() isActive: boolean
	@Expose() @Type(() => Object) customer?: UserResponseDto
	@Expose() @Type(() => Object) elevators?: ElevatorResponseDto[]
}

export class ContractListResponseDto {
	@Expose() @Type(() => ContractResponseDto) items: ContractResponseDto[]
	@Expose() total: number
}

export class ContractStatisticResponse {
	@Expose() total: number
	@Expose() active: number
	@Expose() inactive: number
}
