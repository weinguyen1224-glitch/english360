import { Controller } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { BaseControllerFactory } from '@config/controller/base-controller';
import { AssessmentEntity } from '@modules/assessment/entities/assessment.entity';
import { AssessmentService } from '@modules/assessment/services/assessment.service';
import { CreateAssessmentDto } from '@modules/assessment/dto/create-assessment.dto';
import { UpdateAssessmentDto } from '@modules/assessment/dto/update-assessment.dto';

const BaseController = BaseControllerFactory<
  AssessmentEntity,
  CreateAssessmentDto,
  UpdateAssessmentDto
>(AssessmentEntity, CreateAssessmentDto, UpdateAssessmentDto);

@ApiTags('assessment')
@Controller('assessment')
export class AssessmentController extends BaseController {
  constructor(
    private readonly assessmentService: AssessmentService
  ) {
    super(assessmentService);
  }
}
