import { Module } from "@nestjs/common";
import { AiService } from "./services/ai.service";
import { AiController } from "./controllers/ai.controller";
import { AiRepository } from "./repositories/ai.repository";
import { SchemaService } from "./services/schema.service";
import { DeepSeekProvider } from "@common/infrastructure/ai/deepseek.provider";

@Module({
  controllers: [AiController],
  providers: [AiService, AiRepository, SchemaService, DeepSeekProvider],
  exports: [AiService],
})
export class AiModule {}
