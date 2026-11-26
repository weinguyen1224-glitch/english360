import { DeepSeekProvider } from "@common/infrastructure/ai/deepseek.provider";
import { SpeechProvider } from "@common/infrastructure/ai/speech.provider";
import { Configuration } from "@config/configuration";
import { Module } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { GradingController } from "./controllers/grading.controller";
import { AiGradingService } from "./services/ai-grading.service";
import {
  DeepSeekLlmService,
  LlmService,
  MockLlmService,
} from "./services/llm.service";

@Module({
  controllers: [GradingController],
  providers: [
    DeepSeekProvider,
    SpeechProvider,
    AiGradingService,
    {
      provide: LlmService,
      inject: [ConfigService, DeepSeekProvider],
      useFactory: (
        config: ConfigService<Configuration>,
        ds: DeepSeekProvider,
      ) =>
        config.get("llmMock", { infer: true })
          ? new MockLlmService()
          : new DeepSeekLlmService(ds),
    },
  ],
  exports: [LlmService, AiGradingService],
})
export class AiModule {}
