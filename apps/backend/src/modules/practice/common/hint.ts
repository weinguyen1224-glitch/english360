import type { AttemptExplainLang } from "@modules/assessment/dto/attempt.dto";
import { createHash } from "crypto";

export const HINT_LEVELS = [1, 2] as const;
export type HintLevel = (typeof HINT_LEVELS)[number];

/** Câu hỏi cần gợi ý, gom từ câu bài thi (có passage) hoặc câu luyện quiz (không passage). */
export interface HintSource {
  type: string;
  prompt: string;
  options: string[] | null;
  /** Đáp án chính thức; rỗng = chưa có. Chỉ để LLM định hướng và để kiểm tra lộ đáp án. */
  answer: string[];
  passage: string | null;
}

const PASSAGE_MAX = 12_000;
const LANG_NAME: Record<AttemptExplainLang, string> = {
  vi: "Vietnamese",
  en: "English",
};

/** Tăng khi đổi prompt: gợi ý đã cache theo prompt cũ sẽ được sinh lại. */
const HINT_PROMPT_VERSION = 3;

export function hintSourceHash(s: HintSource): string {
  return createHash("sha256")
    .update(
      JSON.stringify([
        HINT_PROMPT_VERSION,
        s.type,
        s.prompt,
        s.options,
        s.answer,
        s.passage,
      ]),
    )
    .digest("hex");
}

/** Đánh số đoạn văn ([1], [2]...) để gợi ý mức 2 chỉ được "đoạn 2" mà không trích chữ. */
export function numberParagraphs(passage: string): string {
  return passage
    .slice(0, PASSAGE_MAX)
    .split(/\n\s*\n|\r\n\s*\r\n/)
    .map((p) => p.trim())
    .filter(Boolean)
    .map((p, i) => `[${i + 1}] ${p}`)
    .join("\n\n");
}

export function hintSystemPrompt(
  level: HintLevel,
  lang: AttemptExplainLang,
  hasPassage: boolean,
): string {
  const task =
    level === 1
      ? "LEVEL 1 (general nudge, 1-2 sentences): say what the question is testing (skill or grammar point) and what kind of word or idea to look for."
      : hasPassage
        ? "LEVEL 2 (more specific, 2-3 sentences): point to WHERE the answer is, using the paragraph numbers like [2] and describing the topic of the relevant sentences, but do NOT quote or translate the words that contain the answer."
        : "LEVEL 2 (more specific, 2-3 sentences): name the grammar point and its general pattern (e.g. 'if + past simple, would + verb'), and say which word in the sentence signals it; you may rule out ONE clearly wrong option.";
  return `You are an IELTS tutor giving a HINT to a learner who is stuck on a question.
${task}
STRICT RULES:
- NEVER reveal the correct answer: do not write it, quote it, translate it, spell it, or say which option is correct.
- Do not give the exact form to write (e.g. not "use the past simple of have"); leave the final step to the learner.
- For TRUE/FALSE/NOT GIVEN or YES/NO/NOT GIVEN: never say or imply whether the passage confirms, contradicts or does not mention the statement; only say where to look and what to compare.
- Do not list all the wrong options (that would reveal the answer by elimination).
- Write in ${LANG_NAME[lang]}; English grammar terms may stay in English.
- Reply with ONE JSON object only: {"hint":"<your hint>"}`;
}

export function hintUserPrompt(s: HintSource): string {
  return JSON.stringify({
    passage: s.passage ? numberParagraphs(s.passage) : null,
    questionType: s.type,
    question: s.prompt,
    options: s.options,
    secretCorrectAnswer_doNotReveal: s.answer.length ? s.answer : null,
  });
}

const fold = (s: string): string =>
  ` ${s
    .toLowerCase()
    .normalize("NFKC")
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim()} `;

const VERDICT_WORDS = new Set(["TRUE", "FALSE", "YES", "NO"]);
const QUESTION_TYPE_LABEL =
  /\b(TRUE|YES)\s*[/,–-]\s*(FALSE|NO)\s*[/,–-]\s*NOT\s+GIVEN\b/gi;
