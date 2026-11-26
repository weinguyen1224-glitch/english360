import { OmitType } from '@nestjs/swagger';
import { PracticeEntity } from '@modules/practice/entities/practice.entity';

export class CreatePracticeDto extends OmitType(
  PracticeEntity,
  ['id', 'createdAt', 'updatedAt', 'deletedAt','stt','ma'] as const
) {}
