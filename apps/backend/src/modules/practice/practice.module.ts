import { AiModule } from "@modules/ai/ai.module";
import { AssessmentModule } from "@modules/assessment/assessment.module";
import { HintController } from "@modules/practice/controllers/hint.controller";
import { PracticeController } from "@modules/practice/controllers/practice.controller";
import { PracticeItemEntity } from "@modules/practice/entities/practice-item.entity";
import { PracticeQuestionEntity } from "@modules/practice/entities/practice-question.entity";
import { PracticeSessionEntity } from "@modules/practice/entities/practice-session.entity";
import { QuestionHintEntity } from "@modules/practice/entities/question-hint.entity";
import { PracticeQuestionRepository } from "@modules/practice/repositories/practice-question.repository";
import { PracticeSessionRepository } from "@modules/practice/repositories/practice-session.repository";
import { QuestionHintRepository } from "@modules/practice/repositories/question-hint.repository";
import { HintService } from "@modules/practice/services/hint.service";
import { PracticeExplainService } from "@modules/practice/services/practice-explain.service";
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
    AssessmentModule,
    StatsModule,
  ],
  controllers: [PracticeController, HintController],
  providers: [
    PracticeService,
    PracticeExplainService,
    QuizGeneratorService,
    PracticeQuestionRepository,
    PracticeSessionRepository,
    HintService,
    QuestionHintRepository,
  ],
  exports: [PracticeService],
})
export class PracticeModule {}
