import { t } from "@common/i18n/t";
import {
  ChatMessage,
  OpenAiCompatProvider,
} from "@common/infrastructure/ai/openai-compat.provider";
import {
  Injectable,
  InternalServerErrorException,
  Logger,
} from "@nestjs/common";
import { plainToInstance, type ClassConstructor } from "class-transformer";
import { validate } from "class-validator";
import * as fs from "fs";
import * as path from "path";

export type { ChatMessage };

export interface GenerateJsonOptions<T extends object> {
  system: string;
  user: string;
  /** Class DTO có decorator class-validator; output sai schema => retry 1 lần rồi lỗi. */
  schema: ClassConstructor<T>;
  /** Tên file fixture (không đuôi) MockLlmService trả về, vd "writing-grade". */
  fixture: string;
  temperature?: number;
}

export interface ChatOptions {
  temperature?: number;
}

/** DI token. Module khác inject `LlmService`, không inject OpenAiCompatProvider trực tiếp. */
export abstract class LlmService {
  abstract generateJson<T extends object>(
    opts: GenerateJsonOptions<T>,
  ): Promise<T>;
  abstract chat(
    messages: ChatMessage[],
    opts?: ChatOptions,
  ): AsyncIterable<string>;
}

const TIMEOUT_MS = 60_000;

async function toValid<T extends object>(
  schema: ClassConstructor<T>,
  raw: unknown,
): Promise<{ value: T; errors: string }> {
  const value = plainToInstance(schema, raw);
  if (typeof value !== "object" || value === null || Array.isArray(value)) {
    return { value, errors: "root must be a JSON object" };
  }
  const errs = await validate(value, { whitelist: false });
  return { value, errors: errs.map((e) => e.toString(false)).join("; ") };
}

@Injectable()
export class OpenAiLlmService extends LlmService {
  private readonly logger = new Logger(OpenAiLlmService.name);

  constructor(private readonly provider: OpenAiCompatProvider) {
    super();
  }

  async generateJson<T extends object>(
    opts: GenerateJsonOptions<T>,
  ): Promise<T> {
    const messages: ChatMessage[] = [
      { role: "system", content: opts.system },
      { role: "user", content: opts.user },
    ];
    for (let attempt = 1; attempt <= 2; attempt++) {
      const raw = await this.provider.generateJson(messages, {
        temperature: opts.temperature,
        signal: AbortSignal.timeout(TIMEOUT_MS),
      });
      const { value, errors } = await toValid(opts.schema, raw);
      if (!errors) return value;
      this.logger.warn(`LLM output sai schema (lần ${attempt}): ${errors}`);
      messages.push(
        { role: "assistant", content: JSON.stringify(raw) },
        {
          role: "user",
          content: `Your JSON is invalid: ${errors}. Return the corrected JSON only.`,
        },
      );
    }
    throw new InternalServerErrorException(
      t("errors.ai.invalidJson", { provider: "LLM" }),
    );
  }

  chat(messages: ChatMessage[], opts: ChatOptions = {}): AsyncIterable<string> {
    return this.provider.streamChat(messages, {
      temperature: opts.temperature,
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
  }
}

/** LLM_MOCK=true: đọc src/modules/ai/fixtures/<fixture>.json, vẫn validate để fixture luôn khớp schema. */
@Injectable()
export class MockLlmService extends LlmService {
  static readonly fixturesDir = path.join(__dirname, "..", "fixtures");

  async generateJson<T extends object>(
    opts: GenerateJsonOptions<T>,
  ): Promise<T> {
    const file = path.join(MockLlmService.fixturesDir, `${opts.fixture}.json`);
    if (!fs.existsSync(file)) {
      throw new InternalServerErrorException(
        t("errors.ai.mockFixtureMissing", { fixture: opts.fixture }),
      );
    }
    const raw: unknown = JSON.parse(fs.readFileSync(file, "utf8"));
    const { value, errors } = await toValid(opts.schema, raw);
    if (errors) {
      throw new InternalServerErrorException(
        t("errors.ai.mockFixtureInvalid", { fixture: opts.fixture, errors }),
      );
    }
    return value;
  }

  chat(messages: ChatMessage[]): AsyncIterable<string> {
    return MockLlmService.stream(messages);
  }

  private static async *stream(messages: ChatMessage[]): AsyncIterable<string> {
    await Promise.resolve();
    const last = messages[messages.length - 1]?.content ?? "";
    for (const word of `[mock] Bạn vừa hỏi: "${last}". Đây là câu trả lời giả.`.split(
      " ",
    )) {
      yield `${word} `;
    }
  }
}
