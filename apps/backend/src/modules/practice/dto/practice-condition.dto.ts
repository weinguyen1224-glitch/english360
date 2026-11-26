import { PartialType } from '@nestjs/swagger';
import { PracticeEntity } from '@modules/practice/entities/practice.entity';

export class PracticeConditionDto extends PartialType(PracticeEntity) {}
