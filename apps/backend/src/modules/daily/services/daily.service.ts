import { Injectable } from "@nestjs/common";
import { previousDay, todayInVn } from "@modules/daily/common/vn-date";
import {
  DAILY_DEFAULT_COUNT,
  type DailyCompleteDto,
  type DailyQueryDto,
  type DailyTodayDto,
} from "@modules/daily/dto/daily.dto";
import {
  DAILY_CARDS,
  DAILY_QUESTIONS,
} from "@modules/daily/services/daily.sample";

interface StreakRecord {
  readonly lastDoneDate: string;
  readonly streak: number;
}

/**
 * Bản hợp đồng API: dữ liệu cứng, streak giữ trong RAM (mất khi restart server).
 * TODO(O3a): lưu bộ bài trong ngày + streak vào DB, chọn từ/câu thật.
 */
@Injectable()
export class DailyService {
  private readonly streaks = new Map<string, StreakRecord>();

  getToday(
    userId: string,
    query: DailyQueryDto,
    now: Date = new Date(),
  ): DailyTodayDto {
    const date = todayInVn(now);
    const record = this.streaks.get(userId);
    const done = record?.lastDoneDate === date;
    const alive = done || record?.lastDoneDate === previousDay(date);
    return {
      date,
      words: structuredClone(
        DAILY_CARDS.slice(0, query.words ?? DAILY_DEFAULT_COUNT),
      ),
      questions: structuredClone(
        DAILY_QUESTIONS.slice(0, query.questions ?? DAILY_DEFAULT_COUNT),
      ),
      done,
      streak: alive && record ? record.streak : 0,
    };
  }

  /** Idempotent trong ngày: gọi lại không tăng streak. */
  complete(userId: string, now: Date = new Date()): DailyCompleteDto {
    const date = todayInVn(now);
    const record = this.streaks.get(userId);
    if (record?.lastDoneDate === date) return { streak: record.streak };

    const streak =
      record?.lastDoneDate === previousDay(date) ? record.streak + 1 : 1;
    this.streaks.set(userId, { lastDoneDate: date, streak });
    return { streak };
  }
}
