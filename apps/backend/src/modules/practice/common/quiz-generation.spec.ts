import "reflect-metadata";
import {
  cleanGeneratedQuiz,
  type GeneratedQuestion,
  quizSystemPrompt,
  quizUserPrompt,
} from "./quiz-generation";

const mcq = (over: Partial<GeneratedQuestion> = {}): GeneratedQuestion => ({
  type: "mcq",
  prompt: "If I ___ you, I would apologise.",
  options: ["am", "was", "were", "be"],
  answer: "were",
  tags: ["Conditionals"],
  ...over,
});

describe("cleanGeneratedQuiz", () => {
  it("keeps a valid mcq, snaps the answer to the option text and normalises tags", () => {
    const [q] = cleanGeneratedQuiz([mcq({ answer: " WERE " })], 5);
    expect(q).toEqual({
      type: "mcq",
      prompt: "If I ___ you, I would apologise.",
      options: ["am", "was", "were", "be"],
      answer: ["were"],
      tags: ["conditionals"],
      explanation: null,
    });
  });

  it.each([
    ["answer not among options", mcq({ answer: "is" })],
    ["too few options", mcq({ options: ["were", "was"] })],
    ["duplicate options", mcq({ options: ["were", "Were", "was", "am"] })],
    ["fill without a blank", { type: "fill", prompt: "Water boils.", answer: "boils" }],
    ["fill answer too long", { type: "fill", prompt: "He ___ .", answer: "a b c d e" }],
    ["empty prompt", mcq({ prompt: "  " })],
  ])("drops %s", (_name, q) => {
    expect(cleanGeneratedQuiz([q as GeneratedQuestion], 5)).toEqual([]);
  });

  it("keeps fill questions without options", () => {
    const [q] = cleanGeneratedQuiz(
      [{ type: "fill", prompt: "She ___ to school.", answer: "walks", options: ["x"] }],
      5,
    );
    expect(q.options).toBeNull();
    expect(q.answer).toEqual(["walks"]);
  });

  it("drops duplicate prompts and caps at count", () => {
    const qs = [
      mcq(),
      mcq({ prompt: "if i ___ you,  I would apologise." }),
      mcq({ prompt: "She ___ here since 2015.", options: ["lives", "has lived", "lived"], answer: "has lived" }),
      mcq({ prompt: "Third ___ one.", options: ["a", "b", "c"], answer: "a" }),
    ];
    expect(cleanGeneratedQuiz(qs, 2).map((q) => q.prompt)).toEqual([
      "If I ___ you, I would apologise.",
      "She ___ here since 2015.",
    ]);
  });

  it("filters invalid tags", () => {
    const [q] = cleanGeneratedQuiz([mcq({ tags: ["passive voice", "bad_tag!", "a", "b", "c"] })], 1);
    expect(q.tags).toEqual(["passive-voice", "a", "b"]);
  });
});

describe("quiz prompts", () => {
  it("lists known tags and the explanation language", () => {
    const p = quizSystemPrompt("vi", ["tenses", "modals"]);
    expect(p).toMatch(/tenses, modals/);
    expect(p).toMatch(/Vietnamese/);
  });

  it("puts the quoted topic and the count in plain text", () => {
    expect(quizUserPrompt("travel", 3)).toBe('Topic: "travel". Write exactly 3 questions (N = 3).');
    expect(quizUserPrompt(null, 3)).toMatch(/^Topic: "mixed/);
  });

  it.each([["..."], ["   "], ["ok."], [undefined]])(
    "treats a junk explanation (%p) as missing",
    (explanation) => {
      const [q] = cleanGeneratedQuiz([mcq({ explanation })], 1);
      expect(q.explanation).toBeNull();
    },
  );

  it("keeps a real explanation", () => {
    const text = "Câu điều kiện loại 2 dùng were cho mọi ngôi.";
    expect(cleanGeneratedQuiz([mcq({ explanation: text })], 1)[0].explanation).toBe(text);
  });
});
