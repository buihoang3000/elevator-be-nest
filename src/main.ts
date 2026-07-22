import { ValidationPipe } from '@nestjs/common'
import { NestFactory } from '@nestjs/core'

import { AppModule } from './app.module'

async function bootstrap() {
	const app = await NestFactory.create(AppModule)

	const corsOrigins = (process.env.CORS_ORIGIN ?? 'http://localhost:5173,http://127.0.0.1:5173')
		.split(',')
		.map((o) => o.trim())
		.filter(Boolean)

	app.enableCors({
		origin: corsOrigins,
		methods: ['GET', 'POST', 'PUT', 'DELETE', 'PATCH', 'OPTIONS'],
		allowedHeaders: ['Content-Type', 'Authorization', 'ngrok-skip-browser-warning'],
		credentials: true
	})

	app.setGlobalPrefix('api')
	app.useGlobalPipes(new ValidationPipe({ whitelist: true, transform: true }))

	await app.listen(process.env.PORT ?? 3000)
}
void bootstrap()
