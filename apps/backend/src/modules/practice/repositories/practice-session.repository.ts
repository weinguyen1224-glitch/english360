import { BaseRepository } from "@common/repositories/base-repository";
import type { PracticeSource } from "@modules/practice/common/constant";
import { PracticeItemEntity } from "@modules/practice/entities/practice-item.entity";
import { PracticeSessionEntity } from "@modules/practice/entities/practice-session.entity";
import { Injectable } from "@nestjs/common";
import { InjectRepository } from "@nestjs/typeorm";
import { randomUUID } from "crypto";
import { DataSource, IsNull, Repository } from "typeorm";

export interface NewSession {
  userId: string;
  source: PracticeSource;
  topic: string | null;
  secondsPerQuestion: number | null;
  explainLang: string;
  focusTags: string[];
  retryOfId: string | null;
  startedAt: Date;
}

export interface RecordedAnswer {
  position: number;
  value: string | null;
  correct: boolean;
  timedOut: boolean;
  answeredAt: Date;
}

@Injectable()
export class PracticeSessionRepository extends BaseRepository<PracticeSessionEntity> {
  constructor(
    @InjectRepository(PracticeSessionEntity)
    protected readonly sessionRepository: Repository<PracticeSessionEntity>,
    protected readonly dataSource: DataSource,
  ) {
    super(sessionRepository, dataSource);
  }

  /** Tạo phiên và các câu (theo thứ tự `questionIds`) trong một transaction; trả id phiên. */
  createWithItems(
    s: NewSession,
    questionIds: readonly string[],
  ): Promise<string> {
    return this.dataSource.transaction(async (m) => {
      const session = await m.save(
        m.create(PracticeSessionEntity, {
          ...s,
          ma: `PS:${randomUUID()}`,
          finishedAt: null,
        }),
      );
      await m.insert(
        PracticeItemEntity,
        questionIds.map((questionId, i) => ({
          ma: `${session.id}:${i + 1}`,
          sessionId: session.id,
          questionId,
          position: i + 1,
          value: null,
          correct: null,
          timedOut: false,
          answeredAt: null,
        })),
      );
      return session.id;
    });
  }

  /**
   * Phiên của đúng người dùng này, kèm câu và nội dung câu, sắp theo vị trí. withDeleted để câu
   * ngân hàng đã bị gỡ (reseed) vẫn hiện trong phiên cũ; phiên bị xoá mềm thì lọc tay.
   */
  findOwned(id: string, userId: string): Promise<PracticeSessionEntity | null> {
    return this.sessionRepository.findOne({
      where: { id, userId, deletedAt: IsNull() },
      relations: { items: { question: true } },
      withDeleted: true,
      order: { items: { position: "ASC" } },
    });
  }

  /** Ghi nhận mức gợi ý (giữ mức cao nhất) cho câu chưa trả lời; false nếu câu đã được trả lời. */
  async markHint(
    sessionId: string,
    questionId: string,
    level: number,
  ): Promise<boolean> {
    const res: [unknown, number] = await this.dataSource.query(
      `UPDATE practice_item
          SET "hintLevel" = GREATEST(COALESCE("hintLevel", 0), $3::smallint),
              "updatedAt" = now()
        WHERE "sessionId" = $1 AND "questionId" = $2 AND "answeredAt" IS NULL`,
      [sessionId, questionId, level],
    );
    return res[1] > 0;
  }

  /**
   * Ghi câu trả lời nếu câu chưa được trả lời (service đã bắt làm theo thứ tự). Phiên hết câu thì
   * ghi finishedAt. Trả recorded = false nếu một request khác đã trả lời câu này trước.
   */
  recordAnswer(
    sessionId: string,
    a: RecordedAnswer,
  ): Promise<{ recorded: boolean; finished: boolean }> {
    return this.dataSource.transaction(async (m) => {
      const res = await m.update(
        PracticeItemEntity,
        { sessionId, position: a.position, answeredAt: IsNull() },
        {
          value: a.value,
          correct: a.correct,
          timedOut: a.timedOut,
          answeredAt: a.answeredAt,
        },
      );
      if (!res.affected) return { recorded: false, finished: false };
      const open = await m.count(PracticeItemEntity, {
        where: { sessionId, answeredAt: IsNull() },
      });
      if (open === 0) {
        await m.update(
          PracticeSessionEntity,
          { id: sessionId, finishedAt: IsNull() },
          { finishedAt: a.answeredAt },
        );
      }
      return { recorded: true, finished: open === 0 };
    });
  }
}
