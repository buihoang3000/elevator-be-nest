import { Column, Entity, Unique } from 'typeorm'

import { IdempotencyStatusEnum } from '../enums/idempotency.enum'
import { UuidBaseEntity } from './base.entity'

@Entity('idempotency_keys')
@Unique('uq_idempotency_key_scope', ['method', 'path'])
export class IdempotencyKey extends UuidBaseEntity {
	@Column({ name: 'idempotency_key', type: 'varchar', length: 64 })
	indempotencyKey: string

	@Column({ type: 'varchar', length: 10 })
	method: string

	@Column({ type: 'varchar', length: 255 })
	path: string

	@Column({ name: 'request_hash', length: 64 })
	requestHash: string

	@Column({ type: 'enum', enum: IdempotencyStatusEnum })
	status: IdempotencyStatusEnum

	@Column({ name: 'response_code', type: 'int', nullable: true })
	responseCode: number

	@Column({ name: 'response_body', type: 'text', nullable: true })
	responseBody: string
}
