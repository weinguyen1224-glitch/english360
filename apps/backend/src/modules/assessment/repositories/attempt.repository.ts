import { BaseRepository } from "@common/repositories/base-repository";
import type {
  AttemptStatus,
  CefrLevel,
} from "@modules/assessment/common/constant";
import {
  type AnswerGrading,
  AttemptAnswerEntity,
} from "@modules/assessment/entities/attempt-answer.entity";
import { AttemptEntity } from "@modules/assessment/entities/attempt.entity";
import { TestEntity } from "@modules/assessment/entities/test.entity";
import { Injectable } from "@nestjs/common";
import { InjectRepository } from "@nestjs/typeorm";
import { randomUUID } from "crypto";
import {
  DataSource,
  type EntityManager,
  In,
  IsNull,
  Repository,
} from "typeorm";

export interface AttemptWithTest {
  attempt: AttemptEntity;
  test: Pick<TestEntity, "title" | "skill">;
}

export interface FinalAnswer {
  questionId: string;
  value: string | null;
  correct: boolean | null;
  grading: AnswerGrading | null;
}

export interface FinalScore {
  raw: number | null;
  total: number | null;
  band: number | null;
  cefr: CefrLevel | null;
  submittedAt: Date;
}

/** Bài ở trạng thái grading lâu hơn chừng này phút coi như request chấm đã chết. */
const GRADING_STALE_MIN = 5;

const answerCode = (attemptId: string, questionId: string): string =>
  `${attemptId}:${questionId}`;

@Injectable()
export class AttemptRepository extends BaseRepository<AttemptEntity> {
  constructor(
    @InjectRepository(AttemptEntity)
    protected readonly attemptRepository: Repository<AttemptEntity>,
    @InjectRepository(AttemptAnswerEntity)
    private readonly answerRepository: Repository<AttemptAnswerEntity>,
    protected readonly dataSource: DataSource,
  ) {
    super(attemptRepository, dataSource);
  }

  createAttempt(
    userId: string,
    testId: string,
    startedAt: Date,
    deadlineAt: Date,
  ): Promise<AttemptEntity> {
    return this.attemptRepository.save(
      this.attemptRepository.create({
        ma: `ATT:${randomUUID()}`,
        userId,
        testId,
        status: "in_progress",
        startedAt,
        deadlineAt,
        submittedAt: null,
        raw: null,
        total: null,
        band: null,
        cefr: null,
      }),
    );
  }

  /** Attempt của đúng người dùng này; của người khác thì coi như không tồn tại. */
  findOwned(id: string, userId: string): Promise<AttemptEntity | null> {
    return this.attemptRepository.findOne({ where: { id, userId } });
  }

  /** Bài đang làm dở gần nhất của người dùng với đề này. */
  findInProgress(
    userId: string,
    testId: string,
  ): Promise<AttemptEntity | null> {
    return this.attemptRepository.findOne({
      where: { userId, testId, status: "in_progress" },
      order: { startedAt: "DESC" },
    });
  }

  /** Bài Reading/Listening đang làm dở đã quá `before` (deadline + ân hạn). Lọc kỹ năng ngay trong SQL. */
  findOverdueObjective(userId: string, before: Date): Promise<AttemptEntity[]> {
    return this.attemptRepository
      .createQueryBuilder("a")
      .innerJoin("a.test", "t")
      .where("a.userId = :userId", { userId })
      .andWhere("a.status = 'in_progress'")
      .andWhere("a.deadlineAt < :before", { before })
      .andWhere("t.skill IN ('reading', 'listening')")
      .getMany();
  }

  /**
   * Quyền xem đáp án/giải thích của đề: phải đã nộp ít nhất một bài, và không đang làm lại
   * (in_progress/grading), kẻo lời giải thích lộ đáp án giữa giờ thi.
   */
  async reviewAccess(
    userId: string,
    testId: string,
  ): Promise<"ok" | "notSubmitted" | "attemptOpen"> {
    const [submitted, open] = await Promise.all([
      this.attemptRepository.exists({
        where: { userId, testId, status: "submitted" },
      }),
      this.attemptRepository.exists({
        where: { userId, testId, status: In(["in_progress", "grading"]) },
      }),
    ]);
    if (!submitted) return "notSubmitted";
    return open ? "attemptOpen" : "ok";
  }

  findAnswers(attemptId: string): Promise<AttemptAnswerEntity[]> {
    return this.answerRepository.find({ where: { attemptId } });
  }

