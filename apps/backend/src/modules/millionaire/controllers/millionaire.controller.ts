import { Controller } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { BaseControllerFactory } from '@config/controller/base-controller';
import { MillionaireEntity } from '@modules/millionaire/entities/millionaire.entity';
import { MillionaireService } from '@modules/millionaire/services/millionaire.service';
import { CreateMillionaireDto } from '@modules/millionaire/dto/create-millionaire.dto';
import { UpdateMillionaireDto } from '@modules/millionaire/dto/update-millionaire.dto';

const BaseController = BaseControllerFactory<
  MillionaireEntity,
  CreateMillionaireDto,
  UpdateMillionaireDto
>(MillionaireEntity, CreateMillionaireDto, UpdateMillionaireDto);

@ApiTags('millionaire')
@Controller('millionaire')
export class MillionaireController extends BaseController {
  constructor(
    private readonly millionaireService: MillionaireService
  ) {
    super(millionaireService);
  }
}
