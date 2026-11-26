import { t } from "@common/i18n/t";
import { Configuration } from "@config/configuration";
import {
  Injectable,
  InternalServerErrorException,
  Logger,
} from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import OpenAI from "openai";

export interface ChatMessage {
  role: "system" | "user" | "assistant";
  content: string;
}

export interface LlmCallOptions {
  temperature?: number;
  signal?: AbortSignal;
}

/** Model không có JSON mode hay bọc output trong ```json ... ```. */
export const stripFence = (s: string): string =>
  s.replace(/^\s*```(?:json)?\s*/i, "").replace(/\s*```\s*$/, "");

@Injectable()
/**
 * Mọi LLM có API kiểu OpenAI (`/chat/completions`): DeepSeek, OpenAI, Groq, OpenRouter,
 * Gemini (OpenAI-compat), Ollama/LM Studio... Đổi provider = đổi LLM_BASE_URL + LLM_MODEL + LLM_API_KEY.
 */
export class OpenAiCompatProvider {
  private readonly logger = new Logger(OpenAiCompatProvider.name);
  private client: OpenAI | null = null;
  private warned = false;

  constructor(private readonly configService: ConfigService<Configuration>) {}

  private getClient(): OpenAI {
    if (this.client) return this.client;

    const { apiKey, baseUrl } = this.configService.get("llm", { infer: true });

    if (!apiKey) {
      if (!this.warned) {
        this.logger.warn(
          "LLM_API_KEY chưa được cấu hình. LLM sẽ không hoạt động.",
        );
        this.warned = true;
      }
      throw new InternalServerErrorException(
        t("errors.ai.keyMissing", { provider: this.name }),
      );
    }

    this.client = new OpenAI({ apiKey, baseURL: baseUrl });
    return this.client;
  }

  private get model(): string {
    return this.configService.get("llm.model", { infer: true });
  }

  /** Tên hiển thị trong lỗi, lấy từ host, vd "api.deepseek.com". */
  private get name(): string {
    const url = this.configService.get("llm.baseUrl", { infer: true });
    try {
      return new URL(url).host;
    } catch {
      return url;
    }
  }

  /** Trả object đã JSON.parse; KHÔNG validate schema (LlmService làm việc đó). */
  async generateJson<T = unknown>(
    messages: ChatMessage[],
    opts: LlmCallOptions = {},
  ): Promise<T> {
    let raw: string;
    try {
      const response = await this.getClient().chat.completions.create(
        {
          model: this.model,
          stream: false,
          temperature: opts.temperature ?? 0.7,
          // Provider không hỗ trợ json_object => đặt LLM_JSON_MODE=false (prompt vẫn đòi JSON).
          ...(this.configService.get("llm.jsonMode", { infer: true }) && {
            response_format: { type: "json_object" as const },
          }),
          messages,
        },
        { signal: opts.signal },
      );
      raw = stripFence(response.choices[0]?.message?.content ?? "{}");
    } catch (err) {
      throw this.wrap(err);
    }
    try {
      return JSON.parse(raw) as T;
    } catch {
      this.logger.error(`JSON parse error from ${this.name}: ${raw}`);
      throw new InternalServerErrorException(
        t("errors.ai.invalidJson", { provider: this.name }),
      );
    }
  }

  async *streamChat(
    messages: ChatMessage[],
    opts: LlmCallOptions = {},
  ): AsyncIterable<string> {
    try {
      const stream = await this.getClient().chat.completions.create(
        {
          model: this.model,
          stream: true,
          temperature: opts.temperature ?? 0.7,
          messages,
        },
        { signal: opts.signal },
      );
      for await (const chunk of stream) {
        const delta = chunk.choices[0]?.delta?.content;
        if (delta) yield delta;
      }
    } catch (err) {
      throw this.wrap(err);
    }
  }

  private wrap(err: unknown): Error {
    if (err instanceof InternalServerErrorException) return err;
    this.logger.error(`${this.name} error:`, err as Error);
    return new InternalServerErrorException(
      t("errors.ai.providerFailed", { provider: this.name }),
    );
  }
}
