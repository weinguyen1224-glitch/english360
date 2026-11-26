import { Injectable } from '@nestjs/common';
import { BaseService } from '@config/service/base-service';
import { MillionaireEntity } from '@modules/millionaire/entities/millionaire.entity';
import { MillionaireRepository } from '@modules/millionaire/repositories/millionaire.repository';
import { CreateMillionaireDto } from '@modules/millionaire/dto/create-millionaire.dto';
import { UpdateMillionaireDto } from '@modules/millionaire/dto/update-millionaire.dto';

@Injectable()
export class MillionaireService extends BaseService<
  MillionaireEntity,
  CreateMillionaireDto,
  UpdateMillionaireDto
> {
  constructor(
    private readonly millionaireRepository: MillionaireRepository
  ) {
    super(millionaireRepository);
  }
}
