import { Column, Entity, OneToMany } from 'typeorm'

import { UuidBaseEntity } from '@/common/entities/base.entity'
import { ElevatorStatusEnum } from '@/common/enums/elevator.enum'
import { ContractElevator } from '@/contracts/entities/contract-elevator.entity'

import { ElevatorOperator } from './elevator-operator.entity'

@Entity('elevators')
export class Elevator extends UuidBaseEntity {
	@Column({ name: 'code', type: 'varchar', length: 100, unique: true })
	code: string

	@Column({ name: 'name', type: 'varchar', length: 255, nullable: true })
	name: string | null

	@Column({ name: 'address', type: 'varchar', length: 255 })
	address: string

	@Column({ name: 'min_floor', type: 'int' })
	minFloor: number

	@Column({ name: 'max_floor', type: 'int' })
	maxFloor: number

	@Column({ name: 'status', type: 'enum', enum: ElevatorStatusEnum })
	status: ElevatorStatusEnum

	@OneToMany(() => ElevatorOperator, (operator) => operator.elevator)
	operators: ElevatorOperator[]

	@OneToMany(() => ContractElevator, (contractElevator) => contractElevator.elevator)
	contracts: ContractElevator[]
}
