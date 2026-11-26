import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { MillionaireEntity } from '@modules/millionaire/entities/millionaire.entity';
import { MillionaireRepository } from '@modules/millionaire/repositories/millionaire.repository';
import { MillionaireService } from '@modules/millionaire/services/millionaire.service';
import { MillionaireController } from '@modules/millionaire/controllers/millionaire.controller';

@Module({
  imports: [TypeOrmModule.forFeature([MillionaireEntity])],
  controllers: [MillionaireController],
  providers: [MillionaireService, MillionaireRepository],
  exports: [MillionaireService, MillionaireRepository],
})
export class MillionaireModule {}
