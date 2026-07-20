import { Expose } from 'class-transformer'
import { IsString, Max } from 'class-validator'

export class SSOCallbackRequestDto {
	@IsString()
	@Max(255)
	code: string

	@IsString()
	@Max(255)
	codeVerifier?: string
}

export class SSOLoginUrlResponseDto {
	@Expose() authorizationUrl: string
	@Expose() state: string
}
