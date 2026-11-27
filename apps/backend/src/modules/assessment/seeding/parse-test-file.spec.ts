import { parseTestFile, TestFileError } from "./parse-test-file";

const valid = () => ({
  slug: "reading-01",
  title: "Urban Farming",
  skill: "reading",
  level: "B2",
  durationMin: 60,
  sections: [
    {
      title: "Passage 1",
      passage: "Urban farms reduce transport costs.",
      audioUrl: null,
      questions: [
        { type: "mcq", prompt: "Main idea?", options: ["A", "B", "C", "D"], answer: "B", tags: ["main-idea"] },
        { type: "tfng", prompt: "Farms are expensive.", answer: "not given", tags: ["detail"] },
        { type: "fill", prompt: "The farm uses ___ water.", answer: ["recycled", "recycle"], tags: ["vocab"] },
        { type: "matching", prompt: "Paragraph A", options: ["i", "ii", "iii"], answer: "ii" },
        { type: "mcq", prompt: "Chưa có đáp án", options: ["A", "B"] },
        { type: "essay", prompt: "Some people think...", taskType: "task2" },
        { type: "speaking", prompt: "Describe a place...", part: 2, prepSec: 60, speakSec: 120 },
      ],
    },
  ],
});

const errorsOf = (raw: unknown): string[] => {
  try {
    parseTestFile(raw, "x.json");
    return [];
  } catch (e) {
    if (e instanceof TestFileError) return e.problems;
    throw e;
  }
};

describe("parseTestFile", () => {
  it("đọc đúng format mục 8 và chuẩn hoá answer thành mảng", () => {
    const t = parseTestFile(valid(), "reading-01.json");
    expect(t).toMatchObject({ slug: "reading-01", skill: "reading", level: "B2", durationMin: 60 });
    const [mcq, tfng, fill, , noAnswer, essay, speaking] = t.sections[0].questions;
    expect(mcq.answer).toEqual(["B"]);
    expect(tfng.answer).toEqual(["NOT GIVEN"]);
    expect(fill.answer).toEqual(["recycled", "recycle"]);
    expect(noAnswer.answer).toBeNull();
    expect(essay).toMatchObject({ taskType: "task2", answer: null });
    expect(speaking).toMatchObject({ part: 2, prepSec: 60, speakSec: 120 });
  });

  it("tags mặc định là mảng rỗng, options mặc định null", () => {
    const q = parseTestFile(valid(), "x.json").sections[0].questions[5];
    expect(q.tags).toEqual([]);
    expect(q.options).toBeNull();
  });

  it("gom mọi lỗi kèm vị trí, không dừng ở lỗi đầu tiên", () => {
    const raw = valid();
    raw.slug = "Reading 01";
    raw.level = "B3";
    raw.sections[0].questions[0].answer = "E";
    expect(errorsOf(raw)).toEqual([
      expect.stringContaining("slug"),
      expect.stringContaining("level"),
      expect.stringContaining("sections[0].questions[0]"),
    ]);
  });

  it.each([
    ["mcq thiếu options", { type: "mcq", prompt: "p", answer: "A" }, "options"],
    ["tfng đáp án lạ", { type: "tfng", prompt: "p", answer: "MAYBE" }, "TRUE/FALSE/NOT GIVEN"],
    ["essay thiếu taskType", { type: "essay", prompt: "p" }, "taskType"],
    ["speaking part sai", { type: "speaking", prompt: "p", part: 4 }, "part"],
    ["type lạ", { type: "dragdrop", prompt: "p" }, "type"],
    ["prompt rỗng", { type: "fill", prompt: " ", answer: "x" }, "prompt"],
    ["fill answer rỗng", { type: "fill", prompt: "p", answer: [] }, "answer"],
  ])("báo lỗi: %s", (_name, question, expected) => {
    const raw = valid();
    raw.sections[0].questions = [question as never];
    expect(errorsOf(raw).join("\n")).toContain(expected);
  });

  it("đề không có section hoặc section không có câu hỏi => lỗi", () => {
    expect(errorsOf({ ...valid(), sections: [] }).join()).toContain("sections");
    const raw = valid();
    raw.sections[0].questions = [];
    expect(errorsOf(raw).join()).toContain("questions");
  });

  it("speaking: prepSec sai kiểu hoặc âm, speakSec <= 0 => lỗi, không âm thầm bỏ qua", () => {
    const raw = valid();
    raw.sections[0].questions = [
      { type: "speaking", prompt: "p", part: 2, prepSec: "30", speakSec: 0 } as never,
      { type: "speaking", prompt: "p", part: 2, prepSec: -5, speakSec: 60 } as never,
    ];
    const errors = errorsOf(raw);
    expect(errors.filter((e) => e.includes("prepSec"))).toHaveLength(2);
    expect(errors.filter((e) => e.includes("speakSec"))).toHaveLength(1);
  });

  it("speaking Part 1/3: prepSec = 0 (không có thời gian chuẩn bị) hợp lệ và được giữ là 0", () => {
    const raw = valid();
    raw.sections[0].questions = [
      { type: "speaking", prompt: "Where do you live?", part: 1, prepSec: 0, speakSec: 45 } as never,
    ];
    const q = parseTestFile(raw, "speaking-01.json").sections[0].questions[0];
    expect(q).toMatchObject({ part: 1, prepSec: 0, speakSec: 45 });
  });

  it("section.title dài quá 255 ký tự => lỗi", () => {
    const raw = valid();
    raw.sections[0].title = "x".repeat(256);
    expect(errorsOf(raw).join()).toContain("sections[0].title");
  });

  it("đề reading: section thiếu passage => lỗi", () => {
    const raw = valid();
    raw.sections[0].passage = "";
    expect(errorsOf(raw).join()).toContain("sections[0].passage");
  });

  it("đề listening: section thiếu audioUrl => lỗi; có audioUrl là hợp lệ", () => {
    const raw = { ...valid(), skill: "listening" };
    expect(errorsOf(raw).join()).toContain("sections[0].audioUrl");
    raw.sections[0].audioUrl = "https://cdn.example.com/l1.mp3" as never;
    expect(errorsOf(raw)).toEqual([]);
  });

  it.each([
    ["https://cdn.example.com/a.mp3", true],
    ["/audio/listening-01.mp3", true],
    ["javascript:alert(1)", false],
    ["ftp://x/a.mp3", false],
  ])("audioUrl %s hợp lệ: %s", (url, ok) => {
    const raw = valid();
    raw.sections[0].audioUrl = url as never;
    expect(errorsOf(raw).length === 0).toBe(ok);
  });

  it("file không phải object => lỗi rõ ràng", () => {
    expect(errorsOf([1, 2])).toEqual([expect.stringContaining("object")]);
  });

  it("thông báo lỗi có tên file", () => {
    expect(() => parseTestFile({}, "tests/bad.json")).toThrow(/tests\/bad\.json/);
  });
});
