import {
  CEFR_LEVELS,
  type CefrLevel,
  QUESTION_TYPES,
  type QuestionType,
  SPEAKING_PARTS,
  TEST_SKILLS,
  type TestSkill,
  TFNG_ANSWERS,
  WRITING_TASKS,
  type WritingTaskType,
} from "@modules/assessment/common/constant";

export interface QuestionSeed {
  type: QuestionType;
  prompt: string;
  options: string[] | null;
  /** Luôn là mảng các đáp án được chấp nhận; null = câu chưa có đáp án (H3 cho AI tự giải). */
  answer: string[] | null;
  tags: string[];
  taskType: WritingTaskType | null;
  part: number | null;
  prepSec: number | null;
  speakSec: number | null;
}

export interface SectionSeed {
  title: string | null;
  passage: string | null;
  audioUrl: string | null;
  questions: QuestionSeed[];
}

export interface TestSeed {
  slug: string;
  title: string;
  skill: TestSkill;
  level: CefrLevel;
  durationMin: number;
  sections: SectionSeed[];
}

export class TestFileError extends Error {
  constructor(
    readonly source: string,
    readonly problems: string[],
  ) {
    super(`${source} không hợp lệ:\n  - ${problems.join("\n  - ")}`);
    this.name = "TestFileError";
  }
}

type Obj = Record<string, unknown>;

const SLUG_RE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
/** URL tuyệt đối http(s) hoặc đường dẫn trên chính server ("/audio/x.mp3"); chặn javascript:, ftp:… */
const AUDIO_URL_RE = /^(https?:\/\/[^\s]+|\/[^\s]*)$/i;
const isObj = (v: unknown): v is Obj =>
  typeof v === "object" && v !== null && !Array.isArray(v);
const isText = (v: unknown): v is string =>
  typeof v === "string" && v.trim().length > 0;
const isStringArray = (v: unknown): v is string[] =>
  Array.isArray(v) && v.every(isText);
const isPositiveInt = (v: unknown): v is number =>
  Number.isInteger(v) && (v as number) > 0;
const optText = (v: unknown): string | null => (isText(v) ? v.trim() : null);
const isNonNegativeInt = (v: unknown): v is number =>
  Number.isInteger(v) && (v as number) >= 0;
const optInt = (v: unknown): number | null => (isNonNegativeInt(v) ? v : null);
/** Hiển thị giá trị sai trong thông báo lỗi, kể cả object/mảng (không ra "[object Object]"). */
const show = (v: unknown): string =>
  typeof v === "string" ? v : (JSON.stringify(v) ?? "undefined");

/** Kiểm tra 1 file đề theo format mục 8 trong docs/index.html; ném TestFileError gom mọi lỗi. */
export function parseTestFile(raw: unknown, source: string): TestSeed {
  const problems: string[] = [];
  if (!isObj(raw)) {
    throw new TestFileError(source, ["file phải là một JSON object"]);
  }

  if (!isText(raw.slug) || !SLUG_RE.test(raw.slug) || raw.slug.length > 100) {
    problems.push(
      `slug "${show(raw.slug)}" phải là chữ thường, số và dấu gạch ngang, vd "reading-01"`,
    );
  }
  if (!isText(raw.title) || raw.title.length > 255) {
    problems.push("title bắt buộc, tối đa 255 ký tự");
  }
  if (!TEST_SKILLS.includes(raw.skill as TestSkill)) {
    problems.push(
      `skill "${show(raw.skill)}" phải là một trong: ${TEST_SKILLS.join(", ")}`,
    );
  }
  if (!CEFR_LEVELS.includes(raw.level as CefrLevel)) {
    problems.push(
      `level "${show(raw.level)}" phải là một trong: ${CEFR_LEVELS.join(", ")}`,
    );
  }
  if (!isPositiveInt(raw.durationMin) || raw.durationMin > 300) {
    problems.push("durationMin phải là số nguyên phút từ 1 đến 300");
  }

  const rawSections = Array.isArray(raw.sections) ? raw.sections : [];
  if (rawSections.length === 0) {
    problems.push("sections phải có ít nhất 1 phần");
  }
  const sections = rawSections.map((s, i) =>
    parseSection(s, raw.skill as TestSkill, `sections[${i}]`, problems),
  );

  if (problems.length > 0) throw new TestFileError(source, problems);
  return {
    slug: raw.slug as string,
    title: (raw.title as string).trim(),
    skill: raw.skill as TestSkill,
    level: raw.level as CefrLevel,
    durationMin: raw.durationMin as number,
    sections,
  };
}

function parseSection(
  raw: unknown,
  skill: TestSkill,
  at: string,
  problems: string[],
): SectionSeed {
  if (!isObj(raw)) {
    problems.push(`${at}: phải là object`);
    return { title: null, passage: null, audioUrl: null, questions: [] };
  }
  const title = optText(raw.title);
  if (title && title.length > 255) {
    problems.push(`${at}.title dài quá 255 ký tự`);
  }
  const passage = optText(raw.passage);
  if (skill === "reading" && !passage) {
    problems.push(`${at}.passage bắt buộc với đề reading`);
  }
  const audioUrl = optText(raw.audioUrl);
  if (skill === "listening" && !audioUrl) {
    problems.push(`${at}.audioUrl bắt buộc với đề listening`);
  }
  if (audioUrl && (audioUrl.length > 1000 || !AUDIO_URL_RE.test(audioUrl))) {
    problems.push(
      `${at}.audioUrl phải bắt đầu bằng https://, http:// hoặc / (tối đa 1000 ký tự)`,
    );
  }
  const rawQuestions = Array.isArray(raw.questions) ? raw.questions : [];
  if (rawQuestions.length === 0) {
    problems.push(`${at}.questions phải có ít nhất 1 câu`);
  }
  return {
    title,
    passage,
    audioUrl,
    questions: rawQuestions.map((q, j) =>
      parseQuestion(q, `${at}.questions[${j}]`, problems),
    ),
  };
}

