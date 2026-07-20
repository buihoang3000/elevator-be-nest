import { IsOptional, IsString, MaxLength } from 'class-validator'

export class AlarmActionRequestDto {
	@IsOptional()
	@IsString()
	@MaxLength(255)
	handledBy?: string
}
