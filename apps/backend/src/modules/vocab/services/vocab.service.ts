import { Injectable } from '@nestjs/common';
import { BaseService } from '@config/service/base-service';
import { VocabEntity } from '@modules/vocab/entities/vocab.entity';
import { VocabRepository } from '@modules/vocab/repositories/vocab.repository';
import { CreateVocabDto } from '@modules/vocab/dto/create-vocab.dto';
import { UpdateVocabDto } from '@modules/vocab/dto/update-vocab.dto';

@Injectable()
export class VocabService extends BaseService<
  VocabEntity,
  CreateVocabDto,
  UpdateVocabDto
> {
  constructor(
    private readonly vocabRepository: VocabRepository
  ) {
    super(vocabRepository);
  }
}
