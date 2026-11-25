import { Entity, Column } from 'typeorm';
import { BaseEntity } from '@config/entity/base-entity';

@Entity('millionaire')
export class MillionaireEntity extends BaseEntity {
}
