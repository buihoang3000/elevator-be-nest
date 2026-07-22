import { Column, Entity, JoinColumn, ManyToOne, Unique } from 'typeorm'

import { UuidBaseEntity } from '@/common/entities/base.entity'
import { User } from '@/users/entities/user.entity'

import { Elevator } from './elevator.entity'

@Entity('elevators_operators')
@Unique('uq_elevator_operator', ['elevator', 'operator'])
export class ElevatorOperator extends UuidBaseEntity {
	@ManyToOne(() => Elevator, (elevator) => elevator.operators, {
		onDelete: 'CASCADE'
	})
	@JoinColumn({ name: 'elevator_id' })
	elevator: Elevator

	@ManyToOne(() => User, {
		onDelete: 'CASCADE'
	})
	@JoinColumn({ name: 'operator_id' })
	operator: User

	@Column({
		name: 'assigned_at',
		type: 'bigint'
	})
	assignedAt: number
}
