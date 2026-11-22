import { t } from "@common/i18n/t";
import { Configuration } from "@config/configuration";
import {
  Injectable,
  InternalServerErrorException,
  Logger,
} from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import OpenAI from "openai";
import { GeneratedPreviewResult } from "src/modules/ai/common/constant";

@Injectable()
export class OpenAIProvider {
  private readonly logger = new Logger(OpenAIProvider.name);
  private readonly configService: ConfigService<Configuration>;
  private client: OpenAI | null = null;
  private warned = false;

  constructor(configService: ConfigService<Configuration>) {
    this.configService = configService;
  }

  private getClient(): OpenAI {
    if (this.client) return this.client;

    const apiKey = this.configService.get("apiKeys.openAiKey", {
      infer: true,
    });

    if (!apiKey) {
      if (!this.warned) {
        this.logger.warn(
          "OPENAI_API_KEY chưa được cấu hình. OpenAIProvider sẽ không hoạt động.",
        );
        this.warned = true;
      }
      throw new InternalServerErrorException(
        t("errors.ai.keyMissing", { provider: "OpenAI" }),
      );
    }

    this.client = new OpenAI({ apiKey });

    return this.client;
  }

  async generateSqlFromText(
    systemPrompt: string,
    userPrompt: string,
  ): Promise<GeneratedPreviewResult> {
    try {
      const client = this.getClient();
      const model =
        this.configService.get("openAiModel", {
          infer: true,
        }) || "gpt-4o-mini";

      const response = await client.chat.completions.create({
        model,
        temperature: 0,
        response_format: { type: "json_object" },
        messages: [
          { role: "system", content: systemPrompt },
          { role: "user", content: userPrompt },
        ],
      });

      const raw = response.choices[0]?.message?.content ?? "{}";

      try {
        const data = JSON.parse(raw);

        return {
          sql: data.sql?.trim?.() ?? "",
          explanation: data.explanation?.trim?.() ?? "",
        };
      } catch (e) {
        this.logger.error(`JSON parse error from OpenAI: ${raw}`);
        throw new InternalServerErrorException(
          t("errors.ai.invalidJson", { provider: "OpenAI" }),
          e as Error,
        );
      }
    } catch (err) {
      if (err instanceof InternalServerErrorException) throw err;
      this.logger.error("OpenAIProvider error:", err as Error);
      throw new InternalServerErrorException(
        t("errors.ai.providerFailed", { provider: "OpenAI" }),
      );
    }
  }
}
