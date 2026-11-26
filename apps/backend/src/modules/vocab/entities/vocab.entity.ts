import { Entity, Column } from 'typeorm';
import { BaseEntity } from '@config/entity/base-entity';

@Entity('vocab')
export class VocabEntity extends BaseEntity {
}
