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
export class DeepSeekProvider {
  private readonly logger = new Logger(DeepSeekProvider.name);
  private readonly configService: ConfigService<Configuration>;
  private client: OpenAI | null = null;
  private warned = false;

  constructor(configService: ConfigService<Configuration>) {
    this.configService = configService;
  }

  private getClient(): OpenAI {
    if (this.client) return this.client;

    const apiKey = this.configService.get("apiKeys.deepSeekAiKey", {
      infer: true,
    });

    if (!apiKey) {
      if (!this.warned) {
        this.logger.warn(
          "DEEPSEEK_API_KEY chưa được cấu hình. DeepSeekProvider sẽ không hoạt động.",
        );
        this.warned = true;
      }
      throw new InternalServerErrorException(
        t("errors.ai.keyMissing", { provider: "DeepSeek" }),
      );
    }

    this.client = new OpenAI({
      apiKey,
      baseURL: "https://api.deepseek.com",
    });

    return this.client;
  }

  async generateJson<T = Record<string, unknown>>(
    systemPrompt: string,
    userPrompt: string,
    temperature: number = 0.7,
  ): Promise<T> {
    try {
      const client = this.getClient();
      const model = this.configService.get("deepSeekModel", { infer: true });
      const response = await client.chat.completions.create({
        model,
        stream: false,
        temperature,
        response_format: { type: "json_object" },
        messages: [
          { role: "system", content: systemPrompt },
          { role: "user", content: userPrompt },
        ],
      });

      const raw = response.choices[0]?.message?.content ?? "{}";
      try {
        return JSON.parse(raw) as T;
      } catch {
        this.logger.error(`JSON parse error from DeepSeek: ${raw}`);
        throw new InternalServerErrorException(
          t("errors.ai.invalidJson", { provider: "DeepSeek" }),
        );
      }
    } catch (err) {
      if (err instanceof InternalServerErrorException) throw err;
      this.logger.error("DeepSeekProvider error:", err as Error);
      throw new InternalServerErrorException(
        t("errors.ai.providerFailed", { provider: "DeepSeek" }),
      );
    }
  }

  async generateSqlFromText(
    systemPrompt: string,
    userPrompt: string,
  ): Promise<GeneratedPreviewResult> {
    try {
      const client = this.getClient();
      const model = this.configService.get("deepSeekModel", {
        infer: true,
      });
      const response = await client.chat.completions.create({
        model: model,
        stream: false,
        temperature: 0,
        response_format: { type: "json_object" },
        messages: [
          { role: "system", content: systemPrompt },
          { role: "user", content: userPrompt },
        ],
      });

      const raw = response.choices[0]?.message?.content ?? "{}";

      let data: Record<string, unknown> = {};
      try {
        data = JSON.parse(raw);
      } catch (err) {
        this.logger.error(
          `JSON parse error from DeepSeek: ${raw}`,
          err as Error,
        );
        throw new InternalServerErrorException(
          t("errors.ai.invalidJson", { provider: "DeepSeek" }),
        );
      }

      return {
        sql: typeof data.sql === "string" ? data.sql.trim() : "",
        explanation:
          typeof data.explanation === "string" ? data.explanation.trim() : "",
      };
    } catch (err) {
      if (err instanceof InternalServerErrorException) throw err;
      this.logger.error("DeepSeekProvider error:", err as Error);
      throw new InternalServerErrorException(
        t("errors.ai.providerFailed", { provider: "DeepSeek" }),
      );
    }
  }
}
