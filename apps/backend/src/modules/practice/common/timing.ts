import { PRACTICE_GRACE_SEC } from "@modules/practice/common/constant";

export interface AnsweredSlot {
  position: number;
  answeredAt: Date | null;
}

/**
 * Hạn trả lời câu ở `position` (null = phiên không giới hạn giờ). Câu làm lần lượt: câu i bắt đầu
 * khi câu đã trả lời gần nhất trước nó xong; mỗi câu bị bỏ qua ở giữa coi như đã dùng hết giờ của nó.
 * Cộng thêm PRACTICE_GRACE_SEC bù độ trễ mạng.
 */
export function itemDeadline(
  secondsPerQuestion: number | null,
  startedAt: Date,
  slots: readonly AnsweredSlot[],
  position: number,
): Date | null {
  if (secondsPerQuestion === null) return null;
  let lastPos = 0;
  let lastAt = startedAt;
  for (const s of slots) {
    if (s.answeredAt && s.position < position && s.position > lastPos) {
      lastPos = s.position;
      lastAt = s.answeredAt;
    }
  }
  // Câu này cộng các câu bị bỏ qua giữa lastPos và nó, mỗi câu một lượt giờ.
  const turns = position - lastPos;
  return new Date(
    lastAt.getTime() + (turns * secondsPerQuestion + PRACTICE_GRACE_SEC) * 1000,
  );
}
