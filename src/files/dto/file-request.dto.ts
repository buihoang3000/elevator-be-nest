import { IsEnum, IsUUID } from 'class-validator'

import { EntityTypeEnum } from '@/common/enums/entity-type.enum'

export class FileCreateDto {
	@IsUUID()
	entityId: string

	@IsEnum(EntityTypeEnum)
	entityType: EntityTypeEnum
}
