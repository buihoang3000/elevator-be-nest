import { Module } from '@nestjs/common'
import { ConfigService } from '@nestjs/config'
import { JwtModule } from '@nestjs/jwt'

import { UsersModule } from '@/users/users.module'

import { AuthService } from './auth.service'
import { TokenService } from './token.service'

@Module({
	imports: [
		UsersModule,
		JwtModule.registerAsync({
			inject: [ConfigService],
			useFactory: (config: ConfigService) => ({
				secret: config.getOrThrow<string>('SECRET_KEY')
			})
		})
	],
	providers: [AuthService, TokenService],
	exports: [AuthService, TokenService]
})
export class AuthModule {}
