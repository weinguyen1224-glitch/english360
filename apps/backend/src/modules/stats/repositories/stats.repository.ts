import { AttemptEntity } from "@modules/assessment/entities/attempt.entity";
import { TestEntity } from "@modules/assessment/entities/test.entity";
import type { HistoryRow, TagRow } from "@modules/stats/common/build-stats";
import { Injectable } from "@nestjs/common";
import { DataSource } from "typeorm";

/** Chỉ đọc: thống kê tính trực tiếp từ các bài đã nộp (bảng attempt của module assessment). */
@Injectable()
export class StatsRepository {
  constructor(private readonly dataSource: DataSource) {}

  /** `limit` bài nộp gần nhất có band, trả về theo thời gian tăng dần. Gồm cả đề đã gỡ. */
  async findHistory(userId: string, limit: number): Promise<HistoryRow[]> {
    const rows = await this.dataSource
      .createQueryBuilder()
      .select("t.skill", "skill")
      .addSelect("a.band", "band")
      .addSelect('a."submittedAt"', "submittedAt")
      .from(AttemptEntity, "a")
      .innerJoin(TestEntity, "t", "t.id = a.testId")
      // Gồm cả đề đã gỡ (xoá mềm); bài làm bị xoá mềm thì lọc tay bên dưới.
      .withDeleted()
      .where("a.userId = :userId", { userId })
      .andWhere("a.status = 'submitted'")
      .andWhere("a.band IS NOT NULL")
      .andWhere("a.deletedAt IS NULL")
      .orderBy("a.submittedAt", "DESC")
      .limit(limit)
      .getRawMany<{
        skill: HistoryRow["skill"];
        band: number;
        submittedAt: Date;
      }>();
    return rows
      .map((r) => ({
        skill: r.skill,
        band: Number(r.band),
        submittedAt: new Date(r.submittedAt),
      }))
      .reverse();
  }

  /**
   * Độ chính xác theo tag (Question.tags) trên các câu khách quan đã chấm, câu bỏ trống tính sai.
   * Chỉ tag có >= minCount câu; sắp độ chính xác tăng dần, cùng độ chính xác thì tag nhiều câu hơn trước.
   */
  async findWeakTags(
    userId: string,
    minCount: number,
    limit: number,
  ): Promise<TagRow[]> {
    // SQL thuần: query builder không join được hàm trả tập (jsonb_array_elements_text).
    const rows: { tag: string; total: number; correct: number }[] =
      await this.dataSource.query(
        `SELECT tag,
              COUNT(*)::int AS total,
              (COUNT(*) FILTER (WHERE aa.correct))::int AS correct
         FROM attempt_answer aa
         JOIN attempt a ON a.id = aa."attemptId"
         JOIN test_question q ON q.id = aa."questionId"
        CROSS JOIN LATERAL jsonb_array_elements_text(q.tags) AS tag
        WHERE a."userId" = $1
          AND a.status = 'submitted'
          AND a."deletedAt" IS NULL
          AND aa."deletedAt" IS NULL
          AND aa.correct IS NOT NULL
        GROUP BY tag
       HAVING COUNT(*) >= $2
        ORDER BY (COUNT(*) FILTER (WHERE aa.correct))::float / COUNT(*) ASC,
                 COUNT(*) DESC,
                 tag ASC
        LIMIT $3`,
        [userId, minCount, limit],
      );
    return rows.map((r) => ({
      tag: r.tag,
      total: Number(r.total),
      correct: Number(r.correct),
    }));
  }
}
