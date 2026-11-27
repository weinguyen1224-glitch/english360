import {
  buildStats,
  HISTORY_LIMIT,
  WEAK_TAG_LIMIT,
  WEAK_TAG_MIN_COUNT,
} from "@modules/stats/common/build-stats";
import type { StatsMeDto } from "@modules/stats/dto/stats.dto";
import { StatsRepository } from "@modules/stats/repositories/stats.repository";
import { AttemptService } from "@modules/assessment/services/attempt.service";
import { Injectable } from "@nestjs/common";

/** Thống kê điểm yếu (H6), tính từ các bài đã nộp ở H2. */
@Injectable()
export class StatsService {
  constructor(
    private readonly statsRepository: StatsRepository,
    private readonly attemptService: AttemptService,
  ) {}

  async getMe(userId: string): Promise<StatsMeDto> {
    // Bài R/L hết giờ mà chưa nộp thì nộp trước, để band và điểm yếu không bị thiếu.
    await this.attemptService.submitOverdueObjective(userId);
    const [history, tags] = await Promise.all([
      this.statsRepository.findHistory(userId, HISTORY_LIMIT),
      this.statsRepository.findWeakTags(
        userId,
        WEAK_TAG_MIN_COUNT,
        WEAK_TAG_LIMIT,
      ),
    ]);
    return buildStats(history, tags);
  }
}