/** Đáp án ngắn hơn thế này (vd "A", "ii", "at") dễ trùng chữ thường; chỉ bắt khi bị gọi tên rõ. */
const SHORT_ANSWER = 3;
const escapeRe = (s: string): string =>
  s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const NOT_LETTER = "[^\\p{L}\\p{N}]";

/** Đáp án ngắn bị lộ khi: đặt trong ngoặc kép, hoặc đứng sau "đáp án/chọn/phương án/điền/option/answer...". */
function namesShortAnswer(hint: string, answer: string): boolean {
  const a = escapeRe(answer);
  const quoted = new RegExp(`["'“”‘’«»]\\s*${a}\\s*["'“”‘’«»]`, "iu");
  const pointed = new RegExp(
    `(đáp án|phương án|lựa chọn|chọn|điền|option|answer|choice|choose|fill in|write)\\s*(là|is|:|-)?\\s*${a}(${NOT_LETTER}|$)`,
    "iu",
  );
  return quoted.test(hint) || pointed.test(hint);
}

/**
 * Gợi ý có lộ đáp án không (bộ lọc chữ, best-effort: không bắt được diễn đạt lại/dịch nghĩa).
 * - NOT GIVEN: mọi kiểu viết. TRUE/FALSE/YES/NO: dạng VIẾT HOA hoặc Viết Hoa Chữ Đầu
 *   ("true", "no" viết thường quá phổ biến trong câu). Tên dạng bài "True/False/Not Given" được bỏ qua.
 * - Đáp án ngắn (< 3 ký tự): chỉ khi bị gọi tên rõ (xem namesShortAnswer).
 * - Còn lại: chứa nguyên cụm đáp án, không phân biệt hoa thường, theo ranh giới từ.
 */
export function hintLeaksAnswer(
  hint: string,
  answers: readonly string[],
): boolean {
  const cleaned = hint.replace(QUESTION_TYPE_LABEL, " ");
  const text = fold(cleaned);
  return answers.some((raw) => {
    const a = raw.trim();
    if (!a) return false;
    const up = a.toUpperCase();
    if (/^NOT\s+GIVEN$/.test(up)) return /\bnot\s+given\b/i.test(cleaned);
    if (VERDICT_WORDS.has(up)) {
      const title = up[0] + up.slice(1).toLowerCase();
      return new RegExp(
        `(^|${NOT_LETTER})(${up}|${title})(${NOT_LETTER}|$)`,
        "u",
      ).test(cleaned);
    }
    const needle = fold(a);
    if (needle.trim().length < SHORT_ANSWER)
      return namesShortAnswer(cleaned, a);
    return text.includes(needle);
  });
}

/** Gợi ý soạn sẵn khi AI lỗi hoặc cứ lộ đáp án. */
export function fallbackHint(
  level: HintLevel,
  lang: AttemptExplainLang,
  hasPassage: boolean,
): string {
  const vi: Record<HintLevel, string> = {
    1: "Gạch chân từ khoá trong câu hỏi và xác định câu đang kiểm tra ý chính, chi tiết hay cấu trúc ngữ pháp nào.",
    2: hasPassage
      ? "Dò trong bài những từ đồng nghĩa với từ khoá của câu hỏi; đáp án thường nằm ngay trong câu chứa các từ đó."
      : "Xem kỹ các từ đứng ngay trước và sau chỗ trống: chúng quyết định thì, dạng từ hoặc giới từ cần dùng.",
  };
  const en: Record<HintLevel, string> = {
    1: "Underline the key words in the question and decide whether it tests the main idea, a detail or a grammar structure.",
    2: hasPassage
      ? "Scan the passage for synonyms of the key words; the answer is usually in the sentence that contains them."
      : "Look closely at the words right before and after the gap: they decide the tense, word form or preposition needed.",
  };
  return (lang === "vi" ? vi : en)[level];
}
