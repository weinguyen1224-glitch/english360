export interface QuizIntent {
  topic: string;
  count: number;
}

export const QUIZ_COUNT_DEFAULT = 10;
/** Khớp giới hạn sinh câu AI của practice (source = ai). */
export const QUIZ_COUNT_MAX = 15;
export const QUIZ_TOPIC_MAX = 60;

const VERB =
  /(tạo|làm|soạn|ra đề|cho (tôi|mình|em|tớ|tao)|create|make|generate|build|give me|i want|quiz me|test me)/iu;
const NOUN = /(quiz|trắc nghiệm|bài kiểm tra|câu hỏi|questions?|test)/iu;
const COUNT = /(\d{1,3})\s*-?\s*(câu|questions?)/iu;
const TOPIC = /(?:^|\s)(?:về|on|about|chủ đề|topic:?)\s+(.+)$/iu;
const TRAILING = /\s+(nhé|nha|nhá|đi|với|giúp mình|giúp tôi|please|pls)$/iu;

/** Làm sạch topic cho khớp PRACTICE_TOPIC_PATTERN (chữ, số, khoảng trắng, gạch ngang). */
export function cleanTopic(raw: string): string {
  let s = raw.replace(/[^\p{L}\p{N} -]+/gu, " ").replace(/\s+/g, " ").trim();
  while (TRAILING.test(s)) s = s.replace(TRAILING, "").trim();
  return s.slice(0, QUIZ_TOPIC_MAX).trim();
}

export const clampCount = (n: number): number =>
  Math.min(QUIZ_COUNT_MAX, Math.max(1, Math.round(n) || QUIZ_COUNT_DEFAULT));

/**
 * Nhận ý định "tạo quiz" (O6a) bằng regex, chạy được cả khi LLM là mock.
 * Vd "Tạo quiz 10 câu về thì hiện tại hoàn thành", "create a quiz of 5 questions about phrasal verbs".
 * Không có số câu => 10; không có chủ đề => null (không đủ để tạo quiz).
 */
export function parseQuizIntent(text: string): QuizIntent | null {
  const s = text.trim();
  if (!VERB.test(s) || !NOUN.test(s)) return null;
  const topicMatch = TOPIC.exec(s);
  if (!topicMatch) return null;
  const topic = cleanTopic(topicMatch[1]);
  if (!topic) return null;
  const countMatch = COUNT.exec(s);
  return {
    topic,
    count: countMatch ? clampCount(Number(countMatch[1])) : QUIZ_COUNT_DEFAULT,
  };
}
