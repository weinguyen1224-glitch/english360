import { Controller } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { BaseControllerFactory } from '@config/controller/base-controller';
import { StatsEntity } from '@modules/stats/entities/stats.entity';
import { StatsService } from '@modules/stats/services/stats.service';
import { CreateStatsDto } from '@modules/stats/dto/create-stats.dto';
import { UpdateStatsDto } from '@modules/stats/dto/update-stats.dto';

const BaseController = BaseControllerFactory<
  StatsEntity,
  CreateStatsDto,
  UpdateStatsDto
>(StatsEntity, CreateStatsDto, UpdateStatsDto);

@ApiTags('stats')
@Controller('stats')
export class StatsController extends BaseController {
  constructor(
    private readonly statsService: StatsService
  ) {
    super(statsService);
  }
}
