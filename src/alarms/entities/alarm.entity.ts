import { Column, Entity } from 'typeorm'

import { UuidBaseEntity } from '@/common/entities/base.entity'
import { AlarmSeverityEnum, AlarmStatusEnum } from '@/common/enums/alarm.enum'

@Entity('alarms')
export class Alarms extends UuidBaseEntity {
	@Column({ type: 'uuid' })
	incidentId: string

	@Column({ type: 'varchar', length: 64, nullable: true })
	elevatorCode: string | null

	@Column({ type: 'varchar', length: 255 })
	title: string

	@Column({ type: 'enum', enum: AlarmSeverityEnum })
	serverity: AlarmSeverityEnum

	@Column({ type: 'enum', enum: AlarmStatusEnum })
	status: AlarmStatusEnum

	@Column({ type: 'varchar', length: 64 })
	originNodeId: string

	@Column({ type: 'varchar', length: 64, nullable: true })
	handledBy: string | null

	@Column({ type: 'int' })
	statusChangedAt: number
}
