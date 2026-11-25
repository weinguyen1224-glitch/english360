import { OmitType } from '@nestjs/swagger';
import { AssessmentEntity } from '@modules/assessment/entities/assessment.entity';

export class CreateAssessmentDto extends OmitType(
  AssessmentEntity,
  ['id', 'createdAt', 'updatedAt', 'deletedAt','stt','ma'] as const
) {}
