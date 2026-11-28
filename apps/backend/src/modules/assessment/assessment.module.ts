import { AiModule } from "@modules/ai/ai.module";
import { AttemptController } from "@modules/assessment/controllers/attempt.controller";
import { QuestionController } from "@modules/assessment/controllers/question.controller";
import { TestController } from "@modules/assessment/controllers/test.controller";
import { AttemptAnswerEntity } from "@modules/assessment/entities/attempt-answer.entity";
import { AttemptEntity } from "@modules/assessment/entities/attempt.entity";
import { QuestionExplanationEntity } from "@modules/assessment/entities/question-explanation.entity";
import { QuestionHintEntity } from "@modules/assessment/entities/question-hint.entity";
import { QuestionEntity } from "@modules/assessment/entities/question.entity";
import { SectionEntity } from "@modules/assessment/entities/section.entity";
import { TestEntity } from "@modules/assessment/entities/test.entity";
import { AttemptRepository } from "@modules/assessment/repositories/attempt.repository";
import { QuestionExplanationRepository } from "@modules/assessment/repositories/question-explanation.repository";
import { TestRepository } from "@modules/assessment/repositories/test.repository";
import { AttemptService } from "@modules/assessment/services/attempt.service";
import { QuestionExplainService } from "@modules/assessment/services/question-explain.service";
import { QuestionHintService } from "@modules/assessment/services/question-hint.service";
import { TestService } from "@modules/assessment/services/test.service";
import { Module } from "@nestjs/common";
import { TypeOrmModule } from "@nestjs/typeorm";

@Module({
  imports: [
    TypeOrmModule.forFeature([
      TestEntity,
      SectionEntity,
      QuestionEntity,
      AttemptEntity,
      AttemptAnswerEntity,
      QuestionExplanationEntity,
      QuestionHintEntity,
    ]),
    AiModule,
  ],
  controllers: [TestController, AttemptController, QuestionController],
  providers: [
    TestService,
    TestRepository,
    AttemptService,
    AttemptRepository,
    QuestionExplainService,
    QuestionExplanationRepository,
    QuestionHintService,
  ],
  exports: [
    TestService,
    TestRepository,
    AttemptService,
    QuestionExplainService,
  ],
})
export class AssessmentModule {}
