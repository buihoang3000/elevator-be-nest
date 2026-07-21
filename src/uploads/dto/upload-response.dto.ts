import { Expose } from 'class-transformer'

import { UploadStatusEnum } from '@/common/enums/upload.enum'

export class UploadInitResponseDto {
	@Expose() uploadId: string
	@Expose() status: UploadStatusEnum
	@Expose() totalParts: number
	@Expose() partMinSize: number
	@Expose() partMaxSize: number
}

export class UploadPartResponseDto {
	@Expose() uploadId: string
	@Expose() partNumber: number
	@Expose() etag: string
	@Expose() receivedParts: number
	@Expose() totalParts: number
}

export class UploadStatusResponseDto {
	@Expose() uploadId: string
	@Expose() status: UploadStatusEnum
	@Expose() receivedParts: number
	@Expose() totalParts: number
	@Expose() fileId?: string
	@Expose() errorCode?: string
}
