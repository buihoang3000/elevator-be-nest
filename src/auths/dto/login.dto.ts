import { Expose } from 'class-transformer'
import { IsString, MaxLength } from 'class-validator'

import { UserRoleEnum } from '@/common/enums/user.enum'

export class LoginRequestDto {
	@IsString()
	@MaxLength(50)
	username: string

	@IsString()
	@MaxLength(50)
	password: string
}

export class LoginResponseDto {
	@Expose() accessToken: string
	@Expose() tokenType?: string = 'bearer'
	@Expose() role: UserRoleEnum
}

export class TokenResponseDto {
	@Expose() sub: string
	@Expose() aud: string
	@Expose() iss: string
	@Expose() role: UserRoleEnum
	@Expose() jti: string
	@Expose() token?: string
}
