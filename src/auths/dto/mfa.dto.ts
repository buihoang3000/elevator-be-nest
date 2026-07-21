import { Expose } from 'class-transformer'
import { IsString } from 'class-validator'

export class MfaChallengeResponseDto {
	@Expose() mfaToken: string
	@Expose() mfaEnrolled: boolean
	@Expose() tokenType?: string = 'mfa'
}

export class MfaSetupRequestDto {
	@IsString()
	sub: string
}

export class MfaSetupResponseDto {
	@Expose() secret: string
	@Expose() otpAuthUri: string
	@Expose() qrCodeBase64: string
}

export class MfaConfirmRequestDto {
	@IsString()
	code: string
}

export class MfaVerifyRequestDto {
	@IsString()
	code: string
}
