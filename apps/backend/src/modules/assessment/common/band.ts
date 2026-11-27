import type { CefrLevel, TestSkill } from "@modules/assessment/common/constant";

/** Số câu của một bài IELTS Reading/Listening thật; đề ngắn hơn được quy về thang 40. */
export const IELTS_RAW_MAX = 40;

/** [điểm thô tối thiểu, band]. Bảng quy đổi công bố của IELTS (Academic), sắp giảm dần. */
type BandRow = readonly [minRaw: number, band: number];

const LISTENING_TABLE: readonly BandRow[] = [
  [39, 9],
  [37, 8.5],
  [35, 8],
  [32, 7.5],
  [30, 7],
  [26, 6.5],
  [23, 6],
  [18, 5.5],
  [16, 5],
  [13, 4.5],
  [10, 4],
  [8, 3.5],
  [6, 3],
  [4, 2.5],
];

const ACADEMIC_READING_TABLE: readonly BandRow[] = [
  [39, 9],
  [37, 8.5],
  [35, 8],
  [33, 7.5],
  [30, 7],
  [27, 6.5],
  [23, 6],
  [19, 5.5],
  [15, 5],
  [13, 4.5],
  [10, 4],
  [8, 3.5],
  [6, 3],
  [4, 2.5],
];

/** Dưới 4 câu bảng chính thức không công bố; quy ước 3 → 2.0, 2 → 1.5, 1 → 1.0, 0 → 0. */
const BELOW_TABLE: Record<number, number> = { 3: 2, 2: 1.5, 1: 1, 0: 0 };

export type ObjectiveSkill = Extract<TestSkill, "reading" | "listening">;

/**
 * Điểm thô sang band. Đề không đủ 40 câu thì quy về thang 40 trước (làm tròn gần nhất),
 * vd 6/8 câu → 30/40 → 7.0. total = 0 thì không có band.
 */
export function rawToBand(
  skill: ObjectiveSkill,
  raw: number,
  total: number,
): number | null {
  if (total <= 0) return null;
  const clamped = Math.min(Math.max(raw, 0), total);
  const scaled = Math.round((clamped * IELTS_RAW_MAX) / total);
  const table =
    skill === "listening" ? LISTENING_TABLE : ACADEMIC_READING_TABLE;
  const row = table.find(([minRaw]) => scaled >= minRaw);
  return row ? row[1] : BELOW_TABLE[scaled];
}

/** Band sang CEFR theo bảng đối chiếu của Cambridge: 7.0–8.0 là C1, 5.5–6.5 là B2... */
export function bandToCefr(band: number): CefrLevel {
  if (band >= 8.5) return "C2";
  if (band >= 7) return "C1";
  if (band >= 5.5) return "B2";
  if (band >= 4) return "B1";
  if (band >= 3) return "A2";
  return "A1";
}

/** Làm tròn band về bội số 0.5 gần nhất (x.25 → x.5, x.75 → x+1), như IELTS. */
export const roundBand = (x: number): number => Math.floor(x * 2 + 0.5) / 2;

/** Writing: Task 2 nặng gấp đôi Task 1. Chỉ có một task thì lấy band task đó. */
export function writingBand(
  task1: number | null,
  task2: number | null,
): number | null {
  if (task1 === null && task2 === null) return null;
  if (task1 === null) return task2;
  if (task2 === null) return task1;
  return roundBand((task1 + 2 * task2) / 3);
}

/** So đáp án: không phân biệt hoa thường, bỏ khoảng trắng đầu cuối và khoảng trắng thừa. */
export const normalizeAnswer = (s: string): string =>
  s.trim().replace(/\s+/g, " ").toLowerCase();

export function isCorrect(
  value: string | null,
  accepted: readonly string[],
): boolean {
  if (value === null) return false;
  const v = normalizeAnswer(value);
  return v !== "" && accepted.some((a) => normalizeAnswer(a) === v);
}
