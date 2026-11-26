import { PartialType } from '@nestjs/swagger';
import { StatsEntity } from '@modules/stats/entities/stats.entity';

export class StatsConditionDto extends PartialType(StatsEntity) {}
