import type { QuestionEntity } from "@modules/assessment/entities/question.entity";
import type { SectionEntity } from "@modules/assessment/entities/section.entity";
import type { TestEntity } from "@modules/assessment/entities/test.entity";
import { toTestDetail, toTestSummary } from "./test.mapper";

const q = (over: Partial<QuestionEntity>): QuestionEntity =>
  ({
    id: `q-${over.position}`,
    position: 1,
    type: "mcq",
    prompt: "p",
    options: null,
    answer: null,
    tags: [],
    taskType: null,
    part: null,
    prepSec: null,
    speakSec: null,
    ...over,
  }) as QuestionEntity;

const test = (): TestEntity =>
  ({
    id: "t1",
    ma: "TEST-reading-01",
    slug: "reading-01",
    title: "Urban Farming",
    skill: "reading",
    level: "B2",
    durationMin: 60,
    sections: [
      {
        id: "s2",
        position: 2,
        title: "Passage 2",
        passage: "P2",
        audioUrl: null,
        questions: [q({ position: 1, type: "fill", answer: ["recycled"] })],
      },
      {
        id: "s1",
        position: 1,
        title: "Passage 1",
        passage: "P1",
        audioUrl: "https://cdn/x.mp3",
        questions: [
          q({ position: 2, type: "tfng", answer: ["TRUE"], tags: ["detail"] }),
          q({ position: 1, type: "mcq", options: ["A", "B"], answer: ["B"] }),
          q({ position: 3, type: "essay", taskType: "task2" }),
          q({ position: 4, type: "speaking", part: 2, prepSec: 60, speakSec: 120 }),
        ],
      },
    ] as SectionEntity[],
  }) as unknown as TestEntity;

const hasKeyDeep = (v: unknown, key: string): boolean =>
  Array.isArray(v)
    ? v.some((x) => hasKeyDeep(x, key))
    : typeof v === "object" && v !== null
      ? Object.entries(v).some(([k, x]) => k === key || hasKeyDeep(x, key))
      : false;

describe("toTestDetail", () => {
  it("không bao giờ chứa answer, ở bất kỳ cấp nào", () => {
    const json = JSON.parse(JSON.stringify(toTestDetail(test())));
    expect(hasKeyDeep(json, "answer")).toBe(false);
  });

  it("không trả tags và các field nội bộ (ma, createdAt…)", () => {
    const json = JSON.parse(JSON.stringify(toTestDetail(test())));
    expect(hasKeyDeep(json, "tags")).toBe(false);
    expect(hasKeyDeep(json, "ma")).toBe(false);
  });

  it("sắp section và câu hỏi theo position", () => {
    const detail = toTestDetail(test());
    expect(detail.sections.map((s) => s.position)).toEqual([1, 2]);
    expect(detail.sections[0].questions.map((x) => x.position)).toEqual([1, 2, 3, 4]);
  });

  it("chỉ kèm field riêng của từng loại câu", () => {
    const [mcq, tfng, essay, speaking] = toTestDetail(test()).sections[0].questions;
    expect(mcq).toEqual({ id: "q-1", position: 1, type: "mcq", prompt: "p", options: ["A", "B"] });
    expect(tfng).toEqual({ id: "q-2", position: 2, type: "tfng", prompt: "p" });
    expect(essay).toMatchObject({ type: "essay", taskType: "task2" });
    expect(speaking).toMatchObject({ type: "speaking", part: 2, prepSec: 60, speakSec: 120 });
  });

  it("giữ passage và audioUrl của section", () => {
    const s1 = toTestDetail(test()).sections[0];
    expect(s1).toMatchObject({ title: "Passage 1", passage: "P1", audioUrl: "https://cdn/x.mp3" });
  });
});

describe("toTestSummary", () => {
  it("trả thông tin tóm tắt kèm số câu", () => {
    expect(toTestSummary(test(), 5)).toEqual({
      id: "t1",
      slug: "reading-01",
      title: "Urban Farming",
      skill: "reading",
      level: "B2",
      durationMin: 60,
      questionCount: 5,
    });
  });
});
