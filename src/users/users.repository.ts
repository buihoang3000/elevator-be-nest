import { Injectable } from '@nestjs/common'
import { InjectRepository } from '@nestjs/typeorm'
import { FindOptionsWhere, In, Like, Repository } from 'typeorm'

import { UserRoleEnum } from '@/common/enums/user.enum'

import { User } from './entities/user.entity'

@Injectable()
export class UsersRepository {
	constructor(@InjectRepository(User) private readonly repo: Repository<User>) {}

	private activeWhere(search?: string, role?: UserRoleEnum) {
		const base: FindOptionsWhere<User> = { isActive: true }
		if (role) base.role = role

		return search
			? [
					{ ...base, fullName: Like(`%${search}%`) },
					{ ...base, email: Like(`%${search}%`) }
				]
			: base
	}

	listActive(skip: number, limit: number, search?: string, role?: UserRoleEnum) {
		return this.repo.find({ where: this.activeWhere(search, role), order: { createdAt: 'ASC' }, skip, take: limit })
	}

	countActive(search?: string, role?: UserRoleEnum): Promise<number> {
		return this.repo.count({ where: this.activeWhere(search, role) })
	}

	async getStatistics() {
		const r = await this.repo
			.createQueryBuilder('u')
			.select('COUNT(*)', 'total')
			.addSelect('SUM(CASE WHEN u.role = :admin THEN 1 ELSE 0 END)', 'admins')
			.addSelect('SUM(CASE WHEN u.role = :operator THEN 1 ELSE 0 END)', 'operators')
			.addSelect('SUM(CASE WHEN u.role = :user THEN 1 ELSE 0 END)', 'users')
			.where('u.is_active = :active', { active: true })
			.setParameters({
				admin: UserRoleEnum.ADMIN,
				operator: UserRoleEnum.OPERATOR,
				user: UserRoleEnum.USER
			})
			.getRawOne<Record<string, string>>()

		const n = (v: string | undefined) => Number(v ?? 0)
		return {
			total: n(r?.total),
			admins: n(r?.admins),
			operators: n(r?.operators),
			users: n(r?.users)
		}
	}

	getById(id: string) {
		return this.repo.findOne({ where: { id } })
	}

	getOperatorsByIds(ids: string[]) {
		return this.repo.find({ where: { id: In(ids), role: UserRoleEnum.OPERATOR } })
	}

	getActiveAdminIds() {
		return this.repo.find({ where: { isActive: true, role: UserRoleEnum.ADMIN } })
	}

	getByLogin(identifier?: string) {
		return this.repo.findOne({ where: [{ email: identifier }, { phone: identifier }] })
	}

	getByProviderSub(provider_sub: string) {
		return this.repo.findOne({ where: { providerSub: provider_sub } })
	}

	getByEmail(email: string) {
		return this.repo.findOne({ where: { email } })
	}

	addUser(user: User) {
		return this.repo.save(user)
	}

	updateUser(user: User) {
		return this.repo.save(user)
	}
}
