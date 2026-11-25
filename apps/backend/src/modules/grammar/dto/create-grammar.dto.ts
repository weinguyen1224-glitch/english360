import { OmitType } from '@nestjs/swagger';
import { GrammarEntity } from '@modules/grammar/entities/grammar.entity';

export class CreateGrammarDto extends OmitType(
  GrammarEntity,
  ['id', 'createdAt', 'updatedAt', 'deletedAt','stt','ma'] as const
) {}
