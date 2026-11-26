import { Controller } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { BaseControllerFactory } from '@config/controller/base-controller';
import { GrammarEntity } from '@modules/grammar/entities/grammar.entity';
import { GrammarService } from '@modules/grammar/services/grammar.service';
import { CreateGrammarDto } from '@modules/grammar/dto/create-grammar.dto';
import { UpdateGrammarDto } from '@modules/grammar/dto/update-grammar.dto';

const BaseController = BaseControllerFactory<
  GrammarEntity,
  CreateGrammarDto,
  UpdateGrammarDto
>(GrammarEntity, CreateGrammarDto, UpdateGrammarDto);

@ApiTags('grammar')
@Controller('grammar')
export class GrammarController extends BaseController {
  constructor(
    private readonly grammarService: GrammarService
  ) {
    super(grammarService);
  }
}
