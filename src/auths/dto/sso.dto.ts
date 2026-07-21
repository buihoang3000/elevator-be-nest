import { Expose } from 'class-transformer'
import { IsOptional, IsString, MaxLength } from 'class-validator'

export class SSOCallbackRequestDto {
	@IsString()
	@MaxLength(255)
	code: string

	@IsOptional()
	@IsString()
	@MaxLength(255)
	codeVerifier?: string
}

export class SSOLoginUrlResponseDto {
	@Expose() authorizationUrl: string
	@Expose() state: string
}
