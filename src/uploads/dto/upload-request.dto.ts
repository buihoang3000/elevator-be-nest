import { IsEnum, IsNumber, IsString, IsUUID } from 'class-validator'

import { EntityTypeEnum } from '@/common/enums/entity-type.enum'

export class UploadInitRequestDto {
	@IsEnum(EntityTypeEnum)
	entityType: EntityTypeEnum

	@IsUUID()
	entityId: string

	@IsString()
	fileName: string

	@IsString()
	fileType: string

	@IsNumber()
	totalSize: number

	@IsNumber()
	totalParts: number

	@IsString()
	fileHash: string
}
