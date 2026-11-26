import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, DataSource } from 'typeorm';
import { BaseRepository } from '@common/repositories/base-repository';
import { DailyEntity } from '@modules/daily/entities/daily.entity';

@Injectable()
export class DailyRepository extends BaseRepository<DailyEntity> {
  constructor(
    @InjectRepository(DailyEntity)
    protected dailyRepository: Repository<DailyEntity>,
    protected dataSource: DataSource,
  ) {
    super(dailyRepository, dataSource);
  }
}
