import { Expose } from 'class-transformer'

export class FileResponseDto {
	@Expose() id: string
	@Expose() fileName: string
	@Expose() filePath: string
	@Expose() fileType: string
	@Expose() fileSize: number
	@Expose() fileUrl: string
	@Expose() uploadedUserId: string
	@Expose() createdAt: Date
	@Expose() updatedAt: Date
}
