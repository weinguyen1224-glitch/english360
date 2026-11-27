import {
  explainSystemPrompt,
  explainUserPrompt,
} from "@modules/assessment/common/explain-prompt";
import type { AttemptExplainLang } from "@modules/assessment/dto/attempt.dto";
import { ExplanationResult } from "@modules/assessment/dto/question.dto";
import type { PracticeQuestionEntity } from "@modules/practice/entities/practice-question.entity";
import { PracticeQuestionRepository } from "@modules/practice/repositories/practice-question.repository";
import { LlmService } from "@modules/ai/services/llm.service";
import { Injectable, Logger } from "@nestjs/common";

/**
 * Lời giải thích của câu luyện, cache ngay trên practice_question.explanations theo ngôn ngữ.
 * Câu AI sinh thường đã có sẵn lời giải thích từ lúc sinh. Lỗi LLM không làm hỏng việc chấm:
 * trả null để mobile vẫn hiện đúng/sai và đáp án.
 */
@Injectable()
export class PracticeExplainService {
  private readonly logger = new Logger(PracticeExplainService.name);
  private readonly inFlight = new Map<string, Promise<string | null>>();

  constructor(
    private readonly questions: PracticeQuestionRepository,
    private readonly llm: LlmService,
  ) {}

  explain(
    q: PracticeQuestionEntity,
    lang: AttemptExplainLang,
  ): Promise<string | null> {
    const cached = q.explanations?.[lang];
    if (cached) return Promise.resolve(cached);
    const key = `${q.id}:${lang}`;
    const running = this.inFlight.get(key);
    if (running !== undefined) return running;
    const pending = this.generate(q, lang).finally(() =>
      this.inFlight.delete(key),
    );
    this.inFlight.set(key, pending);
    return pending;
  }

  /** Như explain nhưng chờ tối đa `ms`: quá hạn trả null, việc sinh vẫn chạy tiếp và lưu cache cho lần sau. */
  async explainWithin(
    q: PracticeQuestionEntity,
    lang: AttemptExplainLang,
    ms: number,
  ): Promise<string | null> {
    let timer: NodeJS.Timeout | undefined;
    const timeout = new Promise<null>((resolve) => {
      timer = setTimeout(() => resolve(null), ms);
      timer.unref();
    });
    try {
      return await Promise.race([this.explain(q, lang), timeout]);
    } finally {
      clearTimeout(timer);
    }
  }

  private async generate(
    q: PracticeQuestionEntity,
    lang: AttemptExplainLang,
  ): Promise<string | null> {
    let explanation: string;
    try {
      ({ explanation } = await this.llm.generateJson({
        system: explainSystemPrompt(lang, true, q.type),
        user: explainUserPrompt({
          type: q.type,
          prompt: q.prompt,
          options: q.options,
          answer: q.answer,
          sectionTitle: null,
          passage: null,
        }),
        schema: ExplanationResult,
        fixture: "explain",
        temperature: 0.2,
      }));
    } catch (e) {
      this.logger.warn(
        `Không sinh được giải thích cho câu luyện ${q.id}: ${(e as Error).message}`,
      );
      return null;
    }
    // Ghi cache lỗi thì vẫn trả lời giải thích đã sinh.
    await this.questions
      .setExplanation(q.id, lang, explanation)
      .catch((e: Error) =>
        this.logger.warn(`Không lưu được giải thích ${q.id}: ${e.message}`),
      );
    return explanation;
  }
}
