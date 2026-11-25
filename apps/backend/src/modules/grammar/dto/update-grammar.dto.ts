import { PartialType } from '@nestjs/swagger';
import { CreateGrammarDto } from '@modules/grammar/dto/create-grammar.dto';

export class UpdateGrammarDto extends PartialType(CreateGrammarDto) {}
