/** Thang thưởng 15 câu (VND). */
export const PRIZES = [
  200_000, 400_000, 600_000, 1_000_000, 2_000_000, 3_000_000, 6_000_000,
  10_000_000, 14_000_000, 22_000_000, 30_000_000, 40_000_000, 60_000_000,
  85_000_000, 150_000_000,
] as const;
/** Mốc an toàn (index 0-based): câu 5 và câu 10. */
export const SAFE_HAVENS = [4, 9] as const;
export const LIFELINES = ["fifty", "audience", "ai"] as const;
export type Lifeline = (typeof LIFELINES)[number];
export const GAME_STATUSES = ["playing", "lost", "won", "walked"] as const;
export type GameStatus = (typeof GAME_STATUSES)[number];

/** Thua ở câu `index` (chưa trả lời đúng): giữ mốc an toàn cao nhất đã vượt qua. */
export function prizeOnLoss(index: number): number {
  const reached = SAFE_HAVENS.filter((h) => h < index);
  return reached.length ? PRIZES[reached[reached.length - 1]] : 0;
}

/** Dừng cuộc chơi trước câu `index`: giữ tiền câu đã trả lời đúng gần nhất. */
export const prizeOnWalk = (index: number): number =>
  index > 0 ? PRIZES[index - 1] : 0;

type Rand = () => number;

/** 50:50: bỏ 2 phương án sai ngẫu nhiên. */
export function fiftyRemove(
  correct: number,
  rand: Rand = Math.random,
): number[] {
  const wrong = [0, 1, 2, 3].filter((i) => i !== correct);
  wrong.splice(Math.floor(rand() * wrong.length), 1);
  return wrong;
}

/**
 * Hỏi khán giả: % cho 4 phương án, tổng 100. Đáp án đúng 50-75% (câu càng khó càng thấp),
 * phần còn lại chia ngẫu nhiên cho phương án sai còn lại. `removed` = bị 50:50 bỏ (luôn 0%).
 */
export function audiencePercents(
  correct: number,
  difficulty: number,
  removed: number[] = [],
  rand: Rand = Math.random,
): number[] {
  const alive = [0, 1, 2, 3].filter((i) => !removed.includes(i));
  // 73: cộng phần dư làm tròn (≤ 2) vẫn ≤ 75.
  const top =
    73 - Math.round((Math.min(Math.max(difficulty, 1), 15) - 1) * 1.4);
  const correctShare = Math.max(50, top - Math.floor(rand() * 6));
  const weights = alive.map((i) => (i === correct ? 0 : 0.2 + rand()));
  const sum = weights.reduce((a, b) => a + b, 0);
  const out = [0, 0, 0, 0];
  let left = 100 - correctShare;
  alive.forEach((opt, k) => {
    if (opt === correct) return;
    out[opt] = Math.floor(((100 - correctShare) * weights[k]) / sum);
    left -= out[opt];
  });
  out[correct] = correctShare + left;
  return out;
}
