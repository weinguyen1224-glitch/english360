import { PartialType } from '@nestjs/swagger';
import { CreateDailyDto } from '@modules/daily/dto/create-daily.dto';

export class UpdateDailyDto extends PartialType(CreateDailyDto) {}
