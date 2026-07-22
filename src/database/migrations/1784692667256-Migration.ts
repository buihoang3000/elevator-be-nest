import { MigrationInterface, QueryRunner } from "typeorm";

export class Migration1784692667256 implements MigrationInterface {
    name = 'Migration1784692667256'

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`CREATE TABLE \`alarm_outbox\` (\`id\` varchar(36) NOT NULL, \`created_at\` datetime(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6), \`updated_at\` datetime(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6) ON UPDATE CURRENT_TIMESTAMP(6), \`alarmId\` varchar(255) NOT NULL, \`eventType\` enum ('ALARM_CREATED', 'ALARM_ACK', 'ALARM_RESOLVED', 'ALARM_BROADCAST') NOT NULL, \`targetUrl\` varchar(255) NOT NULL, \`idempotencyKey\` varchar(128) NOT NULL, \`payload\` text NOT NULL, \`status\` enum ('1', '2', '3') NOT NULL, \`attemptCount\` int NOT NULL DEFAULT '0', \`nextAttemptAt\` int NOT NULL, \`lastError\` varchar(255) NULL, PRIMARY KEY (\`id\`)) ENGINE=InnoDB`);
        await queryRunner.query(`CREATE TABLE \`alarms\` (\`id\` varchar(36) NOT NULL, \`created_at\` datetime(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6), \`updated_at\` datetime(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6) ON UPDATE CURRENT_TIMESTAMP(6), \`incidentId\` varchar(255) NOT NULL, \`elevatorCode\` varchar(64) NULL, \`title\` varchar(255) NOT NULL, \`serverity\` enum ('1') NOT NULL, \`status\` enum ('1', '2', '3') NOT NULL, \`originNodeId\` varchar(64) NOT NULL, \`handledBy\` varchar(64) NULL, \`statusChangedAt\` int NOT NULL, PRIMARY KEY (\`id\`)) ENGINE=InnoDB`);
        await queryRunner.query(`CREATE TABLE \`idempotency_keys\` (\`id\` varchar(36) NOT NULL, \`created_at\` datetime(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6), \`updated_at\` datetime(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6) ON UPDATE CURRENT_TIMESTAMP(6), \`idempotency_key\` varchar(64) NOT NULL, \`method\` varchar(10) NOT NULL, \`path\` varchar(255) NOT NULL, \`request_hash\` varchar(64) NOT NULL, \`status\` enum ('PROCESSING', 'COMPLETED') NOT NULL, \`response_code\` int NULL, \`response_body\` text NULL, UNIQUE INDEX \`uq_idempotency_key_scope\` (\`method\`, \`path\`), PRIMARY KEY (\`id\`)) ENGINE=InnoDB`);
        await queryRunner.query(`CREATE TABLE \`search_index\` (\`token\` varchar(64) NOT NULL, \`entity_type\` varchar(20) NOT NULL, \`entity_id\` varchar(255) NOT NULL, \`term_freq\` int NOT NULL DEFAULT '1', PRIMARY KEY (\`token\`, \`entity_type\`, \`entity_id\`)) ENGINE=InnoDB`);
        await queryRunner.query(`CREATE TABLE \`users\` (\`id\` varchar(36) NOT NULL, \`created_at\` datetime(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6), \`updated_at\` datetime(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6) ON UPDATE CURRENT_TIMESTAMP(6), \`bit_index\` int NOT NULL AUTO_INCREMENT, \`full_name\` varchar(255) NOT NULL, \`phone\` varchar(20) NULL, \`email\` varchar(255) NULL, \`password\` varchar(255) NULL, \`auth_provider\` varchar(50) NOT NULL DEFAULT 'local', \`provider_sub\` varchar(255) NULL, \`mfa_secret\` varchar(64) NULL, \`is_mfa_enabled\` tinyint NOT NULL DEFAULT 0, \`mfa_failed_attempts\` int NOT NULL DEFAULT '0', \`role\` enum ('999', '99', '1') NOT NULL DEFAULT '1', \`is_active\` tinyint NOT NULL DEFAULT 1, \`can_view_contract_history\` tinyint NOT NULL DEFAULT 0, INDEX \`IDX_e43298677f57433e7a8db01f0e\` (\`provider_sub\`), UNIQUE INDEX \`IDX_af79dd74f4842a719c0eea2b33\` (\`bit_index\`), UNIQUE INDEX \`IDX_a000cca60bcf04454e72769949\` (\`phone\`), UNIQUE INDEX \`IDX_97672ac88f789774dd47f7c8be\` (\`email\`), PRIMARY KEY (\`id\`)) ENGINE=InnoDB`);
        await queryRunner.query(`CREATE TABLE \`elevators_operators\` (\`id\` varchar(36) NOT NULL, \`created_at\` datetime(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6), \`updated_at\` datetime(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6) ON UPDATE CURRENT_TIMESTAMP(6), \`assigned_at\` bigint NOT NULL, \`elevator_id\` varchar(36) NULL, \`operator_id\` varchar(36) NULL, UNIQUE INDEX \`uq_elevator_operator\` (\`elevator_id\`, \`operator_id\`), PRIMARY KEY (\`id\`)) ENGINE=InnoDB`);
        await queryRunner.query(`CREATE TABLE \`elevators\` (\`id\` varchar(36) NOT NULL, \`created_at\` datetime(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6), \`updated_at\` datetime(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6) ON UPDATE CURRENT_TIMESTAMP(6), \`code\` varchar(100) NOT NULL, \`name\` varchar(255) NULL, \`address\` varchar(255) NOT NULL, \`min_floor\` int NOT NULL, \`max_floor\` int NOT NULL, \`status\` enum ('1', '2', '3') NOT NULL, UNIQUE INDEX \`IDX_01a6450c6a9af199c7e314eb2e\` (\`code\`), PRIMARY KEY (\`id\`)) ENGINE=InnoDB`);
        await queryRunner.query(`CREATE TABLE \`contracts\` (\`id\` varchar(36) NOT NULL, \`created_at\` datetime(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6), \`updated_at\` datetime(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6) ON UPDATE CURRENT_TIMESTAMP(6), \`code\` varchar(100) NOT NULL, \`signed_at\` datetime NOT NULL, \`expired_at\` datetime NOT NULL, \`contract_value\` float NOT NULL, \`description\` text NULL, \`priority\` int NOT NULL DEFAULT '1', \`is_active\` tinyint NOT NULL DEFAULT 1, \`customer_id\` varchar(36) NULL, UNIQUE INDEX \`IDX_2a55e1c83511e04d3b9ddfefb5\` (\`code\`), PRIMARY KEY (\`id\`)) ENGINE=InnoDB`);
        await queryRunner.query(`CREATE TABLE \`contracts_elevators\` (\`id\` varchar(36) NOT NULL, \`created_at\` datetime(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6), \`updated_at\` datetime(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6) ON UPDATE CURRENT_TIMESTAMP(6), \`contract_id\` varchar(36) NULL, \`elevator_id\` varchar(36) NULL, UNIQUE INDEX \`uq_contract_elevator\` (\`contract_id\`, \`elevator_id\`), PRIMARY KEY (\`id\`)) ENGINE=InnoDB`);
        await queryRunner.query(`CREATE TABLE \`files\` (\`id\` varchar(36) NOT NULL, \`created_at\` datetime(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6), \`updated_at\` datetime(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6) ON UPDATE CURRENT_TIMESTAMP(6), \`entity_type\` varchar(50) NOT NULL, \`entity_id\` varchar(32) NOT NULL, \`file_path\` varchar(255) NOT NULL, \`file_name\` varchar(255) NOT NULL, \`file_type\` varchar(100) NOT NULL, \`file_size\` bigint NOT NULL, \`upload_user_id\` varchar(36) NULL, INDEX \`IDX_3aef10d1d274b2b48d8f06a936\` (\`entity_type\`), INDEX \`IDX_8d1655a1893f7d4e2585d9c43f\` (\`entity_id\`), INDEX \`idx_files_entity\` (\`entity_type\`, \`entity_id\`), PRIMARY KEY (\`id\`)) ENGINE=InnoDB`);
        await queryRunner.query(`CREATE TABLE \`incidents\` (\`id\` varchar(36) NOT NULL, \`created_at\` datetime(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6), \`updated_at\` datetime(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6) ON UPDATE CURRENT_TIMESTAMP(6), \`title\` varchar(255) NOT NULL, \`elevator_id\` varchar(255) NOT NULL, \`description\` varchar(255) NULL, \`reporter_user_id\` varchar(255) NULL, \`priority\` enum ('1', '2', '3') NOT NULL DEFAULT '3', \`status\` enum ('1', '2', '3', '4', '5') NOT NULL DEFAULT '1', \`updated_by\` varchar(255) NULL, PRIMARY KEY (\`id\`)) ENGINE=InnoDB`);
        await queryRunner.query(`CREATE TABLE \`maintenances\` (\`id\` varchar(36) NOT NULL, \`created_at\` datetime(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6), \`updated_at\` datetime(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6) ON UPDATE CURRENT_TIMESTAMP(6), \`scheduled_start_at\` datetime NOT NULL, \`status\` enum ('1', '2', '3', '4', '5', '6', '7') NOT NULL, \`complete_at\` datetime NULL, \`notes\` text NULL, \`elevator_id\` varchar(36) NULL, \`updated_by\` varchar(36) NULL, PRIMARY KEY (\`id\`)) ENGINE=InnoDB`);
        await queryRunner.query(`CREATE TABLE \`notifications\` (\`id\` varchar(36) NOT NULL, \`created_at\` datetime(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6), \`updated_at\` datetime(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6) ON UPDATE CURRENT_TIMESTAMP(6), \`entity_type\` varchar(50) NOT NULL, \`entity_id\` varchar(255) NOT NULL, \`notification_type\` varchar(50) NOT NULL, \`title\` varchar(255) NOT NULL, \`message\` varchar(500) NOT NULL, \`is_read\` tinyint NOT NULL DEFAULT 0, \`read_at\` datetime NULL, \`user_id\` varchar(36) NULL, INDEX \`idx_notifications_user_read_created_id\` (\`user_id\`, \`is_read\`, \`created_at\`, \`id\`), INDEX \`idx_notifications_user_created\` (\`user_id\`, \`created_at\`), INDEX \`idx_notifications_user_read\` (\`user_id\`, \`is_read\`), PRIMARY KEY (\`id\`)) ENGINE=InnoDB`);
        await queryRunner.query(`CREATE TABLE \`upload_parts\` (\`id\` varchar(36) NOT NULL, \`created_at\` datetime(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6), \`updated_at\` datetime(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6) ON UPDATE CURRENT_TIMESTAMP(6), \`session_id\` varchar(255) NOT NULL, \`part_number\` bigint NOT NULL, \`etag\` varchar(255) NOT NULL, \`part_size\` bigint NOT NULL, \`chunk_hash\` varchar(64) NOT NULL, INDEX \`IDX_01c843bc3365e0f9f62f582289\` (\`session_id\`), INDEX \`idx_upload_parts_session\` (\`session_id\`), UNIQUE INDEX \`uq_upload_part_session_number\` (\`session_id\`, \`part_number\`), PRIMARY KEY (\`id\`)) ENGINE=InnoDB`);
        await queryRunner.query(`CREATE TABLE \`upload_sessions\` (\`id\` varchar(36) NOT NULL, \`created_at\` datetime(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6), \`updated_at\` datetime(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6) ON UPDATE CURRENT_TIMESTAMP(6), \`entity_type\` varchar(50) NOT NULL, \`entity_id\` varchar(255) NOT NULL, \`file_name\` varchar(255) NOT NULL, \`file_type\` varchar(100) NULL, \`total_size\` bigint NOT NULL, \`total_parts\` bigint NOT NULL, \`file_hash\` varchar(64) NOT NULL, \`object_key\` varchar(255) NOT NULL, \`s3_upload_id\` varchar(255) NULL, \`status\` varchar(20) NOT NULL, \`error_code\` varchar(50) NULL, \`result_file_id\` varchar(255) NULL, \`uploaded_user_id\` varchar(255) NULL, INDEX \`IDX_b37eb22319f26ab16af641cdeb\` (\`entity_type\`), INDEX \`IDX_8cbacb75a5d12d5d194696cb8f\` (\`entity_id\`), INDEX \`IDX_4272e645bd0a74bee11cfb012c\` (\`status\`), INDEX \`idx_upload_sessions_entity\` (\`entity_type\`, \`entity_id\`), PRIMARY KEY (\`id\`)) ENGINE=InnoDB`);
        await queryRunner.query(`ALTER TABLE \`elevators_operators\` ADD CONSTRAINT \`FK_51e4bd5bd068469646c43fd76bd\` FOREIGN KEY (\`elevator_id\`) REFERENCES \`elevators\`(\`id\`) ON DELETE CASCADE ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE \`elevators_operators\` ADD CONSTRAINT \`FK_69264450d82970b111257fe63a1\` FOREIGN KEY (\`operator_id\`) REFERENCES \`users\`(\`id\`) ON DELETE CASCADE ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE \`contracts\` ADD CONSTRAINT \`FK_2e66f7950711366031e3200413d\` FOREIGN KEY (\`customer_id\`) REFERENCES \`users\`(\`id\`) ON DELETE RESTRICT ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE \`contracts_elevators\` ADD CONSTRAINT \`FK_9aa99925f6aa294a8c0c45468e1\` FOREIGN KEY (\`contract_id\`) REFERENCES \`contracts\`(\`id\`) ON DELETE CASCADE ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE \`contracts_elevators\` ADD CONSTRAINT \`FK_d7befd6b46aef6c26a0860ff9bb\` FOREIGN KEY (\`elevator_id\`) REFERENCES \`elevators\`(\`id\`) ON DELETE CASCADE ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE \`files\` ADD CONSTRAINT \`FK_c8dec1144a5fbb1301839d1373c\` FOREIGN KEY (\`upload_user_id\`) REFERENCES \`users\`(\`id\`) ON DELETE CASCADE ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE \`incidents\` ADD CONSTRAINT \`FK_afc1ef2b349803bc01f18066570\` FOREIGN KEY (\`elevator_id\`) REFERENCES \`elevators\`(\`id\`) ON DELETE CASCADE ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE \`incidents\` ADD CONSTRAINT \`FK_d861d05238870037db269d4e5e2\` FOREIGN KEY (\`reporter_user_id\`) REFERENCES \`users\`(\`id\`) ON DELETE SET NULL ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE \`incidents\` ADD CONSTRAINT \`FK_d0cf86ec746b141be4e947e7811\` FOREIGN KEY (\`updated_by\`) REFERENCES \`users\`(\`id\`) ON DELETE SET NULL ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE \`maintenances\` ADD CONSTRAINT \`FK_26c8996151ff201c5f307f1e0b4\` FOREIGN KEY (\`elevator_id\`) REFERENCES \`elevators\`(\`id\`) ON DELETE CASCADE ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE \`maintenances\` ADD CONSTRAINT \`FK_1849658feabee70b61139182377\` FOREIGN KEY (\`updated_by\`) REFERENCES \`users\`(\`id\`) ON DELETE SET NULL ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE \`notifications\` ADD CONSTRAINT \`FK_9a8a82462cab47c73d25f49261f\` FOREIGN KEY (\`user_id\`) REFERENCES \`users\`(\`id\`) ON DELETE CASCADE ON UPDATE NO ACTION`);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE \`notifications\` DROP FOREIGN KEY \`FK_9a8a82462cab47c73d25f49261f\``);
        await queryRunner.query(`ALTER TABLE \`maintenances\` DROP FOREIGN KEY \`FK_1849658feabee70b61139182377\``);
        await queryRunner.query(`ALTER TABLE \`maintenances\` DROP FOREIGN KEY \`FK_26c8996151ff201c5f307f1e0b4\``);
        await queryRunner.query(`ALTER TABLE \`incidents\` DROP FOREIGN KEY \`FK_d0cf86ec746b141be4e947e7811\``);
        await queryRunner.query(`ALTER TABLE \`incidents\` DROP FOREIGN KEY \`FK_d861d05238870037db269d4e5e2\``);
        await queryRunner.query(`ALTER TABLE \`incidents\` DROP FOREIGN KEY \`FK_afc1ef2b349803bc01f18066570\``);
        await queryRunner.query(`ALTER TABLE \`files\` DROP FOREIGN KEY \`FK_c8dec1144a5fbb1301839d1373c\``);
        await queryRunner.query(`ALTER TABLE \`contracts_elevators\` DROP FOREIGN KEY \`FK_d7befd6b46aef6c26a0860ff9bb\``);
        await queryRunner.query(`ALTER TABLE \`contracts_elevators\` DROP FOREIGN KEY \`FK_9aa99925f6aa294a8c0c45468e1\``);
        await queryRunner.query(`ALTER TABLE \`contracts\` DROP FOREIGN KEY \`FK_2e66f7950711366031e3200413d\``);
        await queryRunner.query(`ALTER TABLE \`elevators_operators\` DROP FOREIGN KEY \`FK_69264450d82970b111257fe63a1\``);
        await queryRunner.query(`ALTER TABLE \`elevators_operators\` DROP FOREIGN KEY \`FK_51e4bd5bd068469646c43fd76bd\``);
        await queryRunner.query(`DROP INDEX \`idx_upload_sessions_entity\` ON \`upload_sessions\``);
        await queryRunner.query(`DROP INDEX \`IDX_4272e645bd0a74bee11cfb012c\` ON \`upload_sessions\``);
        await queryRunner.query(`DROP INDEX \`IDX_8cbacb75a5d12d5d194696cb8f\` ON \`upload_sessions\``);
        await queryRunner.query(`DROP INDEX \`IDX_b37eb22319f26ab16af641cdeb\` ON \`upload_sessions\``);
        await queryRunner.query(`DROP TABLE \`upload_sessions\``);
        await queryRunner.query(`DROP INDEX \`uq_upload_part_session_number\` ON \`upload_parts\``);
        await queryRunner.query(`DROP INDEX \`idx_upload_parts_session\` ON \`upload_parts\``);
        await queryRunner.query(`DROP INDEX \`IDX_01c843bc3365e0f9f62f582289\` ON \`upload_parts\``);
        await queryRunner.query(`DROP TABLE \`upload_parts\``);
        await queryRunner.query(`DROP INDEX \`idx_notifications_user_read\` ON \`notifications\``);
        await queryRunner.query(`DROP INDEX \`idx_notifications_user_created\` ON \`notifications\``);
        await queryRunner.query(`DROP INDEX \`idx_notifications_user_read_created_id\` ON \`notifications\``);
        await queryRunner.query(`DROP TABLE \`notifications\``);
        await queryRunner.query(`DROP TABLE \`maintenances\``);
        await queryRunner.query(`DROP TABLE \`incidents\``);
        await queryRunner.query(`DROP INDEX \`idx_files_entity\` ON \`files\``);
        await queryRunner.query(`DROP INDEX \`IDX_8d1655a1893f7d4e2585d9c43f\` ON \`files\``);
        await queryRunner.query(`DROP INDEX \`IDX_3aef10d1d274b2b48d8f06a936\` ON \`files\``);
        await queryRunner.query(`DROP TABLE \`files\``);
        await queryRunner.query(`DROP INDEX \`uq_contract_elevator\` ON \`contracts_elevators\``);
        await queryRunner.query(`DROP TABLE \`contracts_elevators\``);
        await queryRunner.query(`DROP INDEX \`IDX_2a55e1c83511e04d3b9ddfefb5\` ON \`contracts\``);
        await queryRunner.query(`DROP TABLE \`contracts\``);
        await queryRunner.query(`DROP INDEX \`IDX_01a6450c6a9af199c7e314eb2e\` ON \`elevators\``);
        await queryRunner.query(`DROP TABLE \`elevators\``);
        await queryRunner.query(`DROP INDEX \`uq_elevator_operator\` ON \`elevators_operators\``);
        await queryRunner.query(`DROP TABLE \`elevators_operators\``);
        await queryRunner.query(`DROP INDEX \`IDX_97672ac88f789774dd47f7c8be\` ON \`users\``);
        await queryRunner.query(`DROP INDEX \`IDX_a000cca60bcf04454e72769949\` ON \`users\``);
        await queryRunner.query(`DROP INDEX \`IDX_af79dd74f4842a719c0eea2b33\` ON \`users\``);
        await queryRunner.query(`DROP INDEX \`IDX_e43298677f57433e7a8db01f0e\` ON \`users\``);
        await queryRunner.query(`DROP TABLE \`users\``);
        await queryRunner.query(`DROP TABLE \`search_index\``);
        await queryRunner.query(`DROP INDEX \`uq_idempotency_key_scope\` ON \`idempotency_keys\``);
        await queryRunner.query(`DROP TABLE \`idempotency_keys\``);
        await queryRunner.query(`DROP TABLE \`alarms\``);
        await queryRunner.query(`DROP TABLE \`alarm_outbox\``);
    }

}
