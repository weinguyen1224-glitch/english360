import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AssessmentEntity } from '@modules/assessment/entities/assessment.entity';
import { AssessmentRepository } from '@modules/assessment/repositories/assessment.repository';
import { AssessmentService } from '@modules/assessment/services/assessment.service';
import { AssessmentController } from '@modules/assessment/controllers/assessment.controller';

@Module({
  imports: [TypeOrmModule.forFeature([AssessmentEntity])],
  controllers: [AssessmentController],
  providers: [AssessmentService, AssessmentRepository],
  exports: [AssessmentService, AssessmentRepository],
})
export class AssessmentModule {}
