import { Column, Entity, PrimaryColumn } from 'typeorm'

@Entity('search_index')
export class SearchIndex {
	@PrimaryColumn({ name: 'token', type: 'varchar', length: 64 })
	token: string

	@PrimaryColumn({ name: 'entity_type', type: 'varchar', length: 20 })
	entityType: string

	@PrimaryColumn({ name: 'entity_id', type: 'uuid' })
	entityId: string

	@Column({ name: 'term_freq', type: 'int', default: 1 })
	termFreq: number
}
