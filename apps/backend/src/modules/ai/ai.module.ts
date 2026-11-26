import { OpenAiCompatProvider } from "@common/infrastructure/ai/openai-compat.provider";
import { SpeechProvider } from "@common/infrastructure/ai/speech.provider";
import { Configuration } from "@config/configuration";
import { Module } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { GradingController } from "./controllers/grading.controller";
import { AiGradingService } from "./services/ai-grading.service";
import {
  OpenAiLlmService,
  LlmService,
  MockLlmService,
} from "./services/llm.service";

@Module({
  controllers: [GradingController],
  providers: [
    OpenAiCompatProvider,
    SpeechProvider,
    AiGradingService,
    {
      provide: LlmService,
      inject: [ConfigService, OpenAiCompatProvider],
      useFactory: (
        config: ConfigService<Configuration>,
        ds: OpenAiCompatProvider,
      ) =>
        config.get("llmMock", { infer: true })
          ? new MockLlmService()
          : new OpenAiLlmService(ds),
    },
  ],
  exports: [LlmService, AiGradingService],
})
export class AiModule {}
