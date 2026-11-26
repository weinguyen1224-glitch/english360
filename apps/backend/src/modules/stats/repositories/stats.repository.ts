import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, DataSource } from 'typeorm';
import { BaseRepository } from '@common/repositories/base-repository';
import { StatsEntity } from '@modules/stats/entities/stats.entity';

@Injectable()
export class StatsRepository extends BaseRepository<StatsEntity> {
  constructor(
    @InjectRepository(StatsEntity)
    protected statsRepository: Repository<StatsEntity>,
    protected dataSource: DataSource,
  ) {
    super(statsRepository, dataSource);
  }
}
