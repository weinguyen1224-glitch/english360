import { AiModule } from "@modules/ai/ai.module";
import { QuestionHintEntity } from "@modules/assessment/entities/question-hint.entity";
import { QuestionHintService } from "@modules/assessment/services/question-hint.service";
import { PracticeController } from "@modules/practice/controllers/practice.controller";
import { PracticeItemEntity } from "@modules/practice/entities/practice-item.entity";
import { PracticeQuestionEntity } from "@modules/practice/entities/practice-question.entity";
import { PracticeSessionEntity } from "@modules/practice/entities/practice-session.entity";
import { PracticeQuestionRepository } from "@modules/practice/repositories/practice-question.repository";
import { PracticeSessionRepository } from "@modules/practice/repositories/practice-session.repository";
import { PracticeExplainService } from "@modules/practice/services/practice-explain.service";
import { PracticeHintService } from "@modules/practice/services/practice-hint.service";
import { PracticeService } from "@modules/practice/services/practice.service";
import { QuizGeneratorService } from "@modules/practice/services/quiz-generator.service";
import { StatsModule } from "@modules/stats/stats.module";
import { Module } from "@nestjs/common";
import { TypeOrmModule } from "@nestjs/typeorm";

@Module({
  imports: [
    TypeOrmModule.forFeature([
      PracticeQuestionEntity,
      PracticeSessionEntity,
      PracticeItemEntity,
      QuestionHintEntity,
    ]),
    AiModule,
    StatsModule,
  ],
  controllers: [PracticeController],
  providers: [
    PracticeService,
    PracticeExplainService,
    PracticeHintService,
    // Chỉ cần DataSource + LlmService; không import cả AssessmentModule.
    QuestionHintService,
    QuizGeneratorService,
    PracticeQuestionRepository,
    PracticeSessionRepository,
  ],
  exports: [PracticeService],
})
export class PracticeModule {}
