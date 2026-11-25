import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { DailyEntity } from '@modules/daily/entities/daily.entity';
import { DailyRepository } from '@modules/daily/repositories/daily.repository';
import { DailyService } from '@modules/daily/services/daily.service';
import { DailyController } from '@modules/daily/controllers/daily.controller';

@Module({
  imports: [TypeOrmModule.forFeature([DailyEntity])],
  controllers: [DailyController],
  providers: [DailyService, DailyRepository],
  exports: [DailyService, DailyRepository],
})
export class DailyModule {}
