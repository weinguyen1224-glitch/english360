import { t } from "@common/i18n/t";
import {
  ATTEMPT_GRACE_SEC,
  ATTEMPTS_PAGE_SIZE_DEFAULT,
  OBJECTIVE_TYPES,
} from "@modules/assessment/common/constant";
import type {
  AttemptDto,
  AttemptExplainLang,
  AttemptPageDto,
  AttemptQueryDto,
  SaveAnswerDto,
  SavedAnswerDto,
  SpeakingAnswerDto,
} from "@modules/assessment/dto/attempt.dto";
import type {
  AnswerGrading,
  AttemptAnswerEntity,
} from "@modules/assessment/entities/attempt-answer.entity";
import type { AttemptEntity } from "@modules/assessment/entities/attempt.entity";
import type { QuestionEntity } from "@modules/assessment/entities/question.entity";
import type { SectionEntity } from "@modules/assessment/entities/section.entity";
import type { TestEntity } from "@modules/assessment/entities/test.entity";
import {
  toAttemptDto,
  toAttemptSummary,
} from "@modules/assessment/mappers/attempt.mapper";
import {
  AttemptRepository,
  type FinalAnswer,
} from "@modules/assessment/repositories/attempt.repository";
import { TestRepository } from "@modules/assessment/repositories/test.repository";
import {
  type BandResult,
  objectiveBand,
  orderedQuestions,
  scoreObjective,
  speakingResult,
  writingResult,
} from "@modules/assessment/scoring/score-attempt";
import type { SpeakingGradeResponseDto } from "@modules/ai/dto/grade-speaking.dto";
import { AiGradingService } from "@modules/ai/services/ai-grading.service";
import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import { QueryFailedError } from "typeorm";

interface Scored {
  band: BandResult;
  raw: number | null;
  total: number | null;
  answers: FinalAnswer[];
}

const isObjectiveSkill = (
  skill: TestEntity["skill"],
): skill is "reading" | "listening" =>
  skill === "reading" || skill === "listening";

/** Lỗi trùng unique index của Postgres. */
const isUniqueViolation = (e: unknown): boolean =>
  e instanceof QueryFailedError &&
  (e.driverError as { code?: string } | undefined)?.code === "23505";

const overallOf = (g: AnswerGrading | null | undefined): number | null =>
  typeof g?.overall === "number" ? g.overall : null;

/**
 * Làm bài và chấm (H2). Reading/Listening chấm tự động theo bảng IELTS; essay gọi chấm
 * Writing lúc nộp; speaking chấm từng câu lúc gửi audio. Bài R/L quá hạn được tự nộp
 * khi người dùng mở lại hoặc xem danh sách; bài W/S quá hạn chờ người dùng bấm nộp
 * (vì phải gọi AI, không chấm ngầm trong request GET).
 */
@Injectable()
export class AttemptService {
  constructor(
    private readonly attempts: AttemptRepository,
    private readonly tests: TestRepository,
    private readonly grading: AiGradingService,
  ) {}

  /** Bắt đầu làm đề. Đang có bài dở (còn hạn) với đề này thì trả lại bài đó để làm tiếp. */
  async start(
    userId: string,
    testId: string,
    now = new Date(),
  ): Promise<AttemptDto> {
    const test = await this.findTest(testId);
    const current = await this.attempts.findInProgress(userId, testId);
    if (current) {
      if (!this.isOverdue(current, now)) return this.resume(current, test);
      // Người dùng chủ động bắt đầu lại: nộp bài cũ quá hạn (W/S gọi AI ở đây), rồi tạo bài mới.
      await this.finalize(current, test, "vi", current.deadlineAt);
    }
    const deadline = new Date(now.getTime() + test.durationMin * 60_000);
    try {
      const created = await this.attempts.createAttempt(
        userId,
        testId,
        now,
        deadline,
      );
      return toAttemptDto(created, test, []);
    } catch (e) {
      // Bấm "bắt đầu" 2 lần cùng lúc: unique index chỉ cho một bài dở mỗi đề, lần sau trả bài đã tạo.
      const winner = isUniqueViolation(e)
        ? await this.attempts.findInProgress(userId, testId)
        : null;
      if (winner) return this.resume(winner, test);
      throw e;
    }
  }

