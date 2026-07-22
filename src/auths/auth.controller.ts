import { Body, Controller, Get, Post, UseGuards } from '@nestjs/common'

import { ResponseMessage } from '@/common/decorators/response-meta.decorator'
import { TokenScopeEnum } from '@/common/enums/auth.enum'
import type { TokenPayload } from '@/common/interfaces/token-payload.interface'

import { AuthService } from './auth.service'
import { CurrentUser } from './decorators/current-user.decorator'
import { LoginRequestDto, LoginResponseDto } from './dto/login.dto'
import { MfaChallengeResponseDto, MfaConfirmRequestDto, MfaSetupResponseDto, MfaVerifyRequestDto } from './dto/mfa.dto'
import { TokenScopeGuard } from './guards/token-scope.guard'

@Controller('auth')
export class AuthController {
	constructor(private readonly authService: AuthService) {}

	@Post('login')
	@ResponseMessage('Login step 1 successful. MFA challenge issued.')
	async login(@Body() loginRequest: LoginRequestDto): Promise<MfaChallengeResponseDto> {
		return this.authService.loginStep1(loginRequest)
	}

	@Post('mfa/setup')
	@UseGuards(TokenScopeGuard(TokenScopeEnum.MFA))
	async mfaSetup(@CurrentUser() payload: TokenPayload): Promise<MfaSetupResponseDto> {
		return this.authService.mfaSetup(payload.sub)
	}

	@Post('mfa/confirm')
	@UseGuards(TokenScopeGuard(TokenScopeEnum.MFA))
	async mfaConfirm(
		@CurrentUser() payload: TokenPayload,
		@Body() body: MfaConfirmRequestDto
	): Promise<LoginResponseDto> {
		return this.authService.mfaConfirm(payload.sub, body.code)
	}

	@Post('mfa/verify')
	@UseGuards(TokenScopeGuard(TokenScopeEnum.MFA))
	async mfaVerify(@CurrentUser() payload: TokenPayload, @Body() body: MfaVerifyRequestDto): Promise<LoginResponseDto> {
		return this.authService.mfaVerify(payload.sub, body.code)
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
