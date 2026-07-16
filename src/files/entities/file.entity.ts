import { Column, Entity, Index, JoinColumn, ManyToOne } from 'typeorm'

import { UuidBaseEntity } from '@/common/entities/base.entity'
import { User } from '@/users/entities/user.entity'

@Entity('files')
@Index('idx_files_entity', ['entityType', 'entityId'])
export class Files extends UuidBaseEntity {
	@Index()
	@Column({ name: 'entity_type', type: 'varchar', length: 50 })
	entityType: string

	@Index()
	@Column({ name: 'entity_id', type: 'varchar', length: 32 })
	entityId: string

	@Column({ name: 'file_path', type: 'varchar', length: 255 })
	filePath: string

	@Column({ name: 'file_name', type: 'varchar', length: 255 })
	fileName: string

	@Column({ name: 'file_type', type: 'varchar', length: 100 })
	fileType: string

	@Column({ name: 'file_size', type: 'bigint' })
	fileSize: number

	@ManyToOne(() => User, { onDelete: 'CASCADE' })
	@JoinColumn({ name: 'upload_user_id' })
	uploadUserId: string
}