  /** Bài R/L quá hạn của người dùng được nộp trước khi đọc lịch sử hoặc thống kê. */
  async submitOverdueObjective(
    userId: string,
    now = new Date(),
  ): Promise<void> {
    const overdue = await this.attempts.findOverdueObjective(
      userId,
      this.graceCutoff(now),
    );
    for (const attempt of overdue) {
      const test = await this.tests.findDetail(attempt.testId);
      if (test) await this.finalize(attempt, test, "vi", attempt.deadlineAt);
    }
  }

  private async resume(
    attempt: AttemptEntity,
    test: TestEntity,
  ): Promise<AttemptDto> {
    return toAttemptDto(
      attempt,
      test,
      await this.attempts.findAnswers(attempt.id),
    );
  }

  async get(userId: string, id: string, now = new Date()): Promise<AttemptDto> {
    const { attempt, test } = await this.load(userId, id);
    const current = await this.autoSubmitIfOverdue(attempt, test, now);
    return toAttemptDto(current, test, await this.attempts.findAnswers(id));
  }

  async list(
    userId: string,
    query: AttemptQueryDto,
    now = new Date(),
  ): Promise<AttemptPageDto> {
    await this.submitOverdueObjective(userId, now);
    const page = query.page ?? 1;
    const size = query.size ?? ATTEMPTS_PAGE_SIZE_DEFAULT;
    const { rows, total } = await this.attempts.findPage(
      userId,
      query.status,
      page,
      size,
    );
    return {
      items: rows.map((r) => toAttemptSummary(r.attempt, r.test)),
      total,
      page,
      size,
      totalPages: Math.ceil(total / size),
    };
  }

  /** Lưu (ghi đè) một câu trả lời. Chuỗi rỗng = xoá câu trả lời. */
  async saveAnswer(
    userId: string,
    id: string,
    dto: SaveAnswerDto,
    now = new Date(),
  ): Promise<SavedAnswerDto> {
    const { attempt, test } = await this.load(userId, id);
    this.ensureWritable(attempt, now);
    const question = this.findQuestion(test, dto.questionId);
    if (question.type === "speaking") {
      throw new BadRequestException(t("errors.assessment.speakingNeedsAudio"));
    }
    const value = dto.value.trim() === "" ? null : dto.value;
    await this.persistAnswer(id, question.id, value, null);
    return { questionId: question.id, value };
  }

  /** Chấm ngay một câu speaking (gọi chấm Speaking của Duy) và lưu transcript + kết quả. */
  async saveSpeaking(
    userId: string,
    id: string,
    questionId: string,
    audio: Buffer,
    dto: SpeakingAnswerDto,
    now = new Date(),
  ): Promise<SpeakingGradeResponseDto> {
    const { attempt, test } = await this.load(userId, id);
    this.ensureWritable(attempt, now);
    const question = this.findQuestion(test, questionId);
    if (question.type !== "speaking") {
      throw new BadRequestException(t("errors.assessment.notSpeakingQuestion"));
    }
    const result = await this.grading.gradeSpeaking(audio, {
      questionText: question.prompt,
      mode: dto.mode,
      explainLang: dto.explainLang,
    });
    // Chấm mất vài giây; nếu bài đã nộp trong lúc đó thì kết quả này bị bỏ (409).
    await this.persistAnswer(
      id,
      question.id,
      result.transcript,
      result as unknown as AnswerGrading,
    );
    return result;
  }

  /**
   * Gợi ý (H5) cho một câu khách quan của bài đang làm: kiểm tra quyền/hạn, ghi nhận mức gợi ý,
   * trả câu hỏi kèm section (passage) để sinh gợi ý.
   */
  async useHint(
    userId: string,
    id: string,
    questionId: string,
    level: number,
    now = new Date(),
  ): Promise<{ question: QuestionEntity; section: SectionEntity | undefined }> {
    const { attempt, test } = await this.load(userId, id);
    this.ensureWritable(attempt, now);
    const question = this.findQuestion(test, questionId);
    if (!OBJECTIVE_TYPES.includes(question.type)) {
      throw new BadRequestException(t("errors.hint.objectiveOnly"));
    }
    const section = test.sections.find((s) =>
      s.questions.some((q) => q.id === question.id),
    );
    if (!(await this.attempts.markHint(id, question.id, level))) {
      throw new ConflictException(t("errors.assessment.attemptSubmitted"));
    }
    return { question, section };
  }

