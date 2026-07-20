import { Column, Entity, Index, Unique } from 'typeorm'

import { UuidBaseEntity } from '@/common/entities/base.entity'

@Entity('upload_parts')
@Unique('uq_upload_part_session_number', ['session_id', 'partNumber'])
@Index('idx_upload_parts_session', ['session_id'])
export class UploadPart extends UuidBaseEntity {
	@Index()
	@Column({ name: 'session_id', type: 'uuid' })
	sessionId: string

	@Column({ name: 'part_number', type: 'bigint' })
	partNumber: number

	@Column({ name: 'etag', type: 'varchar', length: 255 })
	etag: string

	@Column({ name: 'part_size', type: 'bigint' })
	partSize: number

	@Column({ name: 'chunk_hash', type: 'varchar', length: 64 })
	chunkHash: string
}
