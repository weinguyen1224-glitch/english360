export const CEFR_LEVELS = ["A1", "A2", "B1", "B2", "C1", "C2"] as const;
export type Cefr = (typeof CEFR_LEVELS)[number];

export const DECK_COUNT_MIN = 5;
export const DECK_COUNT_MAX = 30;
export const DUE_LIMIT_DEFAULT = 20;
export const DUE_LIMIT_MAX = 100;
export const TOPIC_MAX = 60;
/** Chủ đề: chữ (cả tiếng Việt), số, khoảng trắng, gạch ngang, &. Chặn ký tự lạ đưa vào prompt LLM. */
export const TOPIC_PATTERN = /^[\p{L}\p{N} &-]+$/u;

/** Không truyền topic khi sinh bộ thẻ thì chọn ngẫu nhiên một chủ đề IELTS. */
export const RANDOM_TOPICS = [
  "Environment",
  "Education",
  "Technology",
  "Health",
  "Work",
  "Urban life",
  "Media",
  "Culture",
  "Science",
  "Society",
  "Travel",
  "Food",
  "Sports",
  "Economy",
  "Family",
  "Art",
  "Housing",
  "Shopping",
] as const;
