import { Injectable, UnauthorizedException } from '@nestjs/common'
import { ConfigService } from '@nestjs/config'
import { JwtService } from '@nestjs/jwt'
import { generateSecret, verifySync } from 'otplib'
import * as QRCode from 'qrcode'

import { TokenScopeEnum } from '@/common/enums/auth.enum'
import { TokenPayload } from '@/common/interfaces/token-payload.interface'
import { User } from '@/users/entities/user.entity'

@Injectable()
export class TokenService {
	constructor(
		private readonly jwt: JwtService,
		private readonly config: ConfigService
	) {}

	createAccessToken(user: User, expiresDelta?: number): string {
		const tokenExpireMinutes = expiresDelta ?? this.config.get<number>('ACCESS_TOKEN_EXPIRE_MINUTES') ?? 5

		return this.jwt.sign(
			{
				sub: user.email || user.phone || user.id,
				jti: user.id,
				scope: TokenScopeEnum.ACCESS,
				role: user.role
			},
			{
				audience: this.config.get<string>('AUDIENCE') ?? 'mbe-elevator',
				issuer: this.config.get<string>('ISS') ?? 'iu2000',
				expiresIn: `${tokenExpireMinutes}m`
			}
		)
	}

	verifyToken(token: string): TokenPayload {
		try {
			return this.jwt.verify<TokenPayload>(token, {
				audience: this.config.get<string>('AUDIENCE') ?? 'mbe-elevator',
				issuer: this.config.get<string>('ISS') ?? 'iu2000'
			})
		} catch {
			throw new UnauthorizedException('INVALID_TOKEN')
		}
	}

	createMfaToken(user: User, mfaEnrolled: boolean): string {
		const tokenExpireMinutes = this.config.get<number>('MFA_TOKEN_EXPIRE_MINUTES') ?? 5

		return this.jwt.sign(
			{
				sub: user.email || user.phone || user.id,
				jti: user.id,
				scope: TokenScopeEnum.MFA,
				mfaEnrolled
			},
			{
				audience: this.config.get<string>('AUDIENCE') ?? 'mbe-elevator',
				issuer: this.config.get<string>('ISS') ?? 'iu2000',
				expiresIn: `${tokenExpireMinutes}m`
			}
		)
	}

	generateMfaSecret(): string {
		return generateSecret()
	}

	buildOtpAuthUri(secret: string, accountName: string): string {
		const issuer = this.config.get<string>('ISS') ?? 'iu2000'
		const label = encodeURIComponent(accountName)
		const encodedIssuer = encodeURIComponent(issuer)

		return `otpauth://totp/${label}?secret=${secret}&issuer=${encodedIssuer}`
	}

	async buildQrCodeBase64(otpAuthUri: string): Promise<string> {
		const dataUrl = await QRCode.toDataURL(otpAuthUri)
		return dataUrl.replace(/^data:image\/png;base64,/, '')
	}

	verifyTotpCode(secret: string, code: string): boolean {
		return verifySync({ token: code, secret }).valid
	}
}
