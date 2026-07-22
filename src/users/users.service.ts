import { Injectable, NotFoundException } from '@nestjs/common'
import * as bcrypt from 'bcrypt'

import { UserRoleEnum } from '@/common/enums/user.enum'

import { UserCreateDto, UserUpdateDto } from './dto/user-request.dto'
import { UserResponseDto } from './dto/user-response.dto'
import { User } from './entities/user.entity'
import { UsersRepository } from './users.repository'

@Injectable()
export class UsersService {
	constructor(private readonly usersRepo: UsersRepository) {}

	async getAllUsers(page = 1, pageSize = 10, search?: string, role?: UserRoleEnum) {
		const skip = (page - 1) * pageSize
		const [total, items] = await Promise.all([
			this.usersRepo.countActive(search, role),
			this.usersRepo.listActive(skip, pageSize, search, role)
		])
		return { total, items }
	}

	async getUserStatistics() {
		return await this.usersRepo.getStatistics()
	}

	async getUserById(id: string) {
		const user = await this.usersRepo.getById(id)

		if (!user) throw new NotFoundException('USER_NOT_FOUND')
		return user
	}

	async getCurrentUser(identifier: string): Promise<UserResponseDto> {
		const user = await this.usersRepo.getByLogin(identifier)

		if (!user) throw new NotFoundException('USER_NOT_FOUND')
		return user
	}

	async createUser(dto: UserCreateDto) {
		if (dto.email) {
			const existingUser = await this.usersRepo.getByEmail(dto.email)
			if (existingUser) throw new NotFoundException('EMAIL_ALREADY_EXISTS')
		}

		const hashedPassword = await bcrypt.hash(dto.password, 10)

		const newUser = new User()
		newUser.fullName = dto.fullName
		newUser.email = dto.email
		newUser.phone = dto.phone
		newUser.role = dto.role
		newUser.password = hashedPassword
		newUser.canViewContractHistory = dto.canViewContractHistory ?? false

		return this.usersRepo.addUser(newUser)
	}

	async updateUser(id: string, dto: UserUpdateDto) {
		const user = await this.usersRepo.getById(id)

		if (!user) throw new NotFoundException('USER_NOT_FOUND')

		if (dto.fullName !== undefined) user.fullName = dto.fullName
		if (dto.password !== undefined) user.password = await bcrypt.hash(dto.password, 10)
		if (dto.canViewContractHistory !== undefined) user.canViewContractHistory = dto.canViewContractHistory

		return this.usersRepo.updateUser(user)
	}

	async deleteUser(id: string) {
		const user = await this.usersRepo.getById(id)

		if (!user) throw new NotFoundException('USER_NOT_FOUND')

		user.isActive = false
		return this.usersRepo.updateUser(user)
	}
}
