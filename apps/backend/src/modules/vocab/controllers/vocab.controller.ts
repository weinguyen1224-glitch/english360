import { Controller } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { BaseControllerFactory } from '@config/controller/base-controller';
import { VocabEntity } from '@modules/vocab/entities/vocab.entity';
import { VocabService } from '@modules/vocab/services/vocab.service';
import { CreateVocabDto } from '@modules/vocab/dto/create-vocab.dto';
import { UpdateVocabDto } from '@modules/vocab/dto/update-vocab.dto';

const BaseController = BaseControllerFactory<
  VocabEntity,
  CreateVocabDto,
  UpdateVocabDto
>(VocabEntity, CreateVocabDto, UpdateVocabDto);

@ApiTags('vocab')
@Controller('vocab')
export class VocabController extends BaseController {
  constructor(
    private readonly vocabService: VocabService
  ) {
    super(vocabService);
  }
}
