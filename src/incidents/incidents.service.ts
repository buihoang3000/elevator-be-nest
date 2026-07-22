// import { InjectQueue } from '@nestjs/bullmq'
// import { Injectable, NotFoundException } from '@nestjs/common'
// import { Queue } from 'bullmq'
// import { DataSource } from 'typeorm'

// import { Alarm } from '../alarms/entities/alarm.entity'
// import { IncidentPriorityEnum } from '../common/enums/incident.enum'
// import { ElevatorsRepository } from '../elevators/elevators.repository'
// import { Elevator } from '../elevators/entities/elevator.entity'
// import { SearchIndexService } from '../search/search-index.service'
// import { CreateIncidentDto } from './dto/incident-request.dto'
// import { UpdateIncidentDto } from './dto/update-incident.dto'
// import { Incident } from './entities/incident.entity'
// import { IncidentsRepository } from './incidents.repository'

// @Injectable()
// export class IncidentsService {
// 	constructor(
// 		private readonly dataSource: DataSource,
// 		private readonly repo: IncidentsRepository,
// 		private readonly elevatorsRepo: ElevatorsRepository,
// 		private readonly search: SearchIndexService,
// 		private readonly alarmService: AlarmService,
// 		@InjectQueue('incident') private readonly queue: Queue
// 	) {}

// 	async getAll(search: string | undefined, page = 1, pageSize = 10) {
// 		if (search) return this.searchIncidents(search, page, pageSize)
// 		const skip = (page - 1) * pageSize
// 		const [total, items] = await Promise.all([this.repo.countAll(), this.repo.listRecent(skip, pageSize)])
// 		return { total, items }
// 	}

// 	private async searchIncidents(q: string, page: number, pageSize: number) {
// 		const { entityIds, total } = await this.search.search(q, page, pageSize)
// 		if (!entityIds.length) return { total, items: [] }
// 		const rows = await this.repo.getByIds(entityIds)
// 		const byId = new Map(rows.map((r) => [r.id, r]))

// 		const ordered = entityIds.map((id) => byId.get(id)).filter(Boolean)
// 		return { total, items: ordered }
// 	}

// 	async getById(id: string): Promise<Incident> {
// 		const incident = await this.repo.getById(id)
// 		if (!incident) throw new NotFoundException('INCIDENT_NOT_FOUND')
// 		return incident
// 	}

// 	async getStatistics() {
// 		const r = await this.repo.getStatistics()
// 		const n = (v: string | undefined) => Number(v ?? 0)
// 		return {
// 			total: n(r?.total),
// 			new: n(r?.new),
// 			inProgress: n(r?.inProgress),
// 			inReview: n(r?.inReview),
// 			close: n(r?.close),
// 			reopen: n(r?.reopen)
// 		}
// 	}

// 	async create(dto: CreateIncidentDto): Promise<Incident> {
// 		const incident = await this.dataSource.transaction(async (manager) => {
// 			const elevator = await manager.findOne(Elevator, {
// 				where: { id: dto.elevatorId }
// 			})
// 			if (!elevator) throw new NotFoundException('ELEVATOR_NOT_FOUND')

// 			const entity = manager.create(Incident, {
// 				elevatorId: dto.elevatorId,
// 				title: dto.title,
// 				description: dto.description ?? null,
// 				priority: dto.priority,
// 				status: dto.status
// 			})
// 			await manager.save(entity)

// 			if (entity.priority === IncidentPriorityEnum.HIGH) {
// 				await this.alarmService.raiseForIncident(manager, entity)
// 			}
// 			return entity
// 		})

// 		await this.queue.add('process_side_effects', { incidentId: incident.id })
// 		return incident
// 	}

// 	async update(id: string, dto: UpdateIncidentDto, updatedBy: string): Promise<Incident> {
// 		const incident = await this.dataSource.transaction(async (manager) => {
// 			const entity = await manager.findOne(Incident, { where: { id } })
// 			if (!entity) throw new NotFoundException('INCIDENT_NOT_FOUND')

// 			Object.assign(entity, dto)
// 			entity.updatedBy = updatedBy

// 			if (entity.priority === IncidentPriorityEnum.HIGH) {
// 				const existed = await manager.findOne(Alarm, {
// 					where: { incidentId: entity.id }
// 				})
// 				if (!existed) await this.alarmService.raiseForIncident(manager, entity)
// 			}
// 			await manager.save(entity)
// 			return entity
// 		})

// 		await this.queue.add('process_side_effects', { incidentId: incident.id })
// 		return incident
// 	}

// 	async remove(id: string): Promise<void> {
// 		await this.dataSource.transaction(async (manager) => {
// 			const entity = await manager.findOne(Incident, { where: { id } })
// 			if (!entity) throw new NotFoundException('INCIDENT_NOT_FOUND')

// 			await this.search.remove(id, manager)
// 			await manager.remove(entity)
// 		})
// 	}
// }
