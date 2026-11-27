import { t } from "@common/i18n/t";
import { isCorrect } from "@modules/assessment/common/band";
import { OBJECTIVE_TYPES } from "@modules/assessment/common/constant";
import {
  AI_SOLVED_WARNING,
  type ExplainSource,
  explainSourceHash,
  explainSystemPrompt,
  explainUserPrompt,
  hasOfficialAnswer,
} from "@modules/assessment/common/explain-prompt";
import type { AttemptExplainLang } from "@modules/assessment/dto/attempt.dto";
import {
  type ExplainQuestionDto,
  ExplanationResult,
  type QuestionExplanationDto,
} from "@modules/assessment/dto/question.dto";
import type { QuestionEntity } from "@modules/assessment/entities/question.entity";
import { AttemptRepository } from "@modules/assessment/repositories/attempt.repository";
import { QuestionExplanationRepository } from "@modules/assessment/repositories/question-explanation.repository";
import { LlmService } from "@modules/ai/services/llm.service";
import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from "@nestjs/common";

/** Lời giải thích dùng chung (không có userCorrect), để module khác (H4 practice) gọi lại. */
export type Explanation = Omit<QuestionExplanationDto, "userCorrect">;

const toSource = (q: QuestionEntity): ExplainSource => ({
  type: q.type,
  prompt: q.prompt,
  options: q.options,
  answer: q.answer,
  sectionTitle: q.section?.title ?? null,
  passage: q.section?.passage ?? null,
});

/**
 * AI giải thích câu hỏi Reading/Listening (H3). Câu có đáp án: giải thích vì sao đúng.
 * Câu chưa có đáp án: AI tự giải, gắn aiGenerated + cảnh báo, không ghi vào đáp án nên
 * không ảnh hưởng điểm. Kết quả cache theo (questionId, lang).
 */
@Injectable()
export class QuestionExplainService {
  constructor(
    private readonly explanations: QuestionExplanationRepository,
    private readonly attempts: AttemptRepository,
    private readonly llm: LlmService,
  ) {}

  /** LLM đang sinh dở, theo questionId:lang:sourceHash (một tiến trình). */
  private readonly inFlight = new Map<string, Promise<Explanation>>();

  /** POST /questions/:id/explain. Chỉ người đã nộp bài của đề chứa câu này mới xem được (tránh lộ đáp án khi đang làm). */
  async explainForUser(
    userId: string,
    questionId: string,
    dto: ExplainQuestionDto,
  ): Promise<QuestionExplanationDto> {
    const question = await this.explanations.findQuestion(questionId);
    if (!question) {
      throw new NotFoundException(
        t("errors.assessment.questionNotFound", { id: questionId }),
      );
    }
    if (!OBJECTIVE_TYPES.includes(question.type)) {
      throw new BadRequestException(
        t("errors.assessment.explainObjectiveOnly"),
      );
    }
    const access = await this.attempts.reviewAccess(
      userId,
      question.section.testId,
    );
    if (access === "notSubmitted") {
      throw new ForbiddenException(t("errors.assessment.explainAfterSubmit"));
    }
    if (access === "attemptOpen") {
      throw new ForbiddenException(t("errors.assessment.explainDuringAttempt"));
    }
    const explanation = await this.explain(question, dto.explainLang);
    const userAnswer = dto.userAnswer?.trim();
    return {
      ...explanation,
      userCorrect:
        userAnswer && hasOfficialAnswer(question)
          ? isCorrect(userAnswer, question.answer ?? [])
          : null,
    };
  }

  /**
   * Lời giải thích của một câu (cần `question.section` đã nạp).
   * @internal KHÔNG kiểm tra quyền: nơi gọi (vd practice H4) phải tự đảm bảo người dùng đã được xem đáp án.
   */
  async explain(
    question: QuestionEntity,
    lang: AttemptExplainLang,
  ): Promise<Explanation> {
    const source = toSource(question);
    const sourceHash = explainSourceHash(source);
    const cached = await this.explanations.findCached(question.id, lang);
    if (cached && cached.sourceHash === sourceHash) {
      return this.present(cached.explanation, cached.aiGenerated, lang);
    }
    // Nhiều request cùng lúc cho cùng một câu chưa có cache: chỉ gọi LLM một lần.
    const key = `${question.id}:${lang}:${sourceHash}`;
    const running = this.inFlight.get(key);
    if (running !== undefined) return running;
    const pending = this.generate(
      question.id,
      source,
      sourceHash,
      lang,
    ).finally(() => this.inFlight.delete(key));
    this.inFlight.set(key, pending);
    return pending;
  }

  private async generate(
    questionId: string,
    source: ExplainSource,
    sourceHash: string,
    lang: AttemptExplainLang,
  ): Promise<Explanation> {
    const official = hasOfficialAnswer(source);
    const { explanation } = await this.llm.generateJson({
      system: explainSystemPrompt(lang, official, source.type),
      user: explainUserPrompt(source),
      schema: ExplanationResult,
      fixture: "explain",
      temperature: 0.2,
    });
    const aiGenerated = !official;
    await this.explanations.upsert({
      questionId,
      lang,
      explanation,
      aiGenerated,
      sourceHash,
    });
    return this.present(explanation, aiGenerated, lang);
  }

  private present(
    explanation: string,
    aiGenerated: boolean,
    lang: AttemptExplainLang,
  ): Explanation {
    return aiGenerated
      ? { explanation, aiGenerated, warning: AI_SOLVED_WARNING[lang] }
      : { explanation, aiGenerated };
  }
}
