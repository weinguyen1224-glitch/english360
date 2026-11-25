import { PartialType } from '@nestjs/swagger';
import { CreateVocabDto } from '@modules/vocab/dto/create-vocab.dto';

export class UpdateVocabDto extends PartialType(CreateVocabDto) {}
