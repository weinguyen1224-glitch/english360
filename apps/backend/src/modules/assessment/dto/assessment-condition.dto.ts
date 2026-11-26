import { PartialType } from '@nestjs/swagger';
import { AssessmentEntity } from '@modules/assessment/entities/assessment.entity';

export class AssessmentConditionDto extends PartialType(AssessmentEntity) {}
