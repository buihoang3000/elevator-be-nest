import { Column, Entity, Index, JoinColumn, ManyToOne } from 'typeorm'

import { UuidBaseEntity } from '@/common/entities/base.entity'
import { User } from '@/users/entities/user.entity'

@Entity('notifications')
@Index('idx_notifications_user_read', ['userId', 'isRead'])
@Index('idx_notifications_user_created', ['userId', 'createdAt'])
@Index('idx_notifications_user_read_created_id', ['userId', 'isRead', 'createdAt', 'id'])
export class Notification extends UuidBaseEntity {
	@ManyToOne(() => User, { onDelete: 'CASCADE' })
	@JoinColumn({ name: 'user_id' })
	userId: string

	@Column({ name: 'entity_type', type: 'varchar', length: 50 })
	entityType: string

	@Column({ name: 'entity_id', type: 'uuid' })
	entityId: string

	@Column({ name: 'notification_type', type: 'varchar', length: 50 })
	notificationType: string

	@Column({ name: 'title', type: 'varchar', length: 255 })
	title: string

	@Column({ name: 'message', type: 'varchar', length: 500 })
	message: string

	@Column({ name: 'is_read', type: 'bool', default: false })
	isRead: boolean

	@Column({ name: 'read_at', type: 'datetime', nullable: true })
	readAt: Date | null
}
