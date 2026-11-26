import { TestController } from "@modules/assessment/controllers/test.controller";
import { QuestionEntity } from "@modules/assessment/entities/question.entity";
import { SectionEntity } from "@modules/assessment/entities/section.entity";
import { TestEntity } from "@modules/assessment/entities/test.entity";
import { TestRepository } from "@modules/assessment/repositories/test.repository";
import { TestService } from "@modules/assessment/services/test.service";
import { Module } from "@nestjs/common";
import { TypeOrmModule } from "@nestjs/typeorm";

@Module({
  imports: [
    TypeOrmModule.forFeature([TestEntity, SectionEntity, QuestionEntity]),
  ],
  controllers: [TestController],
  providers: [TestService, TestRepository],
  exports: [TestService, TestRepository],
})
export class AssessmentModule {}
