import { Module } from '@nestjs/common'
import { TypeOrmModule } from '@nestjs/typeorm'

import { AdminSeederService } from './admin-seeder.service'
import { User } from './entities/user.entity'
import { UsersController } from './users.controller'
import { UsersRepository } from './users.repository'
import { UsersService } from './users.service'

@Module({
	imports: [TypeOrmModule.forFeature([User])],
	controllers: [UsersController],
	providers: [UsersService, UsersRepository, AdminSeederService],
	exports: [UsersService, UsersRepository]
})
export class UsersModule {}
