import { ArgumentsHost, Catch, ExceptionFilter, HttpException, HttpStatus, Logger } from '@nestjs/common'
import { Response } from 'express'

@Catch()
export class AllExceptionsFilter implements ExceptionFilter {
	private readonly logger = new Logger(AllExceptionsFilter.name)

	catch(exception: unknown, host: ArgumentsHost) {
		const res = host.switchToHttp().getResponse<Response>()

		const status =
			exception instanceof HttpException ? exception.getStatus() : HttpStatus.INTERNAL_SERVER_ERROR

		let message = 'Internal server error'
		if (exception instanceof HttpException) {
			const payload = exception.getResponse()
			const extracted =
				typeof payload === 'string' ? payload : (payload as { message?: string | string[] })?.message
			// ValidationPipe trả về mảng message
			message = Array.isArray(extracted) ? extracted.join(', ') : (extracted ?? exception.message)
		}

		if (status >= HttpStatus.INTERNAL_SERVER_ERROR) {
			this.logger.error(exception instanceof Error ? exception.stack : String(exception))
		}

		res.status(status).json({
			code: status,
			message,
			data: null
		})
	}
}
