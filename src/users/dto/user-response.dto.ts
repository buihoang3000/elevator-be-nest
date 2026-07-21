import { Expose, Type } from 'class-transformer'

import { UserRoleEnum } from '@/common/enums/user.enum'

export class UserResponseDto {
	@Expose() id: string
	@Expose() fullName: string
	@Expose() email?: string
	@Expose() phone?: string
	@Expose() role: UserRoleEnum
	@Expose() isActive: boolean
	@Expose() createdAt: Date
	@Expose() updatedAt: Date
	@Expose() canViewContractHistory: boolean
}

export class UserListResponseDto {
	@Expose() @Type(() => UserResponseDto) items: UserResponseDto[]
	@Expose() total: number
}

export class UserStatisticResponseDto {
	@Expose() total: number
	@Expose() admins: number
	@Expose() operators: number
	@Expose() users: number
}

export class OnlineUserResponseDto {
	@Expose() id: string
	@Expose() fullName: string
	@Expose() role: UserRoleEnum
	@Expose() bitIndex: number
}

export class OnlineListResponseDto {
	@Expose() @Type(() => OnlineUserResponseDto) items: OnlineUserResponseDto[]
	@Expose() total: number
}

export class OnlineCountResponseDto {
	@Expose() count: number
}
