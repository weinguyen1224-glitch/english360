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

@Injectable()
export class DeepSeekProvider {
  private readonly logger = new Logger(DeepSeekProvider.name);
  private client: OpenAI | null = null;
  private warned = false;

  constructor(private readonly configService: ConfigService<Configuration>) {}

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

    this.client = new OpenAI({ apiKey, baseURL: "https://api.deepseek.com" });
    return this.client;
  }

  private get model(): string {
    return this.configService.get("deepSeekModel", { infer: true });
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
          response_format: { type: "json_object" },
          messages,
        },
        { signal: opts.signal },
      );
      raw = response.choices[0]?.message?.content ?? "{}";
    } catch (err) {
      throw this.wrap(err);
    }
    try {
      return JSON.parse(raw) as T;
    } catch {
      this.logger.error(`JSON parse error from DeepSeek: ${raw}`);
      throw new InternalServerErrorException(
        t("errors.ai.invalidJson", { provider: "DeepSeek" }),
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
    this.logger.error("DeepSeekProvider error:", err as Error);
    return new InternalServerErrorException(
      t("errors.ai.providerFailed", { provider: "DeepSeek" }),
    );
  }
}
