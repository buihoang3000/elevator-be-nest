import { Controller, Get, UseGuards } from '@nestjs/common'

import { CurrentUser } from '@/auths/decorators/current-user.decorator'
import { Roles } from '@/auths/decorators/roles.decorator'
import { RolesGuard } from '@/auths/guards/roles.guard'
import { TokenScopeGuard } from '@/auths/guards/token-scope.guard'
import { ResponseMessage } from '@/common/decorators/response-meta.decorator'
import { UserRoleEnum } from '@/common/enums/user.enum'
import { Serialize } from '@/common/interceptors/serialize.interceptor'
import type { TokenPayload } from '@/common/interfaces/token-payload.interface'

import { UserListResponseDto, UserResponseDto } from './dto/user-response.dto'
import { UsersService } from './users.service'

@Controller('users')
@UseGuards(TokenScopeGuard(), RolesGuard)
export class UsersController {
	constructor(private readonly usersService: UsersService) {}

	@Get()
	@Roles(UserRoleEnum.ADMIN)
	@Serialize(UserListResponseDto)
	async getAllUsers() {
		return this.usersService.getAllUsers()
	}

	@Get('me')
	@ResponseMessage('Get current user information successfully.')
	@Serialize(UserResponseDto)
	async getCurrentUser(@CurrentUser() user: TokenPayload): Promise<UserResponseDto> {
		return this.usersService.getCurrentUser(user.sub)
	}
}
