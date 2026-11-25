import { Entity, Column } from 'typeorm';
import { BaseEntity } from '@config/entity/base-entity';

@Entity('daily')
export class DailyEntity extends BaseEntity {
}
