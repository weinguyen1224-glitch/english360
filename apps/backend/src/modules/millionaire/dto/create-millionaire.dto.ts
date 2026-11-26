import { OmitType } from '@nestjs/swagger';
import { MillionaireEntity } from '@modules/millionaire/entities/millionaire.entity';

export class CreateMillionaireDto extends OmitType(
  MillionaireEntity,
  ['id', 'createdAt', 'updatedAt', 'deletedAt','stt','ma'] as const
) {}
