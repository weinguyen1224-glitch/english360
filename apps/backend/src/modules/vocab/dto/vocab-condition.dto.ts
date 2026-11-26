import { PartialType } from '@nestjs/swagger';
import { VocabEntity } from '@modules/vocab/entities/vocab.entity';

export class VocabConditionDto extends PartialType(VocabEntity) {}
