/** Trạng thái SRS của một thẻ với một người dùng. interval tính bằng ngày. */
export interface Sm2State {
  repetitions: number;
  interval: number;
  easiness: number;
}

export const SM2_INITIAL: Sm2State = {
  repetitions: 0,
  interval: 0,
  easiness: 2.5,
};

const DAY_MS = 86_400_000;

/**
 * SM-2 gốc (SuperMemo 2). grade 0..5; < 3 là quên: học lại từ đầu, ôn lại sau 1 ngày.
 * Easiness cập nhật mọi lần, không xuống dưới 1.3.
 */
export function sm2(
  prev: Sm2State,
  grade: number,
  now: Date = new Date(),
): Sm2State & { nextReviewAt: Date } {
  const q = Math.max(0, Math.min(5, Math.round(grade)));
  const easiness = Math.max(
    1.3,
    prev.easiness + 0.1 - (5 - q) * (0.08 + (5 - q) * 0.02),
  );
  let repetitions = 0;
  let interval = 1;
  if (q >= 3) {
    repetitions = prev.repetitions + 1;
    interval =
      prev.repetitions === 0
        ? 1
        : prev.repetitions === 1
          ? 6
          : Math.round(prev.interval * prev.easiness);
  }
  return {
    repetitions,
    interval,
    easiness: Math.round(easiness * 100) / 100,
    nextReviewAt: new Date(now.getTime() + interval * DAY_MS),
  };
}
