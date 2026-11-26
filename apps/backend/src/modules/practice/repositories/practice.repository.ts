import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, DataSource } from 'typeorm';
import { BaseRepository } from '@common/repositories/base-repository';
import { PracticeEntity } from '@modules/practice/entities/practice.entity';

@Injectable()
export class PracticeRepository extends BaseRepository<PracticeEntity> {
  constructor(
    @InjectRepository(PracticeEntity)
    protected practiceRepository: Repository<PracticeEntity>,
    protected dataSource: DataSource,
  ) {
    super(practiceRepository, dataSource);
  }
}
