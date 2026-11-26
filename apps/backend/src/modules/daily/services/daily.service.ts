import { Injectable } from '@nestjs/common';
import { BaseService } from '@config/service/base-service';
import { DailyEntity } from '@modules/daily/entities/daily.entity';
import { DailyRepository } from '@modules/daily/repositories/daily.repository';
import { CreateDailyDto } from '@modules/daily/dto/create-daily.dto';
import { UpdateDailyDto } from '@modules/daily/dto/update-daily.dto';

@Injectable()
export class DailyService extends BaseService<
  DailyEntity,
  CreateDailyDto,
  UpdateDailyDto
> {
  constructor(
    private readonly dailyRepository: DailyRepository
  ) {
    super(dailyRepository);
  }
}
