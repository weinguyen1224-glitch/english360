import type { AttemptAnswerEntity } from "@modules/assessment/entities/attempt-answer.entity";
import type { AttemptEntity } from "@modules/assessment/entities/attempt.entity";
import type { TestEntity } from "@modules/assessment/entities/test.entity";
import { toAttemptDto } from "./attempt.mapper";

const test = {
  title: "Urban Farming",
  skill: "reading",
  sections: [
    {
      position: 1,
      questions: [
        { id: "q1", position: 1, type: "mcq", answer: ["B"] },
        { id: "q2", position: 2, type: "fill", answer: ["x"] },
      ],
    },
  ],
} as unknown as TestEntity;

const attempt = (status: AttemptEntity["status"]): AttemptEntity =>
  ({
    id: "a1",
    testId: "t1",
    status,
    startedAt: new Date(0),
    deadlineAt: new Date(60_000),
    submittedAt: status === "submitted" ? new Date(30_000) : null,
    raw: status === "submitted" ? 1 : null,
    total: status === "submitted" ? 2 : null,
    band: status === "submitted" ? 4 : null,
    cefr: status === "submitted" ? "B1" : null,
  }) as AttemptEntity;

const answers = [
  { questionId: "q1", value: "B", correct: true, grading: null },
  { questionId: "q2", value: null, correct: false, grading: null },
] as AttemptAnswerEntity[];

describe("toAttemptDto", () => {
  it("bài đang làm: không lộ đáp án và correct, kể cả khi DB có giá trị", () => {
    const dto = toAttemptDto(attempt("in_progress"), test, answers);
    expect(JSON.stringify(dto)).not.toContain('"answer":["');
    expect(dto.items).toEqual([
      {
        questionId: "q1",
        value: "B",
        correct: null,
        answer: null,
        grading: null,
        hintLevel: null,
      },
      {
        questionId: "q2",
        value: null,
        correct: null,
        answer: null,
        grading: null,
        hintLevel: null,
      },
    ]);
    expect(dto).toMatchObject({
      status: "in_progress",
      band: null,
      title: "Urban Farming",
    });
  });

  it("bài đã nộp: kèm đáp án đúng, correct, điểm và CEFR", () => {
    const dto = toAttemptDto(attempt("submitted"), test, answers);
    expect(dto.items[0]).toMatchObject({ correct: true, answer: ["B"] });
    expect(dto).toMatchObject({ raw: 1, total: 2, band: 4, cefr: "B1" });
  });

  it("bài đã nộp chỉ hiện các câu có trong bài lúc nộp (câu thêm vào đề sau đó bị bỏ)", () => {
    const dto = toAttemptDto(attempt("submitted"), test, answers.slice(0, 1));
    expect(dto.items.map((i) => i.questionId)).toEqual(["q1"]);
  });
});
