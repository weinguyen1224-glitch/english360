import * as fs from "fs";
import * as path from "path";
import { parseQuizBank } from "./parse-quiz-bank";

const bank = (questions: unknown[]) => ({
  slug: "qb",
  sections: [{ questions }],
});

describe("parseQuizBank", () => {
  it("parses mcq/fill/tfng with stable codes and content hashes", () => {
    const out = parseQuizBank(
      bank([
        { type: "mcq", prompt: "A ___", options: ["x", "y"], answer: "y", tags: ["t"] },
        { type: "fill", prompt: "B ___", answer: ["go", "goes"] },
        { type: "tfng", prompt: "C", answer: "not given" },
      ]),
      "f.json",
    );
    expect(out.map((q) => q.code)).toEqual(["bank:qb:s1:q1", "bank:qb:s1:q2", "bank:qb:s1:q3"]);
    expect(out[0].answer).toEqual(["y"]);
    expect(out[1]).toMatchObject({ options: null, answer: ["go", "goes"], tags: [] });
    expect(out[0].contentHash).toMatch(/^[0-9a-f]{64}$/);
    expect(out[0].contentHash).not.toBe(out[1].contentHash);
  });

  it("collects every error before failing", () => {
    expect(() =>
      parseQuizBank(
        bank([
          { type: "essay", prompt: "x", answer: "y" },
          { type: "mcq", prompt: "x", options: ["a", "b"], answer: "c" },
          { type: "tfng", prompt: "x", answer: "maybe" },
        ]),
        "f.json",
      ),
    ).toThrow(/questions\[0\]\.type[\s\S]*questions\[1\]\.answer[\s\S]*questions\[2\]\.answer/);
  });

  it("requires a slug", () => {
    expect(() => parseQuizBank({ sections: [] }, "f.json")).toThrow(/slug/);
  });

  it("accepts the real seed/tests/quiz-bank.json", () => {
    const file = path.join(__dirname, "../../../../seed/tests/quiz-bank.json");
    const out = parseQuizBank(JSON.parse(fs.readFileSync(file, "utf8")), "quiz-bank.json");
    expect(out.length).toBeGreaterThanOrEqual(200);
  });
});