  /**
   * Ghi đè câu trả lời của một câu, chỉ khi bài còn `in_progress`. Khoá chia sẻ dòng attempt nên
   * không chen được giữa lúc bài bị giữ để chấm. Không đụng `correct`. Trả false nếu bài đã nộp/đang chấm.
   */
  saveAnswer(
    attemptId: string,
    questionId: string,
    value: string | null,
    grading: AnswerGrading | null,
  ): Promise<boolean> {
    return this.dataSource.transaction(async (m) => {
      const attempt = await m
        .createQueryBuilder(AttemptEntity, "a")
        .setLock("pessimistic_read")
        .where("a.id = :id", { id: attemptId })
        .getOne();
      if (attempt?.status !== "in_progress") return false;
      await this.upsertAnswers(
        m,
        attemptId,
        [{ questionId, value, correct: null, grading }],
        ["value", "grading", "updatedAt"],
      );
      return true;
    });
  }

  /**
   * Ghi nhận đã dùng gợi ý mức `level` cho một câu (giữ mức cao nhất), chỉ khi bài còn in_progress.
   * Tạo dòng câu trả lời rỗng nếu chưa có; không đụng value/correct/grading.
   */
  markHint(
    attemptId: string,
    questionId: string,
    level: number,
  ): Promise<boolean> {
    return this.dataSource.transaction(async (m) => {
      const attempt = await m
        .createQueryBuilder(AttemptEntity, "a")
        .setLock("pessimistic_read")
        .where("a.id = :id", { id: attemptId })
        .getOne();
      if (attempt?.status !== "in_progress") return false;
      await m.query(
        `INSERT INTO attempt_answer (ma, "attemptId", "questionId", "hintLevel")
         VALUES ($1, $2, $3, $4)
         ON CONFLICT ("attemptId", "questionId") DO UPDATE
            SET "hintLevel" = GREATEST(COALESCE(attempt_answer."hintLevel", 0), EXCLUDED."hintLevel"),
                "updatedAt" = now()`,
        [answerCode(attemptId, questionId), attemptId, questionId, level],
      );
      return true;
    });
  }

  /**
   * Giữ bài để chấm: in_progress → grading. Bài kẹt ở grading quá 5 phút (vd server chết giữa chừng)
   * được giữ lại. Trả false nếu request khác đang chấm hoặc bài đã nộp.
   */
  async claimForGrading(attemptId: string): Promise<boolean> {
    const res = await this.attemptRepository
      .createQueryBuilder()
      .update(AttemptEntity)
      .set({ status: "grading" })
      .where("id = :id", { id: attemptId })
      .andWhere(
        `(status = 'in_progress' OR (status = 'grading' AND "updatedAt" < now() - interval '${GRADING_STALE_MIN} minutes'))`,
      )
      .execute();
    return Boolean(res.affected);
  }

  /** Chấm lỗi: trả bài về in_progress để người dùng nộp lại. */
  async releaseClaim(attemptId: string): Promise<void> {
    await this.attemptRepository
      .createQueryBuilder()
      .update(AttemptEntity)
      .set({ status: "in_progress" })
      .where("id = :id AND status = 'grading'", { id: attemptId })
      .execute();
  }

  /** Chốt điểm và mọi câu trả lời trong một transaction, chỉ khi bài đang được giữ để chấm. */
  finalize(
    attemptId: string,
    score: FinalScore,
    answers: readonly FinalAnswer[],
  ): Promise<boolean> {
    return this.dataSource.transaction(async (m) => {
      const res = await m
        .createQueryBuilder()
        .update(AttemptEntity)
        .set({ status: "submitted", ...score })
        .where("id = :id AND status = 'grading'", { id: attemptId })
        .execute();
      if (!res.affected) return false;
      await this.upsertAnswers(m, attemptId, answers, [
        "value",
        "correct",
        "grading",
        "updatedAt",
      ]);
      return true;
    });
  }

  async findPage(
    userId: string,
    status: AttemptStatus | undefined,
    page: number,
    size: number,
  ): Promise<{ rows: AttemptWithTest[]; total: number }> {
    // withDeleted để vẫn lấy được tên đề đã gỡ; bài làm bị xoá mềm thì lọc tay.
    const where = {
      userId,
      deletedAt: IsNull(),
      ...(status ? { status } : {}),
    };
    const [attempts, total] = await this.attemptRepository.findAndCount({
      where,
      relations: { test: true },
      withDeleted: true,
      order: { startedAt: "DESC", id: "DESC" },
      skip: (page - 1) * size,
      take: size,
    });
    return {
      rows: attempts.map((attempt) => ({ attempt, test: attempt.test })),
      total,
    };
  }

  private async upsertAnswers(
    m: EntityManager,
    attemptId: string,
    answers: readonly FinalAnswer[],
    updateColumns: string[],
  ): Promise<void> {
    if (answers.length === 0) return;
    await m
      .createQueryBuilder()
      .insert()
      .into(AttemptAnswerEntity)
      .values(
        answers.map((a) => ({
          ma: answerCode(attemptId, a.questionId),
          attemptId,
          questionId: a.questionId,
          value: a.value,
          correct: a.correct,
          grading: a.grading,
        })),
      )
      .orUpdate(updateColumns, ["attemptId", "questionId"])
      .updateEntity(false)
      .execute();
  }
}
