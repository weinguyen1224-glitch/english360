import { Entity, Column } from 'typeorm';
import { BaseEntity } from '@config/entity/base-entity';

@Entity('assessment')
export class AssessmentEntity extends BaseEntity {
}
