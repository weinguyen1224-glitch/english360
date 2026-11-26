import { PartialType } from '@nestjs/swagger';
import { CreateStatsDto } from '@modules/stats/dto/create-stats.dto';

export class UpdateStatsDto extends PartialType(CreateStatsDto) {}
