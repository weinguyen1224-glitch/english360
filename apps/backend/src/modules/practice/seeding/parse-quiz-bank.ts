import { normalizeAnswer } from "@modules/assessment/common/band";
import { TFNG_ANSWERS } from "@modules/assessment/common/constant";
import {
  PRACTICE_QUESTION_TYPES,
  type PracticeQuestionType,
} from "@modules/practice/common/constant";
import { createHash } from "crypto";
import { seedError } from "@modules/assessment/seeding/seed-error";

export interface BankQuestionSeed {
  /** `ma` ổn định theo vị trí: "bank:<slug>:s<i>:q<j>". */
  code: string;
  type: PracticeQuestionType;
  prompt: string;
  options: string[] | null;
  answer: string[];
  tags: string[];
  contentHash: string;
}

type Obj = Record<string, unknown>;
const isObj = (v: unknown): v is Obj =>
  typeof v === "object" && v !== null && !Array.isArray(v);
const isStrArray = (v: unknown): v is string[] =>
  Array.isArray(v) && v.every((x) => typeof x === "string");

export const bankQuestionCode = (slug: string, s: number, q: number): string =>
  `bank:${slug}:s${s}:q${q}`;

function parseQuestion(
  raw: unknown,
  where: string,
  errors: string[],
): Omit<BankQuestionSeed, "code" | "contentHash"> | null {
  if (!isObj(raw)) {
    errors.push(`${where}: phải là object`);
    return null;
  }
  const type = raw.type as PracticeQuestionType;
  if (!PRACTICE_QUESTION_TYPES.includes(type)) {
    errors.push(`${where}.type phải là ${PRACTICE_QUESTION_TYPES.join("|")}`);
    return null;
  }
  const prompt = typeof raw.prompt === "string" ? raw.prompt.trim() : "";
  if (!prompt) errors.push(`${where}.prompt bắt buộc`);
  const answer = typeof raw.answer === "string" ? [raw.answer] : raw.answer;
  if (
    !isStrArray(answer) ||
    answer.length === 0 ||
    answer.some((a) => !a.trim())
  ) {
    errors.push(`${where}.answer bắt buộc (chuỗi hoặc mảng chuỗi)`);
    return null;
  }
  const tags = raw.tags === undefined ? [] : raw.tags;
  if (!isStrArray(tags)) errors.push(`${where}.tags phải là mảng chuỗi`);
  let options: string[] | null = null;
  if (type === "mcq") {
    if (!isStrArray(raw.options) || raw.options.length < 2) {
      errors.push(`${where}.options cần ít nhất 2 lựa chọn`);
      return null;
    }
    options = raw.options;
    const opts = new Set(options.map(normalizeAnswer));
    if (!answer.every((a) => opts.has(normalizeAnswer(a)))) {
      errors.push(`${where}.answer phải nằm trong options`);
    }
  }
  if (
    type === "tfng" &&
    !answer.every((a) =>
      (TFNG_ANSWERS as readonly string[]).includes(a.trim().toUpperCase()),
    )
  ) {
    errors.push(`${where}.answer tfng phải là ${TFNG_ANSWERS.join("/")}`);
  }
  return {
    type,
    prompt,
    options,
    answer: answer.map((a) => a.trim()),
    tags: isStrArray(tags) ? tags : [],
  };
}

/**
 * Đọc một file ngân hàng câu luyện (cùng khung với file đề: slug + sections[].questions[]).
 * Ném lỗi liệt kê mọi chỗ sai, để seed không ghi nửa chừng.
 */
export function parseQuizBank(
  raw: unknown,
  source: string,
): BankQuestionSeed[] {
  const errors: string[] = [];
  if (!isObj(raw) || typeof raw.slug !== "string" || !raw.slug.trim()) {
    throw seedError(`${source}: thiếu slug`);
  }
  const slug = raw.slug.trim();
  if (!Array.isArray(raw.sections) || raw.sections.length === 0) {
    throw seedError(`${source}: sections phải là mảng không rỗng`);
  }
  const out: BankQuestionSeed[] = [];
  raw.sections.forEach((section: unknown, si) => {
    const qs = isObj(section) ? section.questions : undefined;
    if (!Array.isArray(qs)) {
      errors.push(`sections[${si}].questions phải là mảng`);
      return;
    }
    qs.forEach((q: unknown, qi) => {
      const parsed = parseQuestion(
        q,
        `sections[${si}].questions[${qi}]`,
        errors,
      );
      if (!parsed) return;
      out.push({
        ...parsed,
        code: bankQuestionCode(slug, si + 1, qi + 1),
        contentHash: createHash("sha256")
          .update(
            JSON.stringify([
              parsed.type,
              parsed.prompt,
              parsed.options,
              parsed.answer,
            ]),
          )
          .digest("hex"),
      });
    });
  });
  if (errors.length > 0) {
    throw seedError(`${source} không hợp lệ:\n  - ${errors.join("\n  - ")}`);
  }
  return out;
}
