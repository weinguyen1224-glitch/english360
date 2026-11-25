import { Entity, Column } from 'typeorm';
import { BaseEntity } from '@config/entity/base-entity';

@Entity('practice')
export class PracticeEntity extends BaseEntity {
}
