import { ClassSerializerInterceptor, Module } from '@nestjs/common'
import { ConfigModule } from '@nestjs/config'
import { APP_INTERCEPTOR, Reflector } from '@nestjs/core'

import { AppController } from './app.controller'
import { AppService } from './app.service'
import { AuthModule } from './auths/auth.module'
import { UsersModule } from './users/users.module'

@Module({
	imports: [
		ConfigModule.forRoot({
			isGlobal: true
		}),
		AuthModule,
		UsersModule
	],
	controllers: [AppController],
	providers: [
		AppService,
		{
			provide: APP_INTERCEPTOR,
			useFactory: (reflector: Reflector) =>
				new ClassSerializerInterceptor(reflector, {
					excludeExtraneousValues: true,
					exposeUnsetFields: false
				}),
			inject: [Reflector]
		}
	]
})
export class AppModule {}
