import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, DataSource } from 'typeorm';
import { BaseRepository } from '@common/repositories/base-repository';
import { VocabEntity } from '@modules/vocab/entities/vocab.entity';

@Injectable()
export class VocabRepository extends BaseRepository<VocabEntity> {
  constructor(
    @InjectRepository(VocabEntity)
    protected vocabRepository: Repository<VocabEntity>,
    protected dataSource: DataSource,
  ) {
    super(vocabRepository, dataSource);
  }
}
