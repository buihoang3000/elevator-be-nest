import { Expose, Type } from 'class-transformer'

export class NotificationResponseDto {
	@Expose() id: string
	@Expose() userId: string
	@Expose() entityId: string
	@Expose() entityType: string
	@Expose() notificationType: string
	@Expose() title: string
	@Expose() message?: string
	@Expose() isRead: boolean
	@Expose() createdAt: Date
}

export class NotificationCursorPageDto {
	@Expose() @Type(() => NotificationResponseDto) items: NotificationResponseDto[]
	nextCursor?: string
	hasMore: boolean = false
}
