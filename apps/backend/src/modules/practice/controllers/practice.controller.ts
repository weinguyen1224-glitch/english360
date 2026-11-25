import { Controller } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { BaseControllerFactory } from '@config/controller/base-controller';
import { PracticeEntity } from '@modules/practice/entities/practice.entity';
import { PracticeService } from '@modules/practice/services/practice.service';
import { CreatePracticeDto } from '@modules/practice/dto/create-practice.dto';
import { UpdatePracticeDto } from '@modules/practice/dto/update-practice.dto';

const BaseController = BaseControllerFactory<
  PracticeEntity,
  CreatePracticeDto,
  UpdatePracticeDto
>(PracticeEntity, CreatePracticeDto, UpdatePracticeDto);

@ApiTags('practice')
@Controller('practice')
export class PracticeController extends BaseController {
  constructor(
    private readonly practiceService: PracticeService
  ) {
    super(practiceService);
  }
}
