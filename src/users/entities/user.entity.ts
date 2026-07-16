import { Column, Entity, Generated, Index } from 'typeorm'

import { UuidBaseEntity } from '@/common/entities/base.entity'
import { UserRoleEnum } from '@/common/enums/user.enum'

@Entity('users')
export class User extends UuidBaseEntity {
	@Index()
	@Column({ type: 'int', unique: true })
	@Generated('increment')
	bit_index: number

	@Column({ type: 'varchar', length: 255 })
	full_name: string

	@Column({ type: 'varchar', length: 20, unique: true, nullable: true })
	phone: string | null

	@Column({ type: 'varchar', length: 255, unique: true, nullable: true })
	email: string | null

	@Column({ type: 'varchar', length: 255, nullable: true })
	password: string | null

	@Column({ type: 'varchar', length: 50, default: 'local' })
	auth_provider: string

	@Index()
	@Column({ type: 'varchar', length: 255, nullable: true })
	provider_sub: string | null

	@Column({ type: 'varchar', length: 64, nullable: true })
	mfa_secret: string | null

	@Column({ type: 'bool', nullable: false, default: false })
	is_mfa_enabled: boolean

	@Column({ type: 'int', default: 0 })
	mfa_failed_attempts: number

	@Column({ type: 'enum', enum: UserRoleEnum, default: UserRoleEnum.USER })
	role: UserRoleEnum

	@Column({ type: 'bool', nullable: false, default: true })
	is_active: boolean

	@Column({ type: 'bool', nullable: false, default: false })
	can_view_contract_history: boolean
}
