import { OmitType } from '@nestjs/swagger';
import { StatsEntity } from '@modules/stats/entities/stats.entity';

export class CreateStatsDto extends OmitType(
  StatsEntity,
  ['id', 'createdAt', 'updatedAt', 'deletedAt','stt','ma'] as const
) {}
