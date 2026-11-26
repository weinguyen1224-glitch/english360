import { PartialType } from '@nestjs/swagger';
import { GrammarEntity } from '@modules/grammar/entities/grammar.entity';

export class GrammarConditionDto extends PartialType(GrammarEntity) {}
