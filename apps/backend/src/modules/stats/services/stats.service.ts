import { Injectable } from '@nestjs/common';
import { BaseService } from '@config/service/base-service';
import { StatsEntity } from '@modules/stats/entities/stats.entity';
import { StatsRepository } from '@modules/stats/repositories/stats.repository';
import { CreateStatsDto } from '@modules/stats/dto/create-stats.dto';
import { UpdateStatsDto } from '@modules/stats/dto/update-stats.dto';

@Injectable()
export class StatsService extends BaseService<
  StatsEntity,
  CreateStatsDto,
  UpdateStatsDto
> {
  constructor(
    private readonly statsRepository: StatsRepository
  ) {
    super(statsRepository);
  }
}
