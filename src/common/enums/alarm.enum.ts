export enum AlarmSeverityEnum {
	HIGH = 1
}

export enum AlarmStatusEnum {
	CREATED = 1,
	ACKNOWLEDGED = 2,
	RESOLVED = 3
}

export enum OutboxEventTypeEnum {
	ALARM_CREATED = 'ALARM_CREATED',
	ALARM_ACK = 'ALARM_ACK',
	ALARM_RESOLVED = 'ALARM_RESOLVED',
	ALARM_BROADCAST = 'ALARM_BROADCAST'
}

export enum OutboxStatusEnum {
	PENDING = 1,
	SENT = 2,
	FAILED = 3
}
