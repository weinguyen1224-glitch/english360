import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, DataSource } from 'typeorm';
import { BaseRepository } from '@common/repositories/base-repository';
import { GrammarEntity } from '@modules/grammar/entities/grammar.entity';

@Injectable()
export class GrammarRepository extends BaseRepository<GrammarEntity> {
  constructor(
    @InjectRepository(GrammarEntity)
    protected grammarRepository: Repository<GrammarEntity>,
    protected dataSource: DataSource,
  ) {
    super(grammarRepository, dataSource);
  }
}
