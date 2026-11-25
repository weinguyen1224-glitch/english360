import { Entity, Column } from 'typeorm';
import { BaseEntity } from '@config/entity/base-entity';

@Entity('grammar')
export class GrammarEntity extends BaseEntity {
}
