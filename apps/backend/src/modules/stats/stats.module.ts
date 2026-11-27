import { StatsController } from "@modules/stats/controllers/stats.controller";
import { StatsRepository } from "@modules/stats/repositories/stats.repository";
import { StatsService } from "@modules/stats/services/stats.service";
import { AssessmentModule } from "@modules/assessment/assessment.module";
import { Module } from "@nestjs/common";

@Module({
  imports: [AssessmentModule],
  controllers: [StatsController],
  providers: [StatsService, StatsRepository],
  exports: [StatsService, StatsRepository],
})
export class StatsModule {}
