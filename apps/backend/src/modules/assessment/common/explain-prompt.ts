import type { AttemptExplainLang } from "@modules/assessment/dto/attempt.dto";
import type { QuestionType } from "@modules/assessment/common/constant";
import { createHash } from "crypto";

/** Passage dài hơn thế này bị cắt bớt khi gửi LLM (một bài IELTS Reading ~900 từ ≈ 6000 ký tự). */
export const EXPLAIN_PASSAGE_MAX = 12_000;

const LANG_NAME: Record<AttemptExplainLang, string> = {
  vi: "Vietnamese",
  en: "English",
};

/** Cảnh báo kèm giải thích do AI tự giải, theo ngôn ngữ giải thích (không theo header request). */
export const AI_SOLVED_WARNING: Record<AttemptExplainLang, string> = {
  vi: "Câu này chưa có đáp án chính thức. Lời giải do AI tự làm, có thể sai và không được dùng để tính điểm.",
  en: "This question has no official answer. The solution was produced by AI, may be wrong and is not used for scoring.",
};

export interface ExplainSource {
  type: QuestionType;
  prompt: string;
  options: string[] | null;
  /** Đáp án chính thức; null hoặc rỗng = chưa có. */
  answer: string[] | null;
  sectionTitle: string | null;
  passage: string | null;
}

export const hasOfficialAnswer = (s: Pick<ExplainSource, "answer">): boolean =>
  Array.isArray(s.answer) && s.answer.length > 0;

/** Băm nội dung ảnh hưởng tới lời giải thích, để biết cache còn đúng không. */
export function explainSourceHash(s: ExplainSource): string {
  const canonical = JSON.stringify([
    s.type,
    s.prompt,
    s.options,
    s.answer,
    s.sectionTitle,
    s.passage,
  ]);
  return createHash("sha256").update(canonical).digest("hex");
}

const TYPE_HINT: Partial<Record<QuestionType, string>> = {
  mcq: "For multiple choice, also say briefly why each other option is wrong.",
  matching:
    "For matching, also say briefly why the most tempting wrong options do not fit.",
  tfng: "For TRUE/FALSE/NOT GIVEN (or YES/NO/NOT GIVEN), explain the difference: the passage confirms it, contradicts it, or simply does not say.",
  fill: "For gap-fill, point to the exact words in the passage and mention word-limit or grammar fit.",
};

export function explainSystemPrompt(
  lang: AttemptExplainLang,
  official: boolean,
  type: QuestionType,
): string {
  const task = official
    ? `The official answer is given. Explain why it is correct. Never contradict or second-guess the official answer.`
    : `There is NO official answer. Solve the question yourself. Start the explanation with the answer on its own line ("Answer: ..."), then justify it.`;
  return `You are an experienced IELTS tutor explaining a Reading/Listening question to a learner.
${task}
RULES:
- Quote the sentence(s) from the passage or transcript that prove the answer, copied verbatim in English inside quotation marks. If there is no passage, reason from the question only and do not invent quotes.
- ${TYPE_HINT[type] ?? "Keep it focused on this question."}
- Write the explanation in ${LANG_NAME[lang]} (quotes and option text stay in English), 60-200 words, plain text without markdown headings.
- Reply with ONE JSON object only: {"explanation":"..."}`;
}

export function explainUserPrompt(s: ExplainSource): string {
  const passage =
    s.passage && s.passage.length > EXPLAIN_PASSAGE_MAX
      ? `${s.passage.slice(0, EXPLAIN_PASSAGE_MAX)}…`
      : s.passage;
  return JSON.stringify({
    sectionTitle: s.sectionTitle,
    passage,
    questionType: s.type,
    question: s.prompt,
    options: s.options,
    officialAnswer: hasOfficialAnswer(s) ? s.answer : null,
  });
}
