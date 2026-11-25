import { DeepSeekProvider } from "@common/infrastructure/ai/deepseek.provider";
import { Module } from "@nestjs/common";

@Module({
  providers: [DeepSeekProvider],
  exports: [DeepSeekProvider],
})
export class AiModule {}
