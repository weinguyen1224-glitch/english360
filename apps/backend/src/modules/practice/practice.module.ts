import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { PracticeEntity } from '@modules/practice/entities/practice.entity';
import { PracticeRepository } from '@modules/practice/repositories/practice.repository';
import { PracticeService } from '@modules/practice/services/practice.service';
import { PracticeController } from '@modules/practice/controllers/practice.controller';

@Module({
  imports: [TypeOrmModule.forFeature([PracticeEntity])],
  controllers: [PracticeController],
  providers: [PracticeService, PracticeRepository],
  exports: [PracticeService, PracticeRepository],
})
export class PracticeModule {}
