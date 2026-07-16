import { Column, Entity, JoinColumn, ManyToOne, OneToMany } from 'typeorm'

import { UuidBaseEntity } from '@/common/entities/base.entity'
import { User } from '@/users/entities/user.entity'

import { ContractElevator } from './contract-elevator.entity'

@Entity('contracts')
export class Contracts extends UuidBaseEntity {
	@Column({ type: 'varchar', length: 100, unique: true })
	code: string

	@Column({ type: 'datetime' })
	signedAt: Date

	@Column({ type: 'datetime' })
	expiredAt: Date

	@Column({ type: 'float' })
	contractValue: number

	@Column({ type: 'text', nullable: true })
	description: string | null

	@Column({ type: 'int', default: 1 })
	priority: number

	@Column({ type: 'bool', default: true })
	isActive: boolean

	@ManyToOne(() => User, { onDelete: 'RESTRICT' })
	@JoinColumn({ name: 'customer_id' })
	customer: User

	@OneToMany(() => ContractElevator, (contractElevator) => contractElevator.contract)
	elevators: ContractElevator[]
}
