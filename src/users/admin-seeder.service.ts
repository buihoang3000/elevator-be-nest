import { Injectable, Logger, OnApplicationBootstrap } from '@nestjs/common'
import { ConfigService } from '@nestjs/config'
import * as bcrypt from 'bcrypt'

import { UserRoleEnum } from '@/common/enums/user.enum'

import { User } from './entities/user.entity'
import { UsersRepository } from './users.repository'

@Injectable()
export class AdminSeederService implements OnApplicationBootstrap {
	private readonly logger = new Logger(AdminSeederService.name)

	constructor(
		private readonly usersRepo: UsersRepository,
		private readonly config: ConfigService
	) {}

	async onApplicationBootstrap() {
		const email = this.config.get<string>('ADMIN_EMAIL')
		const password = this.config.get<string>('ADMIN_PASSWORD')

		if (!email || !password) {
			this.logger.warn('Lost ADMIN_EMAIL or ADMIN_PASSWORD in .env, skipping admin seeding.')
			return
		}

		const existing = await this.usersRepo.getByEmail(email)
		if (existing) return

		const admin = new User()
		admin.fullName = this.config.get<string>('ADMIN_FULL_NAME') ?? 'Administrator'
		admin.email = email
		admin.phone = this.config.get<string>('ADMIN_PHONE') || undefined
		admin.password = await bcrypt.hash(password, 10)
		admin.role = UserRoleEnum.ADMIN
		admin.isActive = true

		await this.usersRepo.addUser(admin)
		this.logger.log(`Created admin: ${email}`)
	}
}
