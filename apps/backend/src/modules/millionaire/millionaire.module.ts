import { AiModule } from "@modules/ai/ai.module";
import { MillionaireController } from "@modules/millionaire/controllers/millionaire.controller";
import { MillionaireGameEntity } from "@modules/millionaire/entities/millionaire-game.entity";
import { MillionaireService } from "@modules/millionaire/services/millionaire.service";
import { Module } from "@nestjs/common";
import { TypeOrmModule } from "@nestjs/typeorm";

@Module({
  imports: [TypeOrmModule.forFeature([MillionaireGameEntity]), AiModule],
  controllers: [MillionaireController],
  providers: [MillionaireService],
})
export class MillionaireModule {}
