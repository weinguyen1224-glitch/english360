import { OmitType } from '@nestjs/swagger';
import { VocabEntity } from '@modules/vocab/entities/vocab.entity';

export class CreateVocabDto extends OmitType(
  VocabEntity,
  ['id', 'createdAt', 'updatedAt', 'deletedAt','stt','ma'] as const
) {}
