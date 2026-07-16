import { UuidBaseEntity } from "@/common/entities/base.entity";
import { Entity, Index, Unique } from "typeorm";


@Entity('upload_parts')
@Unique('uq_upload_part_session_number', ['sesstion_id', "partNumber"])
@Index('idx_upload_parts_session', ["session_id"])
export class UploadPart extends UuidBaseEntity {
	@Column({ name: 'session_id', type: 'int', default: 1 })
}