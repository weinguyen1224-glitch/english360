import { OmitType } from '@nestjs/swagger';
import { DailyEntity } from '@modules/daily/entities/daily.entity';

export class CreateDailyDto extends OmitType(
  DailyEntity,
  ['id', 'createdAt', 'updatedAt', 'deletedAt','stt','ma'] as const
) {}
