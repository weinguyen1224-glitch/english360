/** Nguồn câu của một phiên luyện (H4). */
export const PRACTICE_SOURCES = ["bank", "weak", "ai"] as const;
export type PracticeSource = (typeof PRACTICE_SOURCES)[number];

/** Câu luyện từ đâu ra: ngân hàng seed (quiz-bank.json) hay AI sinh. */
export const PRACTICE_ORIGINS = ["bank", "ai"] as const;
export type PracticeOrigin = (typeof PRACTICE_ORIGINS)[number];

/** Loại câu luyện: tự đứng được, không cần passage. */
export const PRACTICE_QUESTION_TYPES = ["mcq", "fill", "tfng"] as const;
export type PracticeQuestionType = (typeof PRACTICE_QUESTION_TYPES)[number];
/** AI chỉ sinh mcq/fill: tfng cần passage. */
export const AI_QUESTION_TYPES = ["mcq", "fill"] as const;

export const PRACTICE_COUNT_MAX = 30;
export const PRACTICE_SECONDS_MIN = 5;
export const PRACTICE_SECONDS_MAX = 300;
/** Bù độ trễ mạng khi chấm "hết giờ". */
export const PRACTICE_GRACE_SEC = 3;
export const PRACTICE_TOPIC_MAX = 60;
/** Chủ đề: chữ (cả tiếng Việt), số, khoảng trắng, gạch ngang. Chặn ký tự lạ đưa vào prompt LLM. */
export const PRACTICE_TOPIC_PATTERN = /^[\p{L}\p{N} -]+$/u;
export const PRACTICE_VALUE_MAX = 500;
