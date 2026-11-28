import type { TestSkill } from "@modules/assessment/common/constant";

/** Khoá ngắn của từng kỹ năng trong response, theo đặc tả H6. */
export const SKILL_KEY = {
  reading: "R",
  listening: "L",
  writing: "W",
  speaking: "S",
} as const satisfies Record<TestSkill, string>;
export type SkillKey = (typeof SKILL_KEY)[TestSkill];

/** weakTags: chỉ tính tag có từ 5 câu trở lên, lấy 5 tag có độ chính xác thấp nhất. */
export const WEAK_TAG_MIN_COUNT = 5;
export const WEAK_TAG_LIMIT = 5;
/** Tag chung gắn cho mọi câu của một nguồn (vd "quiz" trong quiz-bank.json), không nói lên dạng câu. */
export const WEAK_TAG_IGNORED: readonly string[] = ["quiz"];
/**
 * Loại lỗi mà chấm Writing (AI) gán cho từng lỗi. Mỗi loại thành một tag "writing-<loại>" trong
 * weakTags; mỗi bài đã chấm tính 1 lượt, "đúng" khi bài không mắc lỗi loại đó.
 */
export const WRITING_ERROR_TYPES = [
  "grammar",
  "vocabulary",
  "spelling",
  "punctuation",
  "coherence",
  "task",
] as const;
export const WRITING_TAG_PREFIX = "writing-";
/** Số bài gần nhất đưa vào history (biểu đồ band theo thời gian). */
export const HISTORY_LIMIT = 100;

export interface HistoryRow {
  skill: TestSkill;
  band: number;
  submittedAt: Date;
}

export interface TagRow {
  tag: string;
  total: number;
  correct: number;
}

export interface StatsResult {
  bandBySkill: Record<SkillKey, number | null>;
  history: { date: string; skill: SkillKey; band: number }[];
  weakTags: { tag: string; accuracy: number; count: number }[];
}

/**
 * `history` sắp theo thời gian tăng dần. bandBySkill là band của bài nộp gần nhất mỗi kỹ năng.
 * `tags` đã được lọc (>= WEAK_TAG_MIN_COUNT câu) và sắp tăng dần theo độ chính xác.
 */
export function buildStats(
  history: readonly HistoryRow[],
  tags: readonly TagRow[],
): StatsResult {
  const bandBySkill: Record<SkillKey, number | null> = {
    R: null,
    L: null,
    W: null,
    S: null,
  };
  for (const row of history) bandBySkill[SKILL_KEY[row.skill]] = row.band;
  return {
    bandBySkill,
    history: history.map((r) => ({
      date: r.submittedAt.toISOString(),
      skill: SKILL_KEY[r.skill],
      band: r.band,
    })),
    weakTags: tags.map((r) => ({
      tag: r.tag,
      accuracy: Math.round((r.correct / r.total) * 100) / 100,
      count: r.total,
    })),
  };
}
