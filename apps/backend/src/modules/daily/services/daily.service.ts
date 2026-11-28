import { previousDay, todayInVn } from "@modules/daily/common/vn-date";
import {
  DAILY_DEFAULT_COUNT,
  type DailyCompleteDto,
  type DailyQueryDto,
  type DailyTodayDto,
} from "@modules/daily/dto/daily.dto";
import type { DailyEntity } from "@modules/daily/entities/daily.entity";
import { DailyRepository } from "@modules/daily/repositories/daily.repository";
import { VocabService } from "@modules/vocab/services/vocab.service";
import { Injectable } from "@nestjs/common";

/**
 * Bài học hằng ngày: lần gọi đầu trong ngày chọn bộ từ + câu và lưu lại; các lần sau trả đúng bộ đó.
 * ponytail: số lượng chốt theo lần gọi đầu; gọi lại với số lớn hơn không bù thêm.
 */
@Injectable()
export class DailyService {
  constructor(
    private readonly dailyRepository: DailyRepository,
    private readonly vocabService: VocabService,
  ) {}

  async getToday(
    userId: string,
    query: DailyQueryDto,
    now: Date = new Date(),
  ): Promise<DailyTodayDto> {
    const date = todayInVn(now);
    const words = query.words ?? DAILY_DEFAULT_COUNT;
    const questions = query.questions ?? DAILY_DEFAULT_COUNT;
    const day = await this.ensureDay(userId, date, words, questions);
    return {
      date,
      words: day.words.slice(0, words),
      questions: day.questions.slice(0, questions),
      done: day.done,
      streak: day.done ? day.streak : await this.yesterdayStreak(userId, date),
    };
  }

  /** Idempotent trong ngày: gọi lại không tăng streak. */
  async complete(
    userId: string,
    now: Date = new Date(),
  ): Promise<DailyCompleteDto> {
    const date = todayInVn(now);
    const day = await this.ensureDay(
      userId,
      date,
      DAILY_DEFAULT_COUNT,
      DAILY_DEFAULT_COUNT,
    );
    if (day.done) return { streak: day.streak };
    const streak = (await this.yesterdayStreak(userId, date)) + 1;
    if (await this.dailyRepository.markDone(day.id, streak)) return { streak };
    // Request song song đã hoàn thành trước: trả streak nó đã ghi.
    const saved = await this.dailyRepository.findDay(userId, date);
    return { streak: saved?.streak ?? streak };
  }

  private async ensureDay(
    userId: string,
    date: string,
    words: number,
    questions: number,
  ): Promise<DailyEntity> {
    const found = await this.dailyRepository.findDay(userId, date);
    if (found) return found;
    const [fresh, qs] = await Promise.all([
      this.vocabService.pickNew(userId, words),
      this.dailyRepository.pickBankQuestions(questions),
    ]);
    // Ôn hết thẻ mới thì bù bằng thẻ bất kỳ (có thể lặp với thẻ đã ôn).
    const cards =
      fresh.length < words
        ? [
            ...fresh,
            ...(await this.vocabService.pickAny(userId, words)).filter(
              (c) => !fresh.some((f) => f.id === c.id),
            ),
          ].slice(0, words)
        : fresh;
    return this.dailyRepository.createIfAbsent(userId, date, cards, qs);
  }

  /** Streak còn sống nếu hôm qua đã hoàn thành, không thì 0. */
  private async yesterdayStreak(userId: string, date: string): Promise<number> {
    const prev = await this.dailyRepository.findDay(userId, previousDay(date));
    return prev?.done ? prev.streak : 0;
  }
}
