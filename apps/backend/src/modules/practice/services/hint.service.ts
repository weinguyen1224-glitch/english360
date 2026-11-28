import { t } from "@common/i18n/t";
import type { AttemptExplainLang } from "@modules/assessment/dto/attempt.dto";
import { AttemptService } from "@modules/assessment/services/attempt.service";
import {
  fallbackHint,
  type HintLevel,
  hintLeaksAnswer,
  type HintSource,
  hintSourceHash,
  hintSystemPrompt,
  hintUserPrompt,
} from "@modules/practice/common/hint";
import type {
  QuestionHintDto,
  QuestionHintRequestDto,
} from "@modules/practice/dto/hint.dto";
import {
  type HintKey,
  QuestionHintRepository,
} from "@modules/practice/repositories/question-hint.repository";
import { PracticeService } from "@modules/practice/services/practice.service";
import { LlmService } from "@modules/ai/services/llm.service";
import { BadRequestException, Injectable, Logger } from "@nestjs/common";
import { IsNotEmpty, IsString } from "class-validator";

/** Kết quả LLM; khớp fixture ai/fixtures/hint.json. */
export class HintResult {
  @IsString()
  @IsNotEmpty()
  hint!: string;
}

/** Số lần nhờ LLM viết gợi ý trước khi dùng gợi ý soạn sẵn. */
const HINT_ATTEMPTS = 2;
/** Gợi ý soạn sẵn đã cache chỉ dùng trong chừng này, sau đó thử lại AI. */
const FALLBACK_TTL_MS = 60 * 60_000;
/** Người dùng chờ tối đa chừng này; quá thì nhận gợi ý soạn sẵn, AI vẫn sinh tiếp và lưu cache. */
const HINT_WAIT_MS = 20_000;

/**
 * Gợi ý khi bị kẹt (H5). Ghi nhận câu đã dùng gợi ý (hiện trong kết quả), rồi trả gợi ý từ cache
 * hoặc sinh bằng LLM. Gợi ý nào chứa đáp án bị loại; quá số lần thì dùng gợi ý soạn sẵn.
 */
@Injectable()
export class HintService {
  private readonly logger = new Logger(HintService.name);
  private readonly inFlight = new Map<string, Promise<string>>();

  constructor(
    private readonly attempts: AttemptService,
    private readonly practice: PracticeService,
    private readonly hints: QuestionHintRepository,
    private readonly llm: LlmService,
  ) {}

  async hint(
    userId: string,
    questionId: string,
    dto: QuestionHintRequestDto,
  ): Promise<QuestionHintDto> {
    if (Boolean(dto.attemptId) === Boolean(dto.sessionId)) {
      throw new BadRequestException(t("errors.hint.contextRequired"));
    }
    const { key, source } = dto.attemptId
      ? await this.fromAttempt(userId, dto.attemptId, questionId, dto)
      : await this.fromSession(userId, dto.sessionId, questionId, dto);
    return { hint: await this.resolveWithin(key, source), level: dto.level };
  }

  private async resolveWithin(
    key: HintKey,
    source: HintSource,
  ): Promise<string> {
    const fallback = fallbackHint(
      key.level as HintLevel,
      key.lang as AttemptExplainLang,
      Boolean(source.passage),
    );
    let timer: NodeJS.Timeout | undefined;
    const timeout = new Promise<string>((resolve) => {
      timer = setTimeout(() => resolve(fallback), HINT_WAIT_MS);
      timer.unref();
    });
    try {
      return await Promise.race([this.resolve(key, source), timeout]);
    } finally {
      clearTimeout(timer);
    }
  }

  private async fromAttempt(
    userId: string,
    attemptId: string,
    questionId: string,
    dto: QuestionHintRequestDto,
  ): Promise<{ key: HintKey; source: HintSource }> {
    const { question, section } = await this.attempts.useHint(
      userId,
      attemptId,
      questionId,
      dto.level,
    );
    return {
      key: {
        kind: "test",
        questionId: question.id,
        level: dto.level,
        lang: dto.lang ?? "vi",
      },
      source: {
        type: question.type,
        prompt: question.prompt,
        options: question.options,
        answer: question.answer ?? [],
        passage: section?.passage ?? null,
      },
    };
  }

  private async fromSession(
    userId: string,
    sessionId: string,
    questionId: string,
    dto: QuestionHintRequestDto,
  ): Promise<{ key: HintKey; source: HintSource }> {
    const { question, lang } = await this.practice.useHint(
      userId,
      sessionId,
      questionId,
      dto.level,
    );
    return {
      key: {
        kind: "practice",
        questionId: question.id,
        level: dto.level,
        lang: dto.lang ?? lang,
      },
      source: {
        type: question.type,
        prompt: question.prompt,
        options: question.options,
        answer: question.answer,
        passage: null,
      },
    };
  }

  /** Cache còn đúng thì dùng; không thì sinh (gộp các request trùng đang chạy). */
  private async resolve(key: HintKey, source: HintSource): Promise<string> {
    const sourceHash = hintSourceHash(source);
    const cached = await this.hints.findCached(key);
    const usable =
      cached?.sourceHash === sourceHash &&
      (!cached.fallback ||
        Date.now() - cached.updatedAt.getTime() < FALLBACK_TTL_MS);
    if (cached && usable) return cached.hint;
    const flightKey = `${key.kind}:${key.questionId}:${key.level}:${key.lang}:${sourceHash}`;
    const running = this.inFlight.get(flightKey);
    if (running !== undefined) return running;
    const pending = this.generate(key, source, sourceHash).finally(() =>
      this.inFlight.delete(flightKey),
    );
    this.inFlight.set(flightKey, pending);
    return pending;
  }

  private async generate(
    key: HintKey,
    source: HintSource,
    sourceHash: string,
  ): Promise<string> {
    const level = key.level as HintLevel;
    const lang = key.lang as AttemptExplainLang;
    const hasPassage = Boolean(source.passage);
    let hint: string | null = null;
    for (let i = 0; i < HINT_ATTEMPTS && hint === null; i++) {
      const text = await this.ask(level, lang, source);
      if (text && !hintLeaksAnswer(text, source.answer)) hint = text;
      else if (text)
        this.logger.warn(`Gợi ý lộ đáp án, bỏ (câu ${key.questionId})`);
    }
    const fallback = hint === null;
    const result = hint ?? fallbackHint(level, lang, hasPassage);
    await this.hints
      .upsert(key, result, fallback, sourceHash)
      .catch((e: Error) =>
        this.logger.warn(
          `Không lưu được gợi ý ${key.questionId}: ${e.message}`,
        ),
      );
    return result;
  }

  private async ask(
    level: HintLevel,
    lang: AttemptExplainLang,
    source: HintSource,
  ): Promise<string | null> {
    try {
      const { hint } = await this.llm.generateJson({
        system: hintSystemPrompt(level, lang, Boolean(source.passage)),
        user: hintUserPrompt(source),
        schema: HintResult,
        fixture: "hint",
        temperature: 0.4,
      });
      return hint.trim();
    } catch (e) {
      this.logger.warn(`LLM không sinh được gợi ý: ${(e as Error).message}`);
      return null;
    }
  }
}
