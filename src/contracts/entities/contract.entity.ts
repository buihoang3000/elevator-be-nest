import { Column, Entity, JoinColumn, ManyToOne, OneToMany } from 'typeorm'

import { UuidBaseEntity } from '@/common/entities/base.entity'
import { User } from '@/users/entities/user.entity'

import { ContractElevator } from './contract-elevator.entity'

@Entity('contracts')
export class Contracts extends UuidBaseEntity {
	@Column({ name: 'code', type: 'varchar', length: 100, unique: true })
	code: string

	@Column({ name: 'signed_at', type: 'datetime' })
	signedAt: Date

	@Column({ name: 'expired_at', type: 'datetime' })
	expiredAt: Date

	@Column({ name: 'contract_value', type: 'float' })
	contractValue: number

	@Column({ name: 'description', type: 'text', nullable: true })
	description: string | null

	@Column({ name: 'priority', type: 'int', default: 1 })
	priority: number

	@Column({ name: 'is_active', type: 'bool', default: true })
	isActive: boolean

	@ManyToOne(() => User, { onDelete: 'RESTRICT' })
	@JoinColumn({ name: 'customer_id' })
	customer: User

	@OneToMany(() => ContractElevator, (contractElevator) => contractElevator.contract)
	elevators: ContractElevator[]
}
