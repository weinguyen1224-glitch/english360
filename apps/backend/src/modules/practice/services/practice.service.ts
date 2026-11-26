import { Injectable } from '@nestjs/common';
import { BaseService } from '@config/service/base-service';
import { PracticeEntity } from '@modules/practice/entities/practice.entity';
import { PracticeRepository } from '@modules/practice/repositories/practice.repository';
import { CreatePracticeDto } from '@modules/practice/dto/create-practice.dto';
import { UpdatePracticeDto } from '@modules/practice/dto/update-practice.dto';

@Injectable()
export class PracticeService extends BaseService<
  PracticeEntity,
  CreatePracticeDto,
  UpdatePracticeDto
> {
  constructor(
    private readonly practiceRepository: PracticeRepository
  ) {
    super(practiceRepository);
  }
}
