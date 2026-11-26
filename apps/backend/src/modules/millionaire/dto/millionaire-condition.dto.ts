import { PartialType } from '@nestjs/swagger';
import { MillionaireEntity } from '@modules/millionaire/entities/millionaire.entity';

export class MillionaireConditionDto extends PartialType(MillionaireEntity) {}
