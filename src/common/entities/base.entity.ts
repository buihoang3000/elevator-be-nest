import { CreateDateColumn, PrimaryGeneratedColumn, UpdateDateColumn } from 'typeorm'

export abstract class UuidBaseEntity {
	@PrimaryGeneratedColumn('uuid')
	id: string

	@CreateDateColumn({ type: 'datetime' })
	createdAt: Date

	@UpdateDateColumn({ type: 'datetime' })
	updatedAt: Date
}
