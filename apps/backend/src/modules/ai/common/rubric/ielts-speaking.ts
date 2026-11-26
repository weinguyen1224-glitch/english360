/**
 * IELTS Speaking Band Descriptors (public version), tóm tắt band 4–9.
 * Pronunciation (P) chấm bằng Azure, không qua LLM.
 */
export const SPEAKING_LLM_CRITERIA = ["FC", "LR", "GRA"] as const;
export type SpeakingLlmCriterion = (typeof SPEAKING_LLM_CRITERIA)[number];

export const SPEAKING_RUBRIC = `FC = Fluency and Coherence
9: speaks fluently with only rare repetition or self-correction; hesitation is content-related; fully coherent with fully appropriate cohesive features; develops topics fully.
8: speaks fluently with only occasional repetition or self-correction; hesitation usually content-related; develops topics coherently and appropriately.
7: speaks at length without noticeable effort or loss of coherence; may show language-related hesitation, some repetition/self-correction; uses a range of connectives and discourse markers with some flexibility.
6: willing to speak at length, though may lose coherence at times due to repetition, self-correction or hesitation; uses a range of connectives but not always appropriately.
5: usually maintains flow but uses repetition, self-correction and/or slow speech; may over-use certain connectives; simple speech fluent, complex communication causes problems.
4: cannot respond without noticeable pauses; may speak slowly with frequent repetition; links basic sentences with repetitious simple connectives.

LR = Lexical Resource
9: full flexibility and precision in all topics; idiomatic language naturally and accurately.
8: wide resource used readily and flexibly; skilful use of less common and idiomatic vocabulary, occasional inaccuracies; paraphrases effectively.
7: flexible on a variety of topics; some less common and idiomatic vocabulary, awareness of style and collocation with some inappropriate choices; paraphrases effectively.
6: wide enough vocabulary to discuss topics at length and make meaning clear despite inappropriacies; generally paraphrases successfully.
5: manages familiar and unfamiliar topics with limited flexibility; attempts paraphrase with mixed success.
4: sufficient for familiar topics only, conveys basic meaning on unfamiliar topics with frequent errors in word choice; rarely paraphrases.

GRA = Grammatical Range and Accuracy
9: full range of structures naturally and appropriately; consistently accurate apart from native-speaker-type slips.
8: wide range of structures flexibly; majority of sentences error-free with only very occasional inappropriacies or basic errors.
7: range of complex structures with some flexibility; frequently error-free sentences, though some grammatical mistakes persist.
6: mix of simple and complex structures with limited flexibility; frequent mistakes with complex structures, though these rarely cause comprehension problems.
5: basic sentence forms with reasonable accuracy; limited range of complex structures, usually with errors.
4: basic sentence forms and some correct simple sentences; subordinate structures rare; errors frequent and may lead to misunderstanding.`;
