import type {
  AttemptDto,
  AttemptItemDto,
  AttemptSummaryDto,
} from "@modules/assessment/dto/attempt.dto";
import type { AttemptAnswerEntity } from "@modules/assessment/entities/attempt-answer.entity";
import type { AttemptEntity } from "@modules/assessment/entities/attempt.entity";
import type { TestEntity } from "@modules/assessment/entities/test.entity";
import { orderedQuestions } from "@modules/assessment/scoring/score-attempt";

/**
 * Đáp án đúng (`answer`) và `correct` chỉ xuất hiện khi bài đã nộp.
 * `grading` của speaking có ngay sau khi ghi âm (đã trả cho người dùng lúc đó), essay có sau khi nộp.
 */
export function toAttemptDto(
  attempt: AttemptEntity,
  test: TestEntity,
  answers: readonly AttemptAnswerEntity[],
): AttemptDto {
  const submitted = attempt.status === "submitted";
  const byQuestion = new Map(answers.map((a) => [a.questionId, a]));
  // Lúc nộp mỗi câu của đề đều có một dòng answer; bài đã nộp chỉ hiện đúng các câu đó.
  const questions = orderedQuestions(test).filter(
    (q) => !submitted || byQuestion.has(q.id),
  );
  const items: AttemptItemDto[] = questions.map((q) => {
    const a = byQuestion.get(q.id);
    return {
      questionId: q.id,
      value: a?.value ?? null,
      correct: submitted ? (a?.correct ?? null) : null,
      answer: submitted ? (q.answer ?? null) : null,
      grading: a?.grading ?? null,
      hintLevel: a?.hintLevel ?? null,
    };
  });
  return {
    ...toAttemptSummary(attempt, test),
    deadlineAt: attempt.deadlineAt,
    items,
  };
}

export function toAttemptSummary(
  attempt: AttemptEntity,
  test: Pick<TestEntity, "title" | "skill">,
): AttemptSummaryDto {
  return {
    id: attempt.id,
    testId: attempt.testId,
    title: test.title,
    skill: test.skill,
    status: attempt.status,
    startedAt: attempt.startedAt,
    submittedAt: attempt.submittedAt,
    raw: attempt.raw,
    total: attempt.total,
    band: attempt.band,
    cefr: attempt.cefr,
  };
}
