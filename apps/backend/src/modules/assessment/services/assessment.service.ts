import { Injectable } from '@nestjs/common';
import { BaseService } from '@config/service/base-service';
import { AssessmentEntity } from '@modules/assessment/entities/assessment.entity';
import { AssessmentRepository } from '@modules/assessment/repositories/assessment.repository';
import { CreateAssessmentDto } from '@modules/assessment/dto/create-assessment.dto';
import { UpdateAssessmentDto } from '@modules/assessment/dto/update-assessment.dto';

@Injectable()
export class AssessmentService extends BaseService<
  AssessmentEntity,
  CreateAssessmentDto,
  UpdateAssessmentDto
> {
  constructor(
    private readonly assessmentRepository: AssessmentRepository
  ) {
    super(assessmentRepository);
  }
}
