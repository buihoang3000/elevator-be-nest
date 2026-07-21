import { Injectable, UnauthorizedException } from '@nestjs/common'
import { ConfigService } from '@nestjs/config'

import { UserResponseDto } from '@/users/dto/user-response.dto'
import { User } from '@/users/entities/user.entity'
import { UsersRepository } from '@/users/users.repository'

import { LoginRequestDto, LoginResponseDto } from './dto/login.dto'
import { MfaChallengeResponseDto, MfaSetupRequestDto, MfaSetupResponseDto } from './dto/mfa.dto'
import { TokenService } from './token.service'

@Injectable()
export class AuthService {
	constructor(
		private readonly tokenService: TokenService,
		private readonly usersRepo: UsersRepository,
		private readonly config: ConfigService
	) {}

	async loginStep1(loginRequest: LoginRequestDto): Promise<MfaChallengeResponseDto> {
		const user = await this.usersRepo.getByLogin(loginRequest.username)

		if (!user || !user.password) throw new UnauthorizedException('INVALID_CREDENTIALS')

		try {
			user.mfaFailedAttempts = 0
			await this.usersRepo.updateUser(user)
		} catch {
			throw new UnauthorizedException('INVALID_CREDENTIALS')
		}

		const mfaToken = this.tokenService.createMfaToken(user, user.isMfaEnabled)

		return {
			mfaToken,
			mfaEnrolled: user.isMfaEnabled
		}
	}

	async mfaSetup(mfaPayload: MfaSetupRequestDto): Promise<MfaSetupResponseDto> {
		const user = await this.usersRepo.getByLogin(mfaPayload.sub)

		if (!user) throw new UnauthorizedException('USER_NOT_FOUND')

		if (user.isMfaEnabled) throw new UnauthorizedException('MFA_ALREADY_ENABLED')

		const secret = this.tokenService.generateMfaSecret()
		const otpAuthUri = this.tokenService.buildOtpAuthUri(secret, user.email || user.phone || user.id)
		const qrCodeBase64 = await this.tokenService.buildQrCodeBase64(otpAuthUri)

		try {
			user.mfaSecret = secret
			await this.usersRepo.updateUser(user)
		} catch {
			throw new UnauthorizedException('MFA_SETUP_FAILED')
		}

		return {
			secret,
			otpAuthUri,
			qrCodeBase64
		}
	}

	private async registerMfaFailedAttempt(user: User) {
		try {
			user.mfaFailedAttempts = (user.mfaFailedAttempts || 0) + 1
			await this.usersRepo.updateUser(user)
		} catch {
			throw new UnauthorizedException('MFA_FAILED_ATTEMPT_REGISTER_FAILED')
		}
	}

	async mfaConfirm(mfaPayload: MfaSetupRequestDto, code: string): Promise<LoginResponseDto> {
		const user = await this.usersRepo.getByLogin(mfaPayload.sub)

		if (!user) throw new UnauthorizedException('USER_NOT_FOUND')

		if (!user.mfaSecret) throw new UnauthorizedException('MFA_NOT_SETUP')

		if (!this.tokenService.verifyTotpCode(user.mfaSecret, code)) {
			await this.registerMfaFailedAttempt(user)
			throw new UnauthorizedException('INVALID_MFA_CODE')
		}

		try {
			user.isMfaEnabled = true
			user.mfaFailedAttempts = 0
			await this.usersRepo.updateUser(user)
		} catch {
			throw new UnauthorizedException('MFA_FAILED_ATTEMPT_RESET_FAILED')
		}

		const accessToken = this.tokenService.createAccessToken(user)
		return {
			accessToken,
			role: user.role
		}
	}

	private checkAttempts(user: User) {
		if (user.mfaFailedAttempts >= (this.config.get<number>('MFA_MAX_FAILED_ATTEMPTS') ?? 5)) {
			throw new UnauthorizedException('MFA_TOO_MANY_FAILED_ATTEMPTS')
		}
	}

	async mfaVerify(mfaPayload: MfaSetupRequestDto, code: string): Promise<LoginResponseDto> {
		const user = await this.usersRepo.getByLogin(mfaPayload.sub)

		if (!user) throw new UnauthorizedException('USER_NOT_FOUND')

		if (!user.mfaSecret || !user.isMfaEnabled) throw new UnauthorizedException('MFA_NOT_SETUP')

		this.checkAttempts(user)

		if (!this.tokenService.verifyTotpCode(user.mfaSecret, code)) {
			await this.registerMfaFailedAttempt(user)
			throw new UnauthorizedException('INVALID_MFA_CODE')
		}

		try {
			user.mfaFailedAttempts = 0
			await this.usersRepo.updateUser(user)
		} catch {
			throw new UnauthorizedException('MFA_FAILED_ATTEMPT_RESET_FAILED')
		}

		const accessToken = this.tokenService.createAccessToken(user)
		return {
			accessToken,
			role: user.role
		}
	}

	async getCurrentUser(token: string): Promise<UserResponseDto> {
		const payload = this.tokenService.verifyToken(token)
		const user = await this.usersRepo.getByLogin(payload.sub)

		if (!user) throw new UnauthorizedException('USER_NOT_FOUND')

		return user
	}

	async refreshAccessToken(token: string): Promise<LoginResponseDto> {
		const payload = this.tokenService.verifyToken(token)
		const user = await this.usersRepo.getByLogin(payload.sub)

		if (!user) throw new UnauthorizedException('USER_NOT_FOUND')

		const accessToken = this.tokenService.createAccessToken(user)
		return {
			accessToken,
			role: user.role
		}
	}
}