function parseQuestion(
  raw: unknown,
  at: string,
  problems: string[],
): QuestionSeed {
  const empty: QuestionSeed = {
    type: "fill",
    prompt: "",
    options: null,
    answer: null,
    tags: [],
    taskType: null,
    part: null,
    prepSec: null,
    speakSec: null,
  };
  if (!isObj(raw)) {
    problems.push(`${at}: phải là object`);
    return empty;
  }
  const type = raw.type as QuestionType;
  if (!QUESTION_TYPES.includes(type)) {
    problems.push(
      `${at}: type "${show(raw.type)}" phải là một trong: ${QUESTION_TYPES.join(", ")}`,
    );
    return empty;
  }
  const before = problems.length;
  if (!isText(raw.prompt))
    problems.push(`${at}.prompt bắt buộc, không được rỗng`);
  if (raw.tags !== undefined && !isStringArray(raw.tags)) {
    problems.push(`${at}.tags phải là mảng chuỗi`);
  }

  const options = parseOptions(raw, type, at, problems);
  const answer = parseAnswer(raw, type, options, at, problems);

  const taskType = WRITING_TASKS.includes(raw.taskType as WritingTaskType)
    ? (raw.taskType as WritingTaskType)
    : null;
  if (type === "essay" && !taskType) {
    problems.push(`${at}.taskType phải là "task1" hoặc "task2"`);
  }
  const part = SPEAKING_PARTS.includes(raw.part as 1 | 2 | 3)
    ? (raw.part as number)
    : null;
  if (type === "speaking" && part === null) {
    problems.push(`${at}.part phải là 1, 2 hoặc 3`);
  }
  /** prepSec = 0 là hợp lệ: Part 1/3 không có thời gian chuẩn bị. */
  const secRules = [
    ["prepSec", isNonNegativeInt, "số nguyên giây, từ 0 trở lên"],
    ["speakSec", isPositiveInt, "số nguyên giây lớn hơn 0"],
  ] as const;
  for (const [key, isValid, rule] of secRules) {
    const v = raw[key];
    if (type === "speaking" && v !== undefined && v !== null && !isValid(v)) {
      problems.push(`${at}.${key} phải là ${rule}`);
    }
  }

  if (problems.length > before) return empty;
  return {
    type,
    prompt: (raw.prompt as string).trim(),
    options,
    answer,
    tags: isStringArray(raw.tags) ? raw.tags.map((t) => t.trim()) : [],
    taskType: type === "essay" ? taskType : null,
    part: type === "speaking" ? part : null,
    prepSec: type === "speaking" ? optInt(raw.prepSec) : null,
    speakSec: type === "speaking" ? optInt(raw.speakSec) : null,
  };
}

function parseOptions(
  raw: Obj,
  type: QuestionType,
  at: string,
  problems: string[],
): string[] | null {
  const needsOptions = type === "mcq" || type === "matching";
  if (raw.options === undefined || raw.options === null) {
    if (needsOptions)
      problems.push(`${at}.options bắt buộc với ${type} (ít nhất 2 lựa chọn)`);
    return null;
  }
  if (!isStringArray(raw.options) || (needsOptions && raw.options.length < 2)) {
    problems.push(
      `${at}.options phải là mảng chuỗi${needsOptions ? ", ít nhất 2 lựa chọn" : ""}`,
    );
    return null;
  }
  return raw.options.map((o) => o.trim());
}

function parseAnswer(
  raw: Obj,
  type: QuestionType,
  options: string[] | null,
  at: string,
  problems: string[],
): string[] | null {
  if (raw.answer === undefined || raw.answer === null) return null;
  if (type === "essay" || type === "speaking") {
    problems.push(
      `${at}.answer: câu ${type} không có đáp án, hãy bỏ field này`,
    );
    return null;
  }
  const list = typeof raw.answer === "string" ? [raw.answer] : raw.answer;
  if (!isStringArray(list) || list.length === 0) {
    problems.push(`${at}.answer phải là chuỗi hoặc mảng chuỗi không rỗng`);
    return null;
  }
  const answer = list.map((a) => a.trim());

  if (type === "tfng") {
    const upper = answer.map((a) => a.toUpperCase());
    if (!upper.every((a) => (TFNG_ANSWERS as readonly string[]).includes(a))) {
      problems.push(
        `${at}.answer phải là TRUE/FALSE/NOT GIVEN (hoặc YES/NO/NOT GIVEN)`,
      );
      return null;
    }
    return upper;
  }
  if (options && (type === "mcq" || type === "matching")) {
    const missing = answer.filter((a) => !options.includes(a));
    if (missing.length > 0) {
      problems.push(
        `${at}.answer "${missing.join(", ")}" không có trong options`,
      );
      return null;
    }
  }
  return answer;
}
