import { t } from "@common/i18n/t";
import { isCorrect } from "@modules/assessment/common/band";
import type { AttemptExplainLang } from "@modules/assessment/dto/attempt.dto";
import type { CleanQuestion } from "@modules/practice/common/quiz-generation";
import { itemDeadline } from "@modules/practice/common/timing";
import type {
  CreatePracticeSessionDto,
  PracticeAnswerDto,
  PracticeAnswerResultDto,
  PracticeSessionDto,
  PracticeTopicDto,
} from "@modules/practice/dto/practice.dto";
import type { PracticeItemEntity } from "@modules/practice/entities/practice-item.entity";
import type { PracticeQuestionEntity } from "@modules/practice/entities/practice-question.entity";
import type { PracticeSessionEntity } from "@modules/practice/entities/practice-session.entity";
import {
  scoreOf,
  toSessionDto,
} from "@modules/practice/mappers/practice.mapper";
import { PracticeQuestionRepository } from "@modules/practice/repositories/practice-question.repository";
import { PracticeSessionRepository } from "@modules/practice/repositories/practice-session.repository";
import { PracticeExplainService } from "@modules/practice/services/practice-explain.service";
import { QuizGeneratorService } from "@modules/practice/services/quiz-generator.service";
import {
  WEAK_TAG_LIMIT,
  WEAK_TAG_MIN_COUNT,
} from "@modules/stats/common/build-stats";
import { StatsRepository } from "@modules/stats/repositories/stats.repository";
import {
  BadGatewayException,
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from "@nestjs/common";

interface Picked {
  questionIds: string[];
  focusTags: string[];
}

/** Chờ lời giải thích tối đa chừng này; quá thì trả null, AI vẫn sinh tiếp ở nền và lưu cache. */
const EXPLAIN_WAIT_MS = 15_000;

/**
 * Luyện quiz (H4). Câu hỏi trả về không kèm đáp án; trả lời từng câu thì nhận ngay đúng/sai,
 * đáp án và lời giải thích. Câu trả lời sau khi hết giờ (tính ở server) bị tính sai.
 */
@Injectable()
export class PracticeService {
  private readonly aiBusy = new Set<string>();

  constructor(
    private readonly sessions: PracticeSessionRepository,
    private readonly questions: PracticeQuestionRepository,
    private readonly stats: StatsRepository,
    private readonly explainer: PracticeExplainService,
    private readonly generator: QuizGeneratorService,
  ) {}

  topics(): Promise<PracticeTopicDto[]> {
    return this.questions.findTopics();
  }

  /** `now` chỉ để test; mặc định đồng hồ bắt đầu SAU khi chọn/sinh câu xong (AI có thể mất vài chục giây). */
  async create(
    userId: string,
    dto: CreatePracticeSessionDto,
    now?: Date,
  ): Promise<PracticeSessionDto> {
    const lang: AttemptExplainLang = dto.explainLang ?? "vi";
    const topic = dto.source === "weak" ? null : (dto.topic ?? null);
    const picked = await this.pick(userId, dto, topic, lang);
    const id = await this.sessions.createWithItems(
      {
        userId,
        source: dto.source,
        topic,
        secondsPerQuestion: dto.secondsPerQuestion ?? null,
        explainLang: lang,
        focusTags: picked.focusTags,
        retryOfId: null,
        startedAt: now ?? new Date(),
      },
      picked.questionIds,
    );
    return this.get(userId, id);
  }

  async get(userId: string, id: string): Promise<PracticeSessionDto> {
    return toSessionDto(await this.findSession(userId, id));
  }

  /**
   * Trả lời câu tiếp theo. Đúng/sai và hết giờ chốt theo lúc nhận request; lời giải thích lấy
   * trước khi ghi, và `answeredAt` (mốc bắt đầu giờ câu sau) là lúc trả kết quả, để thời gian chờ
   * AI không ăn vào giờ câu sau. `now` chỉ để test.
   */
  async answer(
    userId: string,
    sessionId: string,
    dto: PracticeAnswerDto,
    now?: Date,
  ): Promise<PracticeAnswerResultDto> {
    const receivedAt = now ?? new Date();
    const session = await this.findSession(userId, sessionId);
    const item = this.nextItem(session, dto.questionId);
    const deadline = itemDeadline(
      session.secondsPerQuestion,
      session.startedAt,
      session.items,
      item.position,
    );
    const value = dto.value.trim() || null;
    // Phiên có giờ: gửi rỗng nghĩa là đồng hồ ở app đã hết.
    const timedOut =
      deadline !== null && (receivedAt > deadline || value === null);
    const correct = !timedOut && isCorrect(value, item.question.answer);

    const explanation = await this.explainer.explainWithin(
      item.question,
      session.explainLang as AttemptExplainLang,
      EXPLAIN_WAIT_MS,
    );
    const answeredAt = now ?? new Date();
    const { recorded, finished } = await this.sessions.recordAnswer(
      session.id,
      { position: item.position, value, correct, timedOut, answeredAt },
    );
    if (!recorded) {
      throw new ConflictException(t("errors.practice.alreadyAnswered"));
    }
    const after = session.items.map((i) =>
      i === item ? { ...i, answeredAt, correct } : i,
    );
    return {
      questionId: item.questionId,
      correct,
      timedOut,
      answer: item.question.answer,
      explanation,
      finished,
      score: scoreOf(after),
    };
  }

  /** "Luyện lại câu sai": phiên mới gồm các câu đã trả lời sai/hết giờ của phiên `id`. */
  async retry(
    userId: string,
    id: string,
    now = new Date(),
  ): Promise<PracticeSessionDto> {
    const s = await this.findSession(userId, id);
    const wrong = s.items
      .filter((i) => i.answeredAt && i.correct === false)
      .sort((a, b) => a.position - b.position);
    if (wrong.length === 0) {
      throw new BadRequestException(t("errors.practice.noMistakes"));
    }
    const newId = await this.sessions.createWithItems(
      {
        userId,
        source: s.source,
        topic: s.topic,
        secondsPerQuestion: s.secondsPerQuestion,
        explainLang: s.explainLang,
        focusTags: s.focusTags,
        retryOfId: s.id,
        startedAt: now,
      },
      wrong.map((i) => i.questionId),
    );
    return this.get(userId, newId);
  }

  /**
   * Gợi ý (H5) cho câu đang làm của phiên (câu chưa trả lời đầu tiên, còn giờ): ghi nhận mức gợi ý,
   * trả câu hỏi và ngôn ngữ của phiên. `now` chỉ để test.
   */
  async useHint(
    userId: string,
    sessionId: string,
    questionId: string,
    level: number,
    now?: Date,
  ): Promise<{ question: PracticeQuestionEntity; lang: AttemptExplainLang }> {
    const session = await this.findSession(userId, sessionId);
    const item = this.nextItem(session, questionId);
    const deadline = itemDeadline(
      session.secondsPerQuestion,
      session.startedAt,
      session.items,
      item.position,
    );
    if (deadline !== null && (now ?? new Date()) > deadline) {
      throw new ConflictException(t("errors.practice.timeUp"));
    }
    if (!(await this.sessions.markHint(session.id, questionId, level))) {
      throw new ConflictException(t("errors.practice.alreadyAnswered"));
    }
    return {
      question: item.question,
      lang: session.explainLang as AttemptExplainLang,
    };
  }

  /** Câu `questionId` phải thuộc phiên, chưa trả lời, và là câu chưa trả lời đầu tiên (làm theo thứ tự). */
  private nextItem(
    session: PracticeSessionEntity,
    questionId: string,
  ): PracticeItemEntity {
    const item = session.items.find((i) => i.questionId === questionId);
    if (!item) {
      throw new BadRequestException(
        t("errors.practice.questionNotInSession", { questionId }),
      );
    }
    if (item.answeredAt) {
      throw new ConflictException(t("errors.practice.alreadyAnswered"));
    }
    const pendingBefore = session.items.some(
      (i) => !i.answeredAt && i.position < item.position,
    );
    if (pendingBefore) {
      throw new ConflictException(t("errors.practice.answerInOrder"));
    }
    return item;
  }

  private async findSession(
    userId: string,
    id: string,
  ): Promise<PracticeSessionEntity> {
    const s = await this.sessions.findOwned(id, userId);
    if (!s) {
      throw new NotFoundException(t("errors.practice.sessionNotFound", { id }));
    }
    return s;
  }

  private async pick(
    userId: string,
    dto: CreatePracticeSessionDto,
    topic: string | null,
    lang: AttemptExplainLang,
  ): Promise<Picked> {
    if (dto.source === "ai") return this.pickAi(userId, topic, dto.count, lang);
    if (dto.source === "weak") return this.pickWeak(userId, dto.count);
    const ids = await this.questions.pickBankIds(
      userId,
      dto.count,
      topic ? [topic] : null,
    );
    return this.nonEmpty({ questionIds: ids, focusTags: [] });
  }

  /** Tag yếu (H6) có câu trong ngân hàng; thiếu câu thì bù câu ngẫu nhiên. */
  private async pickWeak(userId: string, count: number): Promise<Picked> {
    const [weak, topics] = await Promise.all([
      this.stats.findWeakTags(userId, WEAK_TAG_MIN_COUNT, WEAK_TAG_LIMIT),
      this.questions.findTopics(),
    ]);
    const inBank = new Set(topics.map((x) => x.tag));
    const focusTags = weak.map((w) => w.tag).filter((tag) => inBank.has(tag));
    const focused =
      focusTags.length > 0
        ? await this.questions.pickBankIds(userId, count, focusTags)
        : [];
    const filler = await this.questions.pickBankIds(
      userId,
      count - focused.length,
      null,
      focused,
    );
    return this.nonEmpty({ questionIds: [...focused, ...filler], focusTags });
  }

  private async pickAi(
    userId: string,
    topic: string | null,
    count: number,
    lang: AttemptExplainLang,
  ): Promise<Picked> {
    // Mỗi người một lượt sinh AI một lúc (giới hạn chi phí LLM; một tiến trình).
    if (this.aiBusy.has(userId)) {
      throw new ConflictException(t("errors.practice.aiBusy"));
    }
    this.aiBusy.add(userId);
    let clean: CleanQuestion[];
    try {
      const known = (await this.questions.findTopics()).map((x) => x.tag);
      clean = await this.generator.generate(topic, count, lang, known);
    } finally {
      this.aiBusy.delete(userId);
    }
    if (clean.length === 0) {
      throw new BadGatewayException(t("errors.practice.aiQuizInvalid"));
    }
    const ids = await this.questions.saveGenerated(userId, topic, lang, clean);
    return { questionIds: ids, focusTags: [] };
  }

  private nonEmpty(p: Picked): Picked {
    if (p.questionIds.length === 0) {
      throw new BadRequestException(t("errors.practice.noQuestions"));
    }
    return p;
  }
}
