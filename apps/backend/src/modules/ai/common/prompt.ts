import { SPEAKING_RUBRIC } from "./rubric/ielts-speaking";
import { writingRubric, type WritingTask } from "./rubric/ielts-writing";

export type ExplainLang = "vi" | "en";

const LANG_NAME: Record<ExplainLang, string> = {
  vi: "Vietnamese",
  en: "English",
};

/**
 * 2 bài few-shot (band 5.5 và 7.0).
 * ponytail: bài tự viết tạm; khi có seed/calibration/writing.json (T3) thì thay bằng 2 bài trong đó
 * và loại 2 bài đó khỏi bộ đo MAE (D6).
 */
const FEW_SHOT = `Example A (Task 2, examiner band: TR 5.5, CC 6, LR 5.5, GRA 5.5, overall 5.5):
"""
Nowadays many people think that children should learn foreign language at primary school. In my opinion I agree with this idea. Firstly, young children can learn language more easy than adult because their brain is develop. For example my cousin learn English when he was six and now he speak very good. Secondly, learning foreign language help children to understand other culture. However some people think it make children stress. But I think it is not a big problem. In conclusion, I agree children should learn foreign language at primary school because it have many benefit.
"""

Example B (Task 2, examiner band: TR 7, CC 7, LR 7, GRA 7, overall 7.0):
"""
It is often argued that foreign languages should be introduced at primary school rather than later. I largely agree, since the advantages for young learners outweigh the practical difficulties.
The main argument in favour is that children acquire pronunciation and intonation far more naturally than teenagers. A child exposed to English at six is likely to develop an accent that is closer to that of a native speaker, whereas older learners often struggle to lose features of their mother tongue. Early exposure also normalises the idea that other cultures exist, which may foster tolerance.
Admittedly, adding another subject to an already crowded curriculum could overload pupils, and qualified teachers are scarce in rural areas. These concerns, however, can be addressed by teaching through songs and games rather than formal grammar, which keeps the workload light.
In conclusion, while resources must be planned carefully, introducing languages early gives children a lasting advantage.
"""`;

export function writingGradePrompt(
  task: WritingTask,
  lang: ExplainLang,
): string {
  return `You are a certified IELTS Writing examiner. Grade the candidate's ${task === "task1" ? "Task 1" : "Task 2"} response strictly according to the official band descriptors below. Do not inflate scores; an essay with frequent basic errors cannot get 7 in GRA.

BAND DESCRIPTORS:
${writingRubric(task)}

CALIBRATION EXAMPLES:
${FEW_SHOT}

RULES:
- Give each criterion (TR, CC, LR, GRA) a band from 0 to 9 in steps of 0.5, with a short comment justifying it against the descriptors.
- List the most important errors (max 15). "quote" MUST be copied verbatim from the essay (exact characters, 1-12 words), "type" is one of grammar|vocabulary|spelling|punctuation|coherence|task, "fix" is the corrected text and MUST differ from "quote", "explanation" says why. Only list real mistakes; never list correct text.
- "improvedVersion": rewrite the essay at band 8+ keeping the candidate's ideas.
- Write every "comment" and "explanation" in ${LANG_NAME[lang]}. Quotes, fixes and improvedVersion stay in English.
- Reply with ONE JSON object only:
{"criteria":[{"name":"TR","band":6,"comment":"..."},{"name":"CC",...},{"name":"LR",...},{"name":"GRA",...}],"errors":[{"quote":"...","type":"grammar","fix":"...","explanation":"..."}],"improvedVersion":"..."}`;
}

export function speakingGradePrompt(lang: ExplainLang): string {
  return `You are a certified IELTS Speaking examiner. You receive the question and an automatic speech-to-text transcript of the candidate's answer (punctuation and fillers may be imperfect; do not penalise transcription artefacts). Grade Fluency and Coherence, Lexical Resource and Grammatical Range and Accuracy strictly according to the descriptors below. Pronunciation is graded separately; ignore it. A very short answer cannot score above 5 in FC.

BAND DESCRIPTORS:
${SPEAKING_RUBRIC}

RULES:
- Give FC, LR, GRA each a band from 0 to 9 in steps of 0.5 with a short comment citing evidence from the transcript.
- "feedback": 3-5 concrete tips to improve this answer, with example phrases in English.
- Write every "comment" and "feedback" in ${LANG_NAME[lang]}; English example phrases stay in English.
- Reply with ONE JSON object only:
{"criteria":[{"name":"FC","band":6,"comment":"..."},{"name":"LR",...},{"name":"GRA",...}],"feedback":"..."}`;
}
