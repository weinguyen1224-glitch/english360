import {
  EXPLAIN_PASSAGE_MAX,
  type ExplainSource,
  explainSourceHash,
  explainSystemPrompt,
  explainUserPrompt,
} from "./explain-prompt";

const src: ExplainSource = {
  type: "tfng",
  prompt: "Water bottles are allowed.",
  options: null,
  answer: ["TRUE"],
  sectionTitle: "Section 1",
  passage: "Covered water bottles are allowed.",
};

describe("explain prompt", () => {
  it("hash changes when the answer key or passage changes, not otherwise", () => {
    const h = explainSourceHash(src);
    expect(explainSourceHash({ ...src })).toBe(h);
    expect(explainSourceHash({ ...src, answer: null })).not.toBe(h);
    expect(explainSourceHash({ ...src, passage: "x" })).not.toBe(h);
    expect(h).toMatch(/^[0-9a-f]{64}$/);
  });

  it("asks to justify the official answer, or to solve when there is none", () => {
    expect(explainSystemPrompt("vi", true, "tfng")).toMatch(/official answer is given/);
    expect(explainSystemPrompt("vi", true, "tfng")).toMatch(/Vietnamese/);
    expect(explainSystemPrompt("en", false, "mcq")).toMatch(/NO official answer/);
    expect(explainSystemPrompt("en", false, "mcq")).toMatch(/each other option/);
  });

  it("sends the official answer only when it exists and truncates long passages", () => {
    expect(JSON.parse(explainUserPrompt(src)).officialAnswer).toEqual(["TRUE"]);
    const none = JSON.parse(explainUserPrompt({ ...src, answer: [] }));
    expect(none.officialAnswer).toBeNull();
    const long = JSON.parse(
      explainUserPrompt({ ...src, passage: "a".repeat(EXPLAIN_PASSAGE_MAX + 50) }),
    );
    expect(long.passage).toHaveLength(EXPLAIN_PASSAGE_MAX + 1);
  });
});
