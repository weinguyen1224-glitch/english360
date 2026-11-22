import { t } from "@common/i18n/t";
import { Configuration } from "@config/configuration";
import {
  Injectable,
  InternalServerErrorException,
  Logger,
} from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { GoogleGenerativeAI } from "@google/generative-ai";
import { GeneratedPreviewResult } from "src/modules/ai/common/constant";

@Injectable()
export class GeminiProvider {
  private readonly logger = new Logger(GeminiProvider.name);
  private readonly configService: ConfigService<Configuration>;
  private client: GoogleGenerativeAI | null = null;
  private warned = false;

  constructor(configService: ConfigService<Configuration>) {
    this.configService = configService;
  }

  private getClient(): GoogleGenerativeAI {
    if (this.client) return this.client;

    const apiKey = this.configService.get("apiKeys.geminiKey", {
      infer: true,
    });

    if (!apiKey) {
      if (!this.warned) {
        this.logger.warn(
          "GEMINI_API_KEY chưa được cấu hình. GeminiProvider sẽ không hoạt động.",
        );
        this.warned = true;
      }
      throw new InternalServerErrorException(
        t("errors.ai.keyMissing", { provider: "Gemini" }),
      );
    }

    this.client = new GoogleGenerativeAI(apiKey);

    return this.client;
  }

  async generateSqlFromText(
    systemPrompt: string,
    userPrompt: string,
  ): Promise<GeneratedPreviewResult> {
    try {
      const client = this.getClient();
      const model =
        this.configService.get("geminiModel", {
          infer: true,
        }) || "gemini-1.5-flash";

      const generativeModel = client.getGenerativeModel({ model });

      const prompt = `
${systemPrompt}

User question:
${userPrompt}

Return ONLY a valid JSON with structure:
{
  "sql": "...",
  "explanation": "..."
}
      `;

      const result = await generativeModel.generateContent(prompt);
      const text = result.response.text() ?? "{}";

      let data: Record<string, unknown> = {};
      try {
        data = JSON.parse(text);
      } catch (err) {
        this.logger.error(
          `JSON parse error from Gemini: ${text}`,
          err as Error,
        );
        throw new InternalServerErrorException(
          t("errors.ai.invalidJson", { provider: "Gemini" }),
        );
      }

      return {
        sql: typeof data.sql === "string" ? data.sql.trim() : "",
        explanation:
          typeof data.explanation === "string" ? data.explanation.trim() : "",
      };
    } catch (err) {
      if (err instanceof InternalServerErrorException) throw err;
      this.logger.error("GeminiProvider error:", err as Error);
      throw new InternalServerErrorException(
        t("errors.ai.providerFailed", { provider: "Gemini" }),
      );
    }
  }
}
