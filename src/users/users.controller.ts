import { Controller, Get, UseGuards } from '@nestjs/common'

import { CurrentUser } from '@/auths/decorators/current-user.decorator'
import { TokenScopeGuard } from '@/auths/guards/token-scope.guard'
import type { TokenPayload } from '@/common/interfaces/token-payload.interface'

import { UsersService } from './users.service'

@Controller('users')
@UseGuards(TokenScopeGuard())
export class UsersController {
	constructor(private readonly usersService: UsersService) {}

	@Get()
	async getAllUsers() {
		return this.usersService.getAllUsers()
	}

	@Get('me')
	async getCurrentUser(@CurrentUser() user: TokenPayload) {
		return this.usersService.getCurrentUser(user.sub)
	}
}
