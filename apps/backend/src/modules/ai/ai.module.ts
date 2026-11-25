import { DeepSeekProvider } from "@common/infrastructure/ai/deepseek.provider";
import { Configuration } from "@config/configuration";
import { Module } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import {
  DeepSeekLlmService,
  LlmService,
  MockLlmService,
} from "./services/llm.service";

@Module({
  providers: [
    DeepSeekProvider,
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
  exports: [LlmService],
})
export class AiModule {}
