import { IsBoolean, IsEmail, IsEnum, IsOptional, IsPhoneNumber, IsString, IsStrongPassword } from 'class-validator'

import { UserRoleEnum } from '@/common/enums/user.enum'

export class UserCreateDto {
	@IsString()
	fullName: string

	@IsOptional()
	@IsEmail()
	email?: string

	@IsOptional()
	@IsPhoneNumber('VN')
	phone?: string

	@IsEnum(UserRoleEnum)
	role: UserRoleEnum

	@IsStrongPassword()
	password: string

	@IsOptional()
	@IsBoolean()
	canViewContractHistory?: boolean = false
}

export class UserUpdateDto {
	@IsOptional()
	@IsString()
	fullName?: string

	@IsOptional()
	@IsStrongPassword()
	password?: string

	@IsOptional()
	@IsBoolean()
	canViewContractHistory?: boolean = false
}
