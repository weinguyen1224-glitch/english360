/**
 * IELTS Writing Band Descriptors (public version), tóm tắt band 4–9.
 * ponytail: bản tóm tắt; cần sát hơn thì dán nguyên văn PDF IELTS vào các hằng số dưới.
 */
export type WritingTask = "task1" | "task2";
export const WRITING_CRITERIA = ["TR", "CC", "LR", "GRA"] as const;
export type WritingCriterion = (typeof WRITING_CRITERIA)[number];

const TR_TASK1 = `TR = Task Achievement (Task 1)
9: fully satisfies all requirements; clearly presents a fully developed response.
8: covers all requirements sufficiently; clearly presents and highlights key features/bullet points.
7: covers the requirements; presents a clear overview of main trends/differences/stages; clearly highlights key features but could be more fully extended.
6: addresses the requirements; presents an overview with information appropriately selected; key features adequately highlighted but details may be irrelevant, inappropriate or inaccurate.
5: generally addresses the task; format may be inappropriate; recounts detail mechanically with no clear overview; may have no data to support the description; key features inadequately covered.
4: attempts to address the task but does not cover all key features; may confuse key features with detail; parts may be unclear, irrelevant, repetitive or inaccurate.`;

const TR_TASK2 = `TR = Task Response (Task 2)
9: fully addresses all parts of the task; fully developed position with relevant, fully extended and well supported ideas.
8: sufficiently addresses all parts; well-developed response with relevant, extended and supported ideas.
7: addresses all parts; clear position throughout; main ideas extended and supported but may over-generalise or lack focus.
6: addresses all parts though some more fully than others; relevant position although conclusions may be unclear or repetitive; main ideas relevant but some inadequately developed/unclear.
5: addresses the task only partially; position expressed but development not always clear, may be no conclusion; limited main ideas, insufficiently developed, may be irrelevant detail.
4: responds minimally or tangentially; position unclear; main ideas difficult to identify, may be repetitive, irrelevant or unsupported.`;

const CC = `CC = Coherence and Cohesion
9: cohesion attracts no attention; skilful paragraphing.
8: sequences information and ideas logically; manages all aspects of cohesion well; paragraphs sufficiently and appropriately.
7: logically organises information; clear progression throughout; range of cohesive devices used appropriately with some under-/over-use; clear central topic within each paragraph.
6: arranges information coherently with clear overall progression; cohesive devices effective but cohesion within/between sentences may be faulty or mechanical; referencing not always clear; paragraphing not always logical.
5: some organisation but may lack overall progression; inadequate, inaccurate or overused cohesive devices; repetitive due to lack of referencing; paragraphing may be inadequate.
4: information and ideas not arranged coherently, no clear progression; basic cohesive devices that may be inaccurate or repetitive; may not write in paragraphs.`;

const LR = `LR = Lexical Resource
9: wide range of vocabulary with very natural and sophisticated control; rare minor errors only as slips.
8: wide range fluently and flexibly to convey precise meanings; skilful use of uncommon items with occasional inaccuracies in word choice/collocation; rare errors in spelling/word formation.
7: sufficient range for flexibility and precision; uses less common items with awareness of style and collocation; occasional errors in word choice, spelling, word formation.
6: adequate range for the task; attempts less common vocabulary with some inaccuracy; some errors in spelling/word formation that do not impede communication.
5: limited range, minimally adequate; noticeable errors in spelling/word formation that may cause some difficulty for the reader.
4: only basic vocabulary used repetitively or inappropriately; limited control of word formation/spelling; errors may strain the reader.`;

const GRA = `GRA = Grammatical Range and Accuracy
9: wide range of structures with full flexibility and accuracy; rare minor errors only as slips.
8: wide range of structures; majority of sentences error-free; only very occasional errors or inappropriacies.
7: variety of complex structures; frequent error-free sentences; good control of grammar and punctuation but may make a few errors.
6: mix of simple and complex sentence forms; some errors in grammar and punctuation but they rarely reduce communication.
5: limited range of structures; attempts complex sentences but these tend to be less accurate than simple ones; frequent grammatical errors, punctuation may be faulty; errors can cause some difficulty for the reader.
4: very limited range, rare use of subordinate clauses; some structures accurate but errors predominate; punctuation often faulty.`;

export function writingRubric(task: WritingTask): string {
  return [task === "task1" ? TR_TASK1 : TR_TASK2, CC, LR, GRA].join("\n\n");
}
