import "reflect-metadata";
import type { LlmService } from "@modules/ai/services/llm.service";
import type { GeneratedQuestion } from "@modules/practice/common/quiz-generation";
import { QuizGeneratorService } from "./quiz-generator.service";

const q = (n: number): GeneratedQuestion => ({
  type: "mcq",
  prompt: `Question ${n} ___`,
  options: ["a", "b", "c", "d"],
  answer: "a",
  tags: ["tenses"],
});

function setup(responses: (GeneratedQuestion[] | Error)[]) {
  const calls: string[] = [];
  let i = 0;
  const generateJson = jest.fn((opts: { user: string }) => {
    calls.push(opts.user);
    const r = responses[i++] ?? [];
    return r instanceof Error ? Promise.reject(r) : Promise.resolve({ questions: r });
  });
  const service = new QuizGeneratorService({ generateJson } as unknown as LlmService);
  return { service, generateJson, calls };
}

describe("QuizGeneratorService", () => {
  it("uses a single call when the model returns enough questions", async () => {
    const { service, generateJson } = setup([[q(1), q(2), q(3)]]);
    const out = await service.generate("travel", 3, "vi", ["tenses"]);
    expect(out).toHaveLength(3);
    expect(generateJson).toHaveBeenCalledTimes(1);
  });

  it("tops up the missing questions one per call, each with a focus point", async () => {
    const { service, generateJson, calls } = setup([[q(1)], [q(2)], [q(3)], [q(4)]]);
    const out = await service.generate("travel", 4, "vi", ["tenses", "modals"]);
    expect(out.map((x) => x.prompt)).toEqual(["Question 1 ___", "Question 2 ___", "Question 3 ___", "Question 4 ___"]);
    expect(generateJson).toHaveBeenCalledTimes(4);
    expect(calls[0]).toMatch(/N = 4\)\.$/);
    for (const c of calls.slice(1)) expect(c).toMatch(/N = 1\)\. Test this point: "(tenses|modals)"\.$/);
  });

  it("caps AI sessions at AI_COUNT_MAX questions", async () => {
    const { service, generateJson, calls } = setup([]);
    await service.generate(null, 30, "vi", ["tenses"]);
    expect(calls[0]).toMatch(/N = 15\)/);
    // lượt đầu và một đợt bù không ra câu nào: dừng, không gọi tiếp.
    expect(generateJson).toHaveBeenCalledTimes(1 + 6);
  });

  it("ignores failed calls and duplicates, returning what it has", async () => {
    const { service } = setup([new Error("timeout"), [q(1)], [q(1)], new Error("bad json")]);
    const out = await service.generate(null, 3, "en", []);
    expect(out.map((x) => x.prompt)).toEqual(["Question 1 ___"]);
  });
});
