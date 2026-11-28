import { DailyController } from "@modules/daily/controllers/daily.controller";
import { DailyEntity } from "@modules/daily/entities/daily.entity";
import { DailyRepository } from "@modules/daily/repositories/daily.repository";
import { DailyService } from "@modules/daily/services/daily.service";
import { VocabModule } from "@modules/vocab/vocab.module";
import { Module } from "@nestjs/common";
import { TypeOrmModule } from "@nestjs/typeorm";

@Module({
  imports: [TypeOrmModule.forFeature([DailyEntity]), VocabModule],
  controllers: [DailyController],
  providers: [DailyService, DailyRepository],
  exports: [DailyService],
})
export class DailyModule {}
