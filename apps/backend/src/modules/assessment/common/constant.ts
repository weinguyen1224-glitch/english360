export const TEST_SKILLS = [
  "reading",
  "listening",
  "writing",
  "speaking",
] as const;
export type TestSkill = (typeof TEST_SKILLS)[number];

export const CEFR_LEVELS = ["A1", "A2", "B1", "B2", "C1", "C2"] as const;
export type CefrLevel = (typeof CEFR_LEVELS)[number];

export const QUESTION_TYPES = [
  "mcq",
  "fill",
  "tfng",
  "matching",
  "essay",
  "speaking",
] as const;
export type QuestionType = (typeof QUESTION_TYPES)[number];

/** Loại câu có đáp án để chấm tự động (R/L). essay/speaking chấm bằng AI. */
export const OBJECTIVE_TYPES: readonly QuestionType[] = [
  "mcq",
  "fill",
  "tfng",
  "matching",
];

export const TFNG_ANSWERS = [
  "TRUE",
  "FALSE",
  "NOT GIVEN",
  "YES",
  "NO",
] as const;

export const WRITING_TASKS = ["task1", "task2"] as const;
export type WritingTaskType = (typeof WRITING_TASKS)[number];

export const SPEAKING_PARTS = [1, 2, 3] as const;

export const TESTS_PAGE_SIZE_DEFAULT = 20;
export const TESTS_PAGE_SIZE_MAX = 50;

/** grading: đã bấm nộp, đang chấm (giữ chỗ để không chấm 2 lần, không nhận thêm câu trả lời). */
export const ATTEMPT_STATUSES = [
  "in_progress",
  "grading",
  "submitted",
] as const;
export type AttemptStatus = (typeof ATTEMPT_STATUSES)[number];

/** Sau deadline vẫn nhận câu trả lời thêm chừng này giây, bù độ trễ mạng của lần tự lưu cuối. */
export const ATTEMPT_GRACE_SEC = 60;
/** Độ dài tối đa một câu trả lời; essay dài nhất ~1000 từ. */
export const ANSWER_MAX_LENGTH = 10000;
export const ATTEMPTS_PAGE_SIZE_DEFAULT = 20;
export const ATTEMPTS_PAGE_SIZE_MAX = 50;
