import {
  bandToCefr,
  isCorrect,
  rawToBand,
  roundBand,
  writingBand,
} from "@modules/assessment/common/band";
import {
  type CefrLevel,
  OBJECTIVE_TYPES,
} from "@modules/assessment/common/constant";
import type { QuestionEntity } from "@modules/assessment/entities/question.entity";
import type { TestEntity } from "@modules/assessment/entities/test.entity";

/** Câu hỏi của đề theo thứ tự section rồi câu hỏi. */
export function orderedQuestions(test: TestEntity): QuestionEntity[] {
  return [...(test.sections ?? [])]
    .sort((a, b) => a.position - b.position)
    .flatMap((s) =>
      [...(s.questions ?? [])].sort((a, b) => a.position - b.position),
    );
}

/** Câu tính điểm tự động: loại khách quan và đã có đáp án (câu chưa có đáp án không tính, theo H3). */
export const isScorable = (q: QuestionEntity): boolean =>
  OBJECTIVE_TYPES.includes(q.type) &&
  Array.isArray(q.answer) &&
  q.answer.length > 0;

export interface ObjectiveScore {
  /** null với câu không chấm tự động. */
  correct: ReadonlyMap<string, boolean | null>;
  raw: number;
  total: number;
}

export function scoreObjective(
  questions: readonly QuestionEntity[],
  values: ReadonlyMap<string, string | null>,
): ObjectiveScore {
  const correct = new Map<string, boolean | null>();
  let raw = 0;
  let total = 0;
  for (const q of questions) {
    if (!isScorable(q)) {
      correct.set(q.id, null);
      continue;
    }
    const ok = isCorrect(values.get(q.id) ?? null, q.answer ?? []);
    correct.set(q.id, ok);
    total += 1;
    if (ok) raw += 1;
  }
  return { correct, raw, total };
}

export interface BandResult {
  band: number | null;
  cefr: CefrLevel | null;
}

const withCefr = (band: number | null): BandResult => ({
  band,
  cefr: band === null ? null : bandToCefr(band),
});

export function objectiveBand(
  skill: "reading" | "listening",
  raw: number,
  total: number,
): BandResult {
  return withCefr(rawToBand(skill, raw, total));
}

/**
 * Writing: band từng task là overall do AI chấm (bài bỏ trống/quá ngắn tính 0).
 * Nhiều bài cùng một task thì lấy trung bình. Task 2 nặng gấp đôi Task 1.
 */
export function writingResult(
  essays: readonly { taskType: string | null; band: number }[],
): BandResult {
  const avg = (task: string): number | null => {
    const bands = essays.filter((e) => e.taskType === task).map((e) => e.band);
    return bands.length === 0
      ? null
      : roundBand(bands.reduce((a, b) => a + b, 0) / bands.length);
  };
  return withCefr(writingBand(avg("task1"), avg("task2")));
}

/** Speaking: trung bình overall của mọi câu speaking; câu chưa ghi âm/chưa chấm được tính 0. */
export function speakingResult(bands: readonly (number | null)[]): BandResult {
  if (bands.length === 0) return withCefr(null);
  const sum = bands.reduce<number>((a, b) => a + (b ?? 0), 0);
  return withCefr(roundBand(sum / bands.length));
}
