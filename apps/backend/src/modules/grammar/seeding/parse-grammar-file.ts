import { seedError } from "@modules/assessment/seeding/seed-error";

export interface GrammarSeed {
  slug: string;
  title: string;
  group: string;
  formula: string;
  usage: string;
  examples: string[];
  commonMistakes: string[];
  suggestedQuestions: string[];
}

export const GRAMMAR_SUGGESTED_QUESTIONS = 3;
const SLUG = /^[a-z0-9]+(-[a-z0-9]+)*$/;

type Obj = Record<string, unknown>;
const isObj = (v: unknown): v is Obj =>
  typeof v === "object" && v !== null && !Array.isArray(v);
const isStrList = (v: unknown): v is string[] =>
  Array.isArray(v) && v.every((x) => typeof x === "string" && x.trim() !== "");

function parseItem(
  raw: unknown,
  where: string,
  errors: string[],
): GrammarSeed | null {
  if (!isObj(raw)) {
    errors.push(`${where}: phải là object`);
    return null;
  }
  const text = (key: string): string => {
    const v = raw[key];
    if (typeof v !== "string" || !v.trim())
      errors.push(`${where}.${key} bắt buộc`);
    return typeof v === "string" ? v.trim() : "";
  };
  const list = (key: string): string[] => {
    const v = raw[key];
    if (!isStrList(v) || v.length === 0) {
      errors.push(`${where}.${key} phải là mảng chuỗi không rỗng`);
      return [];
    }
    return v.map((s) => s.trim());
  };
  const slug = text("slug");
  if (slug && !SLUG.test(slug))
    errors.push(`${where}.slug "${slug}" phải dạng kebab-case`);
  const item: GrammarSeed = {
    slug,
    title: text("title"),
    group: text("group"),
    formula: text("formula"),
    usage: text("usage"),
    examples: list("examples"),
    commonMistakes: list("commonMistakes"),
    suggestedQuestions: list("suggestedQuestions"),
  };
  if (
    item.suggestedQuestions.length > 0 &&
    item.suggestedQuestions.length !== GRAMMAR_SUGGESTED_QUESTIONS
  ) {
    errors.push(
      `${where}.suggestedQuestions cần đúng ${GRAMMAR_SUGGESTED_QUESTIONS} câu`,
    );
  }
  return item;
}

/**
 * Đọc một file seed/grammar/*.json: mảng các cấu trúc. Gom mọi lỗi rồi ném một lần,
 * kể cả slug trùng (trong file hoặc với file trước, qua `seen`).
 */
export function parseGrammarFile(
  raw: unknown,
  source: string,
  seen: Map<string, string> = new Map(),
): GrammarSeed[] {
  if (!Array.isArray(raw)) {
    throw seedError(`${source}: phải là mảng các cấu trúc ngữ pháp`);
  }
  const errors: string[] = [];
  const out: GrammarSeed[] = [];
  raw.forEach((item, i) => {
    const parsed = parseItem(item, `[${i}]`, errors);
    if (!parsed) return;
    const other = parsed.slug ? seen.get(parsed.slug) : undefined;
    if (other) {
      errors.push(`[${i}].slug "${parsed.slug}" trùng với ${other}`);
      return;
    }
    if (parsed.slug) seen.set(parsed.slug, `${source}[${i}]`);
    out.push(parsed);
  });
  if (errors.length > 0) {
    throw seedError(`${source} không hợp lệ:\n  - ${errors.join("\n  - ")}`);
  }
  return out;
}
