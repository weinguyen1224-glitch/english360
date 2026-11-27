import type { QuestionEntity } from "@modules/assessment/entities/question.entity";
import type { TestEntity } from "@modules/assessment/entities/test.entity";
import {
  objectiveBand,
  orderedQuestions,
  scoreObjective,
  speakingResult,
  writingResult,
} from "./score-attempt";

const q = (id: string, over: Partial<QuestionEntity> = {}): QuestionEntity =>
  ({ id, position: 1, type: "fill", answer: ["x"], tags: [], ...over }) as QuestionEntity;

describe("orderedQuestions", () => {
  it("sắp theo section rồi câu hỏi", () => {
    const test = {
      sections: [
        { position: 2, questions: [q("c", { position: 1 })] },
        { position: 1, questions: [q("b", { position: 2 }), q("a", { position: 1 })] },
      ],
    } as unknown as TestEntity;
    expect(orderedQuestions(test).map((x) => x.id)).toEqual(["a", "b", "c"]);
  });
});

describe("scoreObjective", () => {
  const questions = [
    q("mcq", { type: "mcq", answer: ["B"] }),
    q("tfng", { type: "tfng", answer: ["NOT GIVEN"] }),
    q("fill", { type: "fill", answer: ["recycled", "recycle"] }),
    q("blank", { type: "matching", answer: ["ii"] }),
    q("noAnswer", { type: "mcq", answer: null }),
    q("essay", { type: "essay", answer: null }),
  ];
  const values = new Map<string, string | null>([
    ["mcq", "b"],
    ["tfng", " not  given "],
    ["fill", "recycling"],
    ["noAnswer", "A"],
    ["essay", "Some essay"],
  ]);

  it("đếm câu đúng; câu bỏ trống tính sai; câu chưa có đáp án và essay không tính", () => {
    const s = scoreObjective(questions, values);
    expect(s).toMatchObject({ raw: 2, total: 4 });
    expect(Object.fromEntries(s.correct)).toEqual({
      mcq: true,
      tfng: true,
      fill: false,
      blank: false,
      noAnswer: null,
      essay: null,
    });
  });

  it("band và CEFR theo bảng IELTS, ví dụ đặc tả 32/40 Reading → 7.0 C1", () => {
    expect(objectiveBand("reading", 32, 40)).toEqual({ band: 7, cefr: "C1" });
    expect(objectiveBand("listening", 0, 0)).toEqual({ band: null, cefr: null });
  });
});

describe("writingResult", () => {
  it("Task 2 nặng gấp đôi Task 1", () => {
    expect(
      writingResult([
        { taskType: "task1", band: 6 },
        { taskType: "task2", band: 7 },
      ]),
    ).toEqual({ band: 6.5, cefr: "B2" });
  });

  it("không có bài viết → không có band", () => {
    expect(writingResult([])).toEqual({ band: null, cefr: null });
  });
});

describe("speakingResult", () => {
  it("trung bình các câu, câu chưa chấm tính 0", () => {
    expect(speakingResult([7, 6, null])).toEqual({ band: 4.5, cefr: "B1" });
    expect(speakingResult([6.5, 7])).toEqual({ band: 7, cefr: "C1" });
    expect(speakingResult([])).toEqual({ band: null, cefr: null });
  });
});
