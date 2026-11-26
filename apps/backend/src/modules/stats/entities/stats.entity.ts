import { Entity, Column } from 'typeorm';
import { BaseEntity } from '@config/entity/base-entity';

@Entity('stats')
export class StatsEntity extends BaseEntity {
}
