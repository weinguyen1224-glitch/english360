import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { GrammarEntity } from '@modules/grammar/entities/grammar.entity';
import { GrammarRepository } from '@modules/grammar/repositories/grammar.repository';
import { GrammarService } from '@modules/grammar/services/grammar.service';
import { GrammarController } from '@modules/grammar/controllers/grammar.controller';

@Module({
  imports: [TypeOrmModule.forFeature([GrammarEntity])],
  controllers: [GrammarController],
  providers: [GrammarService, GrammarRepository],
  exports: [GrammarService, GrammarRepository],
})
export class GrammarModule {}
