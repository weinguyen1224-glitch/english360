import { PartialType } from '@nestjs/swagger';
import { CreateAssessmentDto } from '@modules/assessment/dto/create-assessment.dto';

export class UpdateAssessmentDto extends PartialType(CreateAssessmentDto) {}
