import { BaseRepository } from "@common/repositories/base-repository";
import type { CleanQuestion } from "@modules/practice/common/quiz-generation";
import { PracticeQuestionEntity } from "@modules/practice/entities/practice-question.entity";
import { WEAK_TAG_IGNORED } from "@modules/stats/common/build-stats";
import { Injectable } from "@nestjs/common";
import { InjectRepository } from "@nestjs/typeorm";
import { randomUUID } from "crypto";
import { DataSource, In, Repository } from "typeorm";

export interface TopicRow {
  tag: string;
  count: number;
}

@Injectable()
export class PracticeQuestionRepository extends BaseRepository<PracticeQuestionEntity> {
  constructor(
    @InjectRepository(PracticeQuestionEntity)
    protected readonly questionRepository: Repository<PracticeQuestionEntity>,
    protected readonly dataSource: DataSource,
  ) {
    super(questionRepository, dataSource);
  }

  /** Các tag của ngân hàng câu (trừ tag chung như "quiz"), nhiều câu trước. */
  async findTopics(): Promise<TopicRow[]> {
    const rows: { tag: string; count: number }[] = await this.dataSource.query(
      `SELECT tag, COUNT(*)::int AS count
         FROM practice_question q
        CROSS JOIN LATERAL jsonb_array_elements_text(q.tags) AS tag
        WHERE q.origin = 'bank' AND q."deletedAt" IS NULL
          AND tag <> ALL($1::text[])
        GROUP BY tag
        ORDER BY count DESC, tag ASC`,
      [WEAK_TAG_IGNORED],
    );
    return rows.map((r) => ({ tag: r.tag, count: Number(r.count) }));
  }

  /**
   * Lấy ngẫu nhiên tối đa `limit` câu ngân hàng (có một trong `tags` nếu truyền), ưu tiên câu
   * người dùng ít gặp nhất. Trả id theo thứ tự đã chọn.
   */
  async pickBankIds(
    userId: string,
    limit: number,
    tags: readonly string[] | null,
    excludeIds: readonly string[] = [],
  ): Promise<string[]> {
    if (limit <= 0) return [];
    const rows: { id: string }[] = await this.dataSource.query(
      `SELECT q.id
         FROM practice_question q
         LEFT JOIN LATERAL (
              SELECT COUNT(*) AS seen
                FROM practice_item i
                JOIN practice_session s ON s.id = i."sessionId"
               WHERE s."userId" = $1 AND i."questionId" = q.id
         ) h ON true
        WHERE q.origin = 'bank' AND q."deletedAt" IS NULL
          AND ($2::text[] IS NULL OR q.tags ?| $2::text[])
          AND q.id <> ALL($3::uuid[])
        ORDER BY h.seen ASC, random()
        LIMIT $4`,
      [userId, tags, excludeIds, limit],
    );
    return rows.map((r) => r.id);
  }

  /** Các câu theo id, giữ đúng thứ tự `ids`. */
  async findByIds(ids: readonly string[]): Promise<PracticeQuestionEntity[]> {
    if (ids.length === 0) return [];
    const rows = await this.questionRepository.find({
      where: { id: In([...ids]) },
      withDeleted: true,
    });
    const byId = new Map(rows.map((r) => [r.id, r]));
    return ids.flatMap((id) => byId.get(id) ?? []);
  }

  /** Lưu câu AI sinh (kèm lời giải thích nếu có) và trả id theo thứ tự. */
  async saveGenerated(
    userId: string,
    topic: string | null,
    lang: string,
    questions: readonly CleanQuestion[],
  ): Promise<string[]> {
    const rows = questions.map((q) =>
      this.questionRepository.create({
        ma: `ai:${randomUUID()}`,
        origin: "ai",
        type: q.type,
        prompt: q.prompt,
        options: q.options,
        answer: q.answer,
        tags: q.tags,
        explanations: q.explanation ? { [lang]: q.explanation } : {},
        contentHash: null,
        topic,
        createdById: userId,
      }),
    );
    const saved = await this.questionRepository.save(rows);
    return saved.map((r) => r.id);
  }

  /** Ghi thêm lời giải thích một ngôn ngữ, giữ các ngôn ngữ khác. */
  async setExplanation(id: string, lang: string, text: string): Promise<void> {
    await this.dataSource.query(
      `UPDATE practice_question
          SET explanations = explanations || jsonb_build_object($2::text, $3::text)
        WHERE id = $1`,
      [id, lang, text],
    );
  }
}
