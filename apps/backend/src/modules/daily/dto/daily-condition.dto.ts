import { PartialType } from '@nestjs/swagger';
import { DailyEntity } from '@modules/daily/entities/daily.entity';

export class DailyConditionDto extends PartialType(DailyEntity) {}
