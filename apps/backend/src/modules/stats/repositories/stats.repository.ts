import { AttemptEntity } from "@modules/assessment/entities/attempt.entity";
import { TestEntity } from "@modules/assessment/entities/test.entity";
import {
  type HistoryRow,
  type TagRow,
  WEAK_TAG_IGNORED,
  WRITING_ERROR_TYPES,
  WRITING_TAG_PREFIX,
} from "@modules/stats/common/build-stats";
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
   * Độ chính xác theo tag trên các câu khách quan đã chấm: câu trong bài thi đã nộp (Question.tags),
   * câu trong phiên luyện quiz (H4), và loại lỗi của bài Writing đã chấm (tag "writing-<loại>", mỗi bài
   * một lượt, đúng khi không mắc lỗi loại đó). Câu bỏ trống/hết giờ tính sai; bỏ tag chung (WEAK_TAG_IGNORED).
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
        `WITH graded AS (
           SELECT q.tags, aa.correct
             FROM attempt_answer aa
             JOIN attempt a ON a.id = aa."attemptId"
             JOIN test_question q ON q.id = aa."questionId"
            WHERE a."userId" = $1
              AND a.status = 'submitted'
              AND a."deletedAt" IS NULL
              AND aa."deletedAt" IS NULL
              AND aa.correct IS NOT NULL
           UNION ALL
           SELECT pq.tags, pi.correct
             FROM practice_item pi
             JOIN practice_session ps ON ps.id = pi."sessionId"
             JOIN practice_question pq ON pq.id = pi."questionId"
            WHERE ps."userId" = $1
              AND ps."deletedAt" IS NULL
              AND pi."deletedAt" IS NULL
              AND pi.correct IS NOT NULL
           UNION ALL
           -- Bài Writing đã chấm: mỗi loại lỗi một lượt, đúng khi bài không có lỗi loại đó.
           SELECT jsonb_build_array($5::text || et.type), NOT EXISTS (
                    SELECT 1 FROM jsonb_array_elements(aa.grading -> 'errors') e
                     WHERE e ->> 'type' = et.type)
             FROM attempt_answer aa
             JOIN attempt a ON a.id = aa."attemptId"
             JOIN test_question q ON q.id = aa."questionId"
            CROSS JOIN unnest($6::text[]) AS et(type)
            WHERE a."userId" = $1
              AND a.status = 'submitted'
              AND a."deletedAt" IS NULL
              AND aa."deletedAt" IS NULL
              AND q.type = 'essay'
              AND jsonb_typeof(aa.grading -> 'errors') = 'array'
         )
         SELECT tag,
                COUNT(*)::int AS total,
                (COUNT(*) FILTER (WHERE g.correct))::int AS correct
           FROM graded g
          CROSS JOIN LATERAL jsonb_array_elements_text(g.tags) AS tag
          WHERE tag <> ALL($4::text[])
          GROUP BY tag
         HAVING COUNT(*) >= $2
          ORDER BY (COUNT(*) FILTER (WHERE g.correct))::float / COUNT(*) ASC,
                   COUNT(*) DESC,
                   tag ASC
          LIMIT $3`,
        [
          userId,
          minCount,
          limit,
          WEAK_TAG_IGNORED,
          WRITING_TAG_PREFIX,
          WRITING_ERROR_TYPES,
        ],
      );
    return rows.map((r) => ({
      tag: r.tag,
      total: Number(r.total),
      correct: Number(r.correct),
    }));
  }
}
