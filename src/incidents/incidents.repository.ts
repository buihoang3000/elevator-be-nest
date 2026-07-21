import { Injectable } from '@nestjs/common'
import { InjectRepository } from '@nestjs/typeorm'
import { In, Repository } from 'typeorm'

import { IncidentStatusEnum } from '@/common/enums/incident.enum'

import { Incident } from './entities/incident.entity'

@Injectable()
export class IncidentsRepository {
	constructor(@InjectRepository(Incident) private readonly repo: Repository<Incident>) {}

	listRecent(skip: number, limit: number) {
		return this.repo.find({ order: { createdAt: 'DESC' }, skip, take: limit })
	}

	countAll(): Promise<number> {
		return this.repo.count()
	}

	getByIds(ids: string[]) {
		return this.repo.find({ where: { id: In(ids) } })
	}

	getById(id: string) {
		return this.repo.findOne({ where: { id } })
	}

	async getStatistics() {
		const qb = this.repo.createQueryBuilder('i').select('COUNT(*)', 'total')
		const map: Record<string, IncidentStatusEnum> = {
			new: IncidentStatusEnum.NEW,
			inProgress: IncidentStatusEnum.IN_PROGRESS,
			inReview: IncidentStatusEnum.IN_REVIEW,
			close: IncidentStatusEnum.CLOSE,
			reopen: IncidentStatusEnum.REOPEN
		}
		for (const [alias, st] of Object.entries(map)) {
			qb.addSelect(`SUM(CASE WHEN i.status = ${st} THEN 1 ELSE 0 END)`, alias)
		}
		return qb.getRawOne<Record<string, string>>() // MySQL trả string -> ép Number ở service
	}
}
