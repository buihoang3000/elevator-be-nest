import { Entity, JoinColumn, ManyToOne, Unique } from 'typeorm'

import { UuidBaseEntity } from '@/common/entities/base.entity'
import { Elevator } from '@/elevators/entities/elevator.entity'

import { Contracts } from './contract.entity'

@Entity('contracts_elevators')
@Unique('uq_contract_elevator', ['contract', 'elevator'])
export class ContractElevator extends UuidBaseEntity {
	@ManyToOne(() => Contracts, (contract) => contract.elevators, {
		onDelete: 'CASCADE'
	})
	@JoinColumn({ name: 'contract_id' })
	contract: Contracts

	@ManyToOne(() => Elevator, (elevator) => elevator.contracts, {
		onDelete: 'CASCADE'
	})
	@JoinColumn({ name: 'elevator_id' })
	elevator: Elevator
}
