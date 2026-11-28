import { AiModule } from "@modules/ai/ai.module";
import { VocabController } from "@modules/vocab/controllers/vocab.controller";
import { CardReviewEntity } from "@modules/vocab/entities/card-review.entity";
import { CardEntity } from "@modules/vocab/entities/card.entity";
import { DeckEntity } from "@modules/vocab/entities/deck.entity";
import { VocabRepository } from "@modules/vocab/repositories/vocab.repository";
import { VocabService } from "@modules/vocab/services/vocab.service";
import { Module } from "@nestjs/common";
import { TypeOrmModule } from "@nestjs/typeorm";

@Module({
  imports: [
    TypeOrmModule.forFeature([DeckEntity, CardEntity, CardReviewEntity]),
    AiModule,
  ],
  controllers: [VocabController],
  providers: [VocabService, VocabRepository],
  exports: [VocabService],
})
export class VocabModule {}
