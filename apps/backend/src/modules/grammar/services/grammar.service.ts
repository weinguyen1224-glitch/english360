import { Injectable } from '@nestjs/common';
import { BaseService } from '@config/service/base-service';
import { GrammarEntity } from '@modules/grammar/entities/grammar.entity';
import { GrammarRepository } from '@modules/grammar/repositories/grammar.repository';
import { CreateGrammarDto } from '@modules/grammar/dto/create-grammar.dto';
import { UpdateGrammarDto } from '@modules/grammar/dto/update-grammar.dto';

@Injectable()
export class GrammarService extends BaseService<
  GrammarEntity,
  CreateGrammarDto,
  UpdateGrammarDto
> {
  constructor(
    private readonly grammarRepository: GrammarRepository
  ) {
    super(grammarRepository);
  }
}
