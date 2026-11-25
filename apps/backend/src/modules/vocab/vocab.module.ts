import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { VocabEntity } from '@modules/vocab/entities/vocab.entity';
import { VocabRepository } from '@modules/vocab/repositories/vocab.repository';
import { VocabService } from '@modules/vocab/services/vocab.service';
import { VocabController } from '@modules/vocab/controllers/vocab.controller';

@Module({
  imports: [TypeOrmModule.forFeature([VocabEntity])],
  controllers: [VocabController],
  providers: [VocabService, VocabRepository],
  exports: [VocabService, VocabRepository],
})
export class VocabModule {}
