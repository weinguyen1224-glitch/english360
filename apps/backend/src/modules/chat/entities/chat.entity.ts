import { Entity, Column } from 'typeorm';
import { BaseEntity } from '@config/entity/base-entity';

@Entity('chat')
export class ChatEntity extends BaseEntity {
}
