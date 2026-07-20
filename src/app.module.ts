import { ClassSerializerInterceptor, Module } from '@nestjs/common'
import { APP_INTERCEPTOR, Reflector } from '@nestjs/core'

import { AppController } from './app.controller'
import { AppService } from './app.service'

@Module({
	imports: [],
	controllers: [AppController],
	providers: [
		AppService,
		{
			provide: APP_INTERCEPTOR,
			useFactory: (reflector: Reflector) =>
				new ClassSerializerInterceptor(reflector, {
					// Chỉ giữ field có @Expose() → tránh lộ field thừa từ entity
					excludeExtraneousValues: true,
					// Bỏ field undefined khỏi response cho gọn (tùy chọn)
					exposeUnsetFields: false
				}),
			inject: [Reflector]
		}
	]
})
export class AppModule {}
