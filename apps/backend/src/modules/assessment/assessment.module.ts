import { AttemptController } from "@modules/assessment/controllers/attempt.controller";
import { TestController } from "@modules/assessment/controllers/test.controller";
import { AttemptAnswerEntity } from "@modules/assessment/entities/attempt-answer.entity";
import { AttemptEntity } from "@modules/assessment/entities/attempt.entity";
import { QuestionEntity } from "@modules/assessment/entities/question.entity";
import { SectionEntity } from "@modules/assessment/entities/section.entity";
import { TestEntity } from "@modules/assessment/entities/test.entity";
import { AttemptRepository } from "@modules/assessment/repositories/attempt.repository";
import { TestRepository } from "@modules/assessment/repositories/test.repository";
import { AttemptService } from "@modules/assessment/services/attempt.service";
import { TestService } from "@modules/assessment/services/test.service";
import { AiModule } from "@modules/ai/ai.module";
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
    ]),
    AiModule,
  ],
  controllers: [TestController, AttemptController],
  providers: [TestService, TestRepository, AttemptService, AttemptRepository],
  exports: [TestService, TestRepository, AttemptService],
})
export class AssessmentModule {}
