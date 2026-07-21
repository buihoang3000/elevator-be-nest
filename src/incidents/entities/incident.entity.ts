import { Column, Entity, JoinColumn, ManyToOne } from 'typeorm'

import { UuidBaseEntity } from '@/common/entities/base.entity'
import { IncidentPriorityEnum, IncidentStatusEnum } from '@/common/enums/incident.enum'
import { Elevator } from '@/elevators/entities/elevator.entity'
import { User } from '@/users/entities/user.entity'

@Entity('incidents')
export class Incident extends UuidBaseEntity {
	@Column({ name: 'title', type: 'varchar', length: 255 })
	title: string

	@Column({ name: 'elevator_id', type: 'uuid' })
	elevatorId: string

	@Column({ name: 'description', type: 'varchar', length: 255, nullable: true })
	description: string | null

	@Column({ name: 'reporter_user_id', type: 'uuid', nullable: true })
	reporterUserId: string | null

	@Column({
		name: 'priority',
		type: 'enum',
		enum: IncidentPriorityEnum,
		default: IncidentPriorityEnum.LOW
	})
	priority: IncidentPriorityEnum

	@Column({ name: 'status', type: 'enum', enum: IncidentStatusEnum, default: IncidentStatusEnum.NEW })
	status: IncidentStatusEnum

	@Column({ name: 'updated_by', type: 'uuid', nullable: true })
	updatedBy: string | null

	@ManyToOne(() => Elevator, { eager: true, onDelete: 'CASCADE' })
	@JoinColumn({ name: 'elevator_id' })
	elevator: Elevator

	@ManyToOne(() => User, { eager: true, onDelete: 'SET NULL', nullable: true })
	@JoinColumn({ name: 'reporter_user_id' })
	reportedUser: User | null

	@ManyToOne(() => User, {
		eager: true,
		onDelete: 'SET NULL',
		nullable: true
	})
	@JoinColumn({ name: 'updated_by' })
	updatedByUser: User | null
}
