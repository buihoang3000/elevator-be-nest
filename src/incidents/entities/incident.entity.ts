import { Column, Entity, JoinColumn, ManyToOne } from 'typeorm'

import { UuidBaseEntity } from '@/common/entities/base.entity'
import { IncidentPriority, IncidentStatus } from '@/common/enums/incident.enum'
import { Elevator } from '@/elevators/entities/elevator.entity'
import { User } from '@/users/entities/user.entity'

@Entity('incidents')
export class Incident extends UuidBaseEntity {
	@Column({ type: 'varchar', length: 255 })
	title: string

	@Column({ type: 'uuid' })
	elevatorId: string

	@Column({ type: 'varchar', length: 255, nullable: true })
	description: string | null

	@Column({ type: 'uuid', nullable: true })
	reporterUserId: string | null

	@Column({
		type: 'enum',
		enum: IncidentPriority,
		default: IncidentPriority.LOW
	})
	priority: IncidentPriority

	@Column({ type: 'enum', enum: IncidentStatus, default: IncidentStatus.NEW })
	status: IncidentStatus

	@Column({ type: 'uuid', nullable: true })
	updatedBy: string | null

	@ManyToOne(() => Elevator, { eager: true, onDelete: 'CASCADE' })
	@JoinColumn({ name: 'elevatorId' })
	elevator: Elevator

	@ManyToOne(() => User, { eager: true, onDelete: 'SET NULL', nullable: true })
	@JoinColumn({ name: 'reporterUserId' })
	reportedUser: User | null

	@ManyToOne(() => User, {
		eager: true,
		onDelete: 'SET NULL',
		nullable: true
	})
	@JoinColumn({ name: 'updatedBy' })
	updatedByUser: User | null
}
