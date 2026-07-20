import { Column, Entity, Index } from 'typeorm'

import { UuidBaseEntity } from '@/common/entities/base.entity'

@Entity('upload_sessions')
@Index('idx_upload_sessions_entity', ['entityType', 'entityId'])
export class UploadSession extends UuidBaseEntity {
	@Index()
	@Column({ name: 'entity_type', type: 'varchar', length: 50 })
	entityType: string

	@Index()
	@Column({ name: 'entity_id', type: 'uuid' })
	entityId: string

	@Column({ name: 'file_name', type: 'varchar', length: 255 })
	fileName: string

	@Column({ name: 'file_type', type: 'varchar', length: 100, nullable: true })
	fileType: string | null

	@Column({ name: 'total_size', type: 'bigint' })
	totalSize: number

	@Column({ name: 'total_parts', type: 'bigint' })
	totalParts: number

	@Column({ name: 'file_hash', type: 'varchar', length: 64 })
	fileHash: string

	@Column({ name: 'object_key', type: 'varchar', length: 255 })
	objectKey: string

	@Column({ name: 's3_upload_id', type: 'varchar', length: 255, nullable: true })
	s3UploadId: string | null

	@Index()
	@Column({ name: 'status', type: 'varchar', length: 20 })
	status: string

	@Column({ name: 'error_code', type: 'varchar', length: 50, nullable: true })
	errorCode: string | null

	@Column({ name: 'result_file_id', type: 'uuid', nullable: true })
	resultFileId: string | null

	@Column({ name: 'uploaded_user_id', type: 'uuid', nullable: true })
	uploadedUserId: string | null
}
