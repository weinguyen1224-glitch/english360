import type { AttemptExplainLang } from "@modules/assessment/dto/attempt.dto";
import type {
  PracticeItemDto,
  PracticeScoreDto,
  PracticeSessionDto,
} from "@modules/practice/dto/practice.dto";
import type { PracticeItemEntity } from "@modules/practice/entities/practice-item.entity";
import type { PracticeSessionEntity } from "@modules/practice/entities/practice-session.entity";

type ItemState = Pick<PracticeItemEntity, "answeredAt" | "correct">;

export const scoreOf = (items: readonly ItemState[]): PracticeScoreDto => ({
  correct: items.filter((i) => i.answeredAt && i.correct).length,
  answered: items.filter((i) => i.answeredAt).length,
  total: items.length,
});

/** Câu chưa trả lời: không có value/correct/answer (không lộ đáp án). */
export function toItemDto(item: PracticeItemEntity): PracticeItemDto {
  const q = item.question;
  const answered = item.answeredAt !== null;
  return {
    questionId: item.questionId,
    position: item.position,
    type: q.type,
    prompt: q.prompt,
    options: q.options,
    tags: q.tags,
    value: answered ? item.value : null,
    correct: answered ? item.correct : null,
    timedOut: answered && item.timedOut,
    answer: answered ? q.answer : null,
    answeredAt: item.answeredAt,
    hintLevel: item.hintLevel ?? null,
  };
}

export function toSessionDto(s: PracticeSessionEntity): PracticeSessionDto {
  const items = [...s.items].sort((a, b) => a.position - b.position);
  return {
    id: s.id,
    source: s.source,
    topic: s.topic,
    secondsPerQuestion: s.secondsPerQuestion,
    explainLang: s.explainLang as AttemptExplainLang,
    focusTags: s.focusTags,
    retryOfId: s.retryOfId,
    startedAt: s.startedAt,
    finishedAt: s.finishedAt,
    score: scoreOf(items),
    items: items.map(toItemDto),
  };
}
