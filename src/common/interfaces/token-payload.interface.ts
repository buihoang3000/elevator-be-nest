import { TokenScopeEnum } from '@/common/enums/auth.enum'

import { UserRoleEnum } from '../enums/user.enum'

export interface TokenPayload {
	sub: string
	jti: string
	scope: TokenScopeEnum
	mfaEnrolled?: boolean
	iat: number
	exp: number
	aud: string
	iss: string
	role?: UserRoleEnum
}