  /**
   * Nộp bài. Nộp lại bài đã nộp thì trả kết quả cũ, không chấm lại.
   * Đang có request khác chấm bài này (bấm nộp 2 lần) thì 409, mobile thử lại sau vài giây.
   */
  async submit(
    userId: string,
    id: string,
    explainLang: AttemptExplainLang = "vi",
    now = new Date(),
  ): Promise<AttemptDto> {
    const { attempt, test } = await this.load(userId, id);
    if (attempt.status !== "submitted") {
      await this.finalize(attempt, test, explainLang, now);
    }
    const { attempt: fresh, test: freshTest } = await this.load(userId, id);
    if (fresh.status !== "submitted") {
      throw new ConflictException(t("errors.assessment.attemptGrading"));
    }
    return toAttemptDto(fresh, freshTest, await this.attempts.findAnswers(id));
  }

  /** Lưu câu trả lời chỉ khi bài còn đang làm (kiểm tra dưới khoá dòng, không dựa vào lần đọc trước). */
  private async persistAnswer(
    id: string,
    questionId: string,
    value: string | null,
    grading: AnswerGrading | null,
  ): Promise<void> {
    if (!(await this.attempts.saveAnswer(id, questionId, value, grading))) {
      throw new ConflictException(t("errors.assessment.attemptSubmitted"));
    }
  }

  private async autoSubmitIfOverdue(
    attempt: AttemptEntity,
    test: TestEntity,
    now: Date,
  ): Promise<AttemptEntity> {
    if (
      attempt.status !== "in_progress" ||
      !this.isOverdue(attempt, now) ||
      !isObjectiveSkill(test.skill)
    ) {
      return attempt;
    }
    await this.finalize(attempt, test, "vi", attempt.deadlineAt);
    return (
      (await this.attempts.findOwned(attempt.id, attempt.userId)) ?? attempt
    );
  }

  /**
   * Giữ bài (in_progress → grading) trước khi chấm, nên hai lần nộp cùng lúc chỉ một lần gọi AI,
   * và câu trả lời lưu sau thời điểm này bị từ chối. Đọc đáp án sau khi giữ để không bỏ sót câu vừa lưu.
   * Chấm lỗi (vd AI không phản hồi) thì trả bài về in_progress để nộp lại.
   */
  private async finalize(
    attempt: AttemptEntity,
    test: TestEntity,
    explainLang: AttemptExplainLang,
    submittedAt: Date,
  ): Promise<void> {
    if (!(await this.attempts.claimForGrading(attempt.id))) return;
    try {
      const scored = await this.score(
        test,
        await this.attempts.findAnswers(attempt.id),
        explainLang,
      );
      await this.attempts.finalize(
        attempt.id,
        {
          raw: scored.raw,
          total: scored.total,
          band: scored.band.band,
          cefr: scored.band.cefr,
          submittedAt,
        },
        scored.answers,
      );
    } catch (e) {
      await this.attempts.releaseClaim(attempt.id);
      throw e;
    }
  }

