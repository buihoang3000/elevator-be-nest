import { CreateDateColumn, PrimaryGeneratedColumn, UpdateDateColumn } from 'typeorm'

export abstract class UuidBaseEntity {
	@PrimaryGeneratedColumn('uuid')
	id: string

	@CreateDateColumn({ name: 'created_at', type: 'datetime' })
	createdAt: Date

	@UpdateDateColumn({ name: 'updated_at', type: 'datetime' })
	updatedAt: Date
}
