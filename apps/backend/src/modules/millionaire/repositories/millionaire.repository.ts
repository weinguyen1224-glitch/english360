import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, DataSource } from 'typeorm';
import { BaseRepository } from '@common/repositories/base-repository';
import { MillionaireEntity } from '@modules/millionaire/entities/millionaire.entity';

@Injectable()
export class MillionaireRepository extends BaseRepository<MillionaireEntity> {
  constructor(
    @InjectRepository(MillionaireEntity)
    protected millionaireRepository: Repository<MillionaireEntity>,
    protected dataSource: DataSource,
  ) {
    super(millionaireRepository, dataSource);
  }
}