  private async score(
    test: TestEntity,
    saved: readonly AttemptAnswerEntity[],
    explainLang: AttemptExplainLang,
  ): Promise<Scored> {
    const questions = orderedQuestions(test);
    const byQuestion = new Map(saved.map((a) => [a.questionId, a]));
    const values = new Map(
      questions.map((q) => [q.id, byQuestion.get(q.id)?.value ?? null]),
    );
    const objective = scoreObjective(questions, values);
    const essays = await this.gradeEssays(
      questions.filter((q) => q.type === "essay"),
      values,
      explainLang,
    );

    const answers: FinalAnswer[] = questions.map((q) => ({
      questionId: q.id,
      value: values.get(q.id) ?? null,
      correct: objective.correct.get(q.id) ?? null,
      grading:
        essays.get(q.id)?.grading ?? byQuestion.get(q.id)?.grading ?? null,
    }));

    if (isObjectiveSkill(test.skill)) {
      return {
        band: objectiveBand(test.skill, objective.raw, objective.total),
        raw: objective.raw,
        total: objective.total,
        answers,
      };
    }
    const band =
      test.skill === "writing"
        ? writingResult(
            questions
              .filter((q) => essays.has(q.id))
              .map((q) => ({
                taskType: q.taskType ?? "task2",
                band: essays.get(q.id)?.band ?? 0,
              })),
          )
        : speakingResult(
            questions
              .filter((q) => q.type === "speaking")
              .map((q) => overallOf(byQuestion.get(q.id)?.grading)),
          );
    return { band, raw: null, total: null, answers };
  }

  /** Chấm song song các bài viết. Bài trống hoặc bị từ chối (quá ngắn/dài) tính band 0 kèm lý do. */
  private async gradeEssays(
    essays: readonly QuestionEntity[],
    values: ReadonlyMap<string, string | null>,
    explainLang: AttemptExplainLang,
  ): Promise<Map<string, { band: number; grading: AnswerGrading }>> {
    const graded = await Promise.all(
      essays.map(async (q) => {
        const essay = values.get(q.id);
        if (!essay) {
          return [
            q.id,
            { band: 0, grading: { error: t("errors.assessment.essayEmpty") } },
          ] as const;
        }
        try {
          const result = await this.grading.gradeWriting({
            taskType: q.taskType ?? "task2",
            prompt: q.prompt,
            essay,
            explainLang,
          });
          return [
            q.id,
            {
              band: result.overall,
              grading: result as unknown as AnswerGrading,
            },
          ] as const;
        } catch (e) {
          if (e instanceof BadRequestException) {
            return [q.id, { band: 0, grading: { error: e.message } }] as const;
          }
          throw e;
        }
      }),
    );
    return new Map(graded);
  }

  private async load(
    userId: string,
    id: string,
  ): Promise<{ attempt: AttemptEntity; test: TestEntity }> {
    const attempt = await this.attempts.findOwned(id, userId);
    if (!attempt) {
      throw new NotFoundException(
        t("errors.assessment.attemptNotFound", { id }),
      );
    }
    // Bài đã nộp: lấy cả câu đã bị gỡ khỏi đề sau đó, để vẫn xem lại được kết quả.
    const test =
      attempt.status === "submitted"
        ? await this.tests.findDetailWithRetired(attempt.testId)
        : await this.tests.findDetail(attempt.testId);
    if (!test) {
      throw new NotFoundException(
        t("errors.assessment.testNotFound", { id: attempt.testId }),
      );
    }
    return { attempt, test };
  }

  private async findTest(testId: string): Promise<TestEntity> {
    const test = await this.tests.findDetail(testId);
    if (!test) {
      throw new NotFoundException(
        t("errors.assessment.testNotFound", { id: testId }),
      );
    }
    return test;
  }

  private findQuestion(test: TestEntity, questionId: string): QuestionEntity {
    const question = orderedQuestions(test).find((q) => q.id === questionId);
    if (!question) {
      throw new BadRequestException(
        t("errors.assessment.questionNotInTest", { questionId }),
      );
    }
    return question;
  }

  private ensureWritable(attempt: AttemptEntity, now: Date): void {
    if (attempt.status !== "in_progress") {
      throw new ConflictException(t("errors.assessment.attemptSubmitted"));
    }
    if (this.isOverdue(attempt, now)) {
      throw new ConflictException(t("errors.assessment.attemptExpired"));
    }
  }

  private graceCutoff(now: Date): Date {
    return new Date(now.getTime() - ATTEMPT_GRACE_SEC * 1000);
  }

  private isOverdue(attempt: AttemptEntity, now: Date): boolean {
    return attempt.deadlineAt.getTime() < this.graceCutoff(now).getTime();
  }
}
