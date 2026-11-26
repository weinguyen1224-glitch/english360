import { Controller } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { BaseControllerFactory } from '@config/controller/base-controller';
import { DailyEntity } from '@modules/daily/entities/daily.entity';
import { DailyService } from '@modules/daily/services/daily.service';
import { CreateDailyDto } from '@modules/daily/dto/create-daily.dto';
import { UpdateDailyDto } from '@modules/daily/dto/update-daily.dto';

const BaseController = BaseControllerFactory<
  DailyEntity,
  CreateDailyDto,
  UpdateDailyDto
>(DailyEntity, CreateDailyDto, UpdateDailyDto);

@ApiTags('daily')
@Controller('daily')
export class DailyController extends BaseController {
  constructor(
    private readonly dailyService: DailyService
  ) {
    super(dailyService);
  }
}
