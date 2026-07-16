import { Column, Entity } from 'typeorm'

import { UuidBaseEntity } from '@/common/entities/base.entity'
import { OutboxEventTypeEnum, OutboxStatusEnum } from '@/common/enums/alarm.enum'

@Entity('alarm_outbox')
export class AlarmOutbox extends UuidBaseEntity {
	@Column({ type: 'uuid' })
	alarmId: string

	@Column({ type: 'enum', enum: OutboxEventTypeEnum })
	eventType: OutboxEventTypeEnum

	@Column({ type: 'varchar', length: 255 })
	targetUrl: string

	@Column({ type: 'varchar', length: 128 })
	idempotencyKey: string

	@Column({ type: 'text' })
	payload: string

	@Column({ type: 'enum', enum: OutboxStatusEnum })
	status: OutboxStatusEnum

	@Column({ type: 'int', default: 0 })
	attemptCount: number

	@Column({ type: 'int' })
	nextAttemptAt: number

	@Column({ type: 'varchar', length: 255, nullable: true })
	lastError: string | null
}
