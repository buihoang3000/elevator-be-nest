import { Column, Entity, JoinColumn, ManyToOne } from 'typeorm'

import { UuidBaseEntity } from '@/common/entities/base.entity'
import { MaintenanceStatusEnum } from '@/common/enums/maintenance.enum'
import { Elevator } from '@/elevators/entities/elevator.entity'
import { User } from '@/users/entities/user.entity'

@Entity('maintenances')
export class Maintenance extends UuidBaseEntity {
	@ManyToOne(() => Elevator, {
		onDelete: 'CASCADE'
	})
	@JoinColumn({ name: 'elevator_id' })
	elevator: Elevator

	@Column({ name: 'scheduled_start_at', type: 'datetime' })
	scheduledStartAt: Date

	@Column({ type: 'enum', enum: MaintenanceStatusEnum })
	status: MaintenanceStatusEnum

	@Column({ name: 'complete_at', type: 'datetime', nullable: true })
	completedAt: Date

	@Column({ name: 'notes', type: 'text', nullable: true })
	notes: string

	@ManyToOne(() => User, {
		onDelete: 'SET NULL',
		nullable: true
	})
	@JoinColumn({ name: 'updated_by' })
	updatedBy: User
}
