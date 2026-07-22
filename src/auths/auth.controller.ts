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
	@ResponseMessage('MFA setup successful. Secret and QR code issued.')
	async mfaSetup(@CurrentUser() payload: TokenPayload): Promise<MfaSetupResponseDto> {
		return this.authService.mfaSetup(payload.sub)
	}

	@Post('mfa/confirm')
	@UseGuards(TokenScopeGuard(TokenScopeEnum.MFA))
	@ResponseMessage('MFA confirmation successful. Access token issued.')
	async mfaConfirm(
		@CurrentUser() payload: TokenPayload,
		@Body() body: MfaConfirmRequestDto
	): Promise<LoginResponseDto> {
		return this.authService.mfaConfirm(payload.sub, body.code)
	}

	@Post('mfa/verify')
	@UseGuards(TokenScopeGuard(TokenScopeEnum.MFA))
	@ResponseMessage('Verification successful. Access token issued.')
	async mfaVerify(@CurrentUser() payload: TokenPayload, @Body() body: MfaVerifyRequestDto): Promise<LoginResponseDto> {
		return this.authService.mfaVerify(payload.sub, body.code)
	}

	@Get('refresh-token')
	@UseGuards(TokenScopeGuard())
	@ResponseMessage('Access token refreshed successfully.')
	async refreshToken(@CurrentUser() payload: TokenPayload): Promise<LoginResponseDto> {
		return this.authService.refreshAccessToken(payload.sub)
	}
}
