import { Body, Controller, Get, Post } from '@nestjs/common'

import { AuthService } from './auth.service'
import { LoginRequestDto, LoginResponseDto } from './dto/login.dto'
import {
	MfaChallengeResponseDto,
	MfaConfirmRequestDto,
	MfaSetupRequestDto,
	MfaSetupResponseDto,
	MfaVerifyRequestDto
} from './dto/mfa.dto'

@Controller('auth')
export class AuthController {
	constructor(private readonly authService: AuthService) {}

	@Post('login')
	async login(@Body() loginRequest: LoginRequestDto): Promise<MfaChallengeResponseDto> {
		return this.authService.loginStep1(loginRequest)
	}

	@Post('mfa/setup')
	async mfaSetup(@Body() mfaPayload: MfaSetupRequestDto): Promise<MfaSetupResponseDto> {
		return this.authService.mfaSetup(mfaPayload)
	}

	@Post('mfa/confirm')
	async mfaConfirm(
		@Body() mfaPayload: MfaSetupRequestDto,
		@Body() body: MfaConfirmRequestDto
	): Promise<LoginResponseDto> {
		return this.authService.mfaConfirm(mfaPayload, body.code)
	}

	@Post('mfa/verify')
	async mfaVerify(
		@Body() mfaPayload: MfaSetupRequestDto,
		@Body() body: MfaVerifyRequestDto
	): Promise<LoginResponseDto> {
		return this.authService.mfaVerify(mfaPayload, body.code)
	}

	@Get('secure-token')
	secureToken(): string {
		return 'This is a secure token endpoint'
	}

	@Get('refresh-token')
	async refreshToken(@Body('token') token: string): Promise<LoginResponseDto> {
		return this.authService.refreshAccessToken(token)
	}
}
