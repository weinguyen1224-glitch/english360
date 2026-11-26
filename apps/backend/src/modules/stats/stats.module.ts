import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { StatsEntity } from '@modules/stats/entities/stats.entity';
import { StatsRepository } from '@modules/stats/repositories/stats.repository';
import { StatsService } from '@modules/stats/services/stats.service';
import { StatsController } from '@modules/stats/controllers/stats.controller';

@Module({
  imports: [TypeOrmModule.forFeature([StatsEntity])],
  controllers: [StatsController],
  providers: [StatsService, StatsRepository],
  exports: [StatsService, StatsRepository],
})
export class StatsModule {}
