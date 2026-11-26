/**
 * Map điểm Azure Pronunciation Assessment (0–100) sang band IELTS Pronunciation.
 * ponytail: ngưỡng ước lượng tay; có dữ liệu giám khảo chấm thì hiệu chỉnh lại bảng (D6).
 */
export type SpeakingMode = "strict" | "casual";

export interface PronScores {
  accuracy: number;
  fluency: number;
  /** null khi Azure không trả ProsodyScore. */
  prosody: number | null;
  completeness: number;
}

const TABLE: [min: number, band: number][] = [
  [95, 9],
  [90, 8.5],
  [85, 8],
  [80, 7.5],
  [75, 7],
  [70, 6.5],
  [65, 6],
  [58, 5.5],
  [50, 5],
  [42, 4.5],
  [35, 4],
  [25, 3.5],
  [15, 3],
  [5, 2.5],
];

export const scoreToBand = (score: number): number =>
  TABLE.find(([min]) => score >= min)?.[1] ?? 2;

/** strict: chuẩn, nặng accuracy + ngữ điệu. casual: nghe hiểu được là chính, nặng độ trôi chảy. */
export function pronunciationScore(p: PronScores, mode: SpeakingMode): number {
  return mode === "strict"
    ? 0.6 * p.accuracy + 0.4 * (p.prosody ?? p.fluency)
    : 0.3 * p.accuracy + 0.7 * p.fluency;
}
