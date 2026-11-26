import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, DataSource } from 'typeorm';
import { BaseRepository } from '@common/repositories/base-repository';
import { AssessmentEntity } from '@modules/assessment/entities/assessment.entity';

@Injectable()
export class AssessmentRepository extends BaseRepository<AssessmentEntity> {
  constructor(
    @InjectRepository(AssessmentEntity)
    protected assessmentRepository: Repository<AssessmentEntity>,
    protected dataSource: DataSource,
  ) {
    super(assessmentRepository, dataSource);
  }
}
