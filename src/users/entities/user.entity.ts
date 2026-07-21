import { Column, Entity, Generated, Index } from 'typeorm'

import { UuidBaseEntity } from '@/common/entities/base.entity'
import { UserRoleEnum } from '@/common/enums/user.enum'

@Entity('users')
export class User extends UuidBaseEntity {
	@Index()
	@Column({ name: 'bit_index', type: 'int', unique: true })
	@Generated('increment')
	bitIndex: number

	@Column({ name: 'full_name', type: 'varchar', length: 255 })
	fullName: string

	@Column({ name: 'phone', type: 'varchar', length: 20, unique: true, nullable: true })
	phone?: string

	@Column({ name: 'email', type: 'varchar', length: 255, unique: true, nullable: true })
	email?: string

	@Column({ name: 'password', type: 'varchar', length: 255, nullable: true })
	password?: string

	@Column({ name: 'auth_provider', type: 'varchar', length: 50, default: 'local' })
	authProvider: string

	@Index()
	@Column({ name: 'provider_sub', type: 'varchar', length: 255, nullable: true })
	providerSub?: string

	@Column({ name: 'mfa_secret', type: 'varchar', length: 64, nullable: true })
	mfaSecret?: string

	@Column({ name: 'is_mfa_enabled', type: 'bool', nullable: false, default: false })
	isMfaEnabled: boolean

	@Column({ name: 'mfa_failed_attempts', type: 'int', default: 0 })
	mfaFailedAttempts: number

	@Column({ name: 'role', type: 'enum', enum: UserRoleEnum, default: UserRoleEnum.USER })
	role: UserRoleEnum

	@Column({ name: 'is_active', type: 'bool', nullable: false, default: true })
	isActive: boolean

	@Column({ name: 'can_view_contract_history', type: 'bool', nullable: false, default: false })
	canViewContractHistory: boolean
}
