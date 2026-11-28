import { BaseRepository } from "@common/repositories/base-repository";
import type {
  DailyCardDto,
  DailyQuestionDto,
  DailyQuestionType,
} from "@modules/daily/dto/daily.dto";
import { DailyEntity } from "@modules/daily/entities/daily.entity";
import { Injectable } from "@nestjs/common";
import { InjectRepository } from "@nestjs/typeorm";
import { DataSource, Repository } from "typeorm";

@Injectable()
export class DailyRepository extends BaseRepository<DailyEntity> {
  constructor(
    @InjectRepository(DailyEntity)
    protected readonly dailyRepository: Repository<DailyEntity>,
    protected readonly dataSource: DataSource,
  ) {
    super(dailyRepository, dataSource);
  }

  findDay(userId: string, date: string): Promise<DailyEntity | null> {
    return this.dailyRepository.findOneBy({ userId, date });
  }

  /** Tạo bài trong ngày nếu chưa có (2 request song song không tạo trùng), trả bản đang lưu. */
  async createIfAbsent(
    userId: string,
    date: string,
    words: DailyCardDto[],
    questions: DailyQuestionDto[],
  ): Promise<DailyEntity> {
    await this.dailyRepository
      .createQueryBuilder()
      .insert()
      .values({ ma: `${userId}:${date}`, userId, date, words, questions })
      .orIgnore()
      .execute();
    return this.dailyRepository.findOneByOrFail({ userId, date });
  }

  /** Đánh dấu hoàn thành; false nếu đã hoàn thành trước đó (request song song). */
  async markDone(id: string, streak: number): Promise<boolean> {
    const res = await this.dailyRepository.update(
      { id, done: false },
      { done: true, streak },
    );
    return (res.affected ?? 0) > 0;
  }

  /**
   * Câu luyện ngẫu nhiên trong ngân hàng (practice_question, origin = bank), kèm đáp án.
   * ponytail: đọc thẳng bảng của module practice; nên thành một method export của PracticeService
   * (ưu tiên weakTags H6) khi module đó mở API cho module khác.
   */
  async pickBankQuestions(count: number): Promise<DailyQuestionDto[]> {
    if (count <= 0) return [];
    const rows: {
      id: string;
      type: DailyQuestionType;
      prompt: string;
      options: string[] | null;
      answer: string[];
      tags: string[];
      explanation: string | null;
    }[] = await this.dataSource.query(
      `SELECT id, type, prompt, options, answer, tags,
              COALESCE(explanations->>'vi', explanations->>'en') AS explanation
         FROM practice_question
        WHERE origin = 'bank' AND "deletedAt" IS NULL
        ORDER BY random()
        LIMIT $1`,
      [count],
    );
    return rows.map(({ options, explanation, ...q }) => ({
      ...q,
      ...(options ? { options } : {}),
      ...(explanation ? { explanation } : {}),
    }));
  }
}
