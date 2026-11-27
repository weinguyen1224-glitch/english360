import {
  BadRequestException,
  ForbiddenException,
  NotFoundException,
} from "@nestjs/common";
import { AI_SOLVED_WARNING } from "@modules/assessment/common/explain-prompt";
import { explainSourceHash } from "@modules/assessment/common/explain-prompt";
import type { QuestionEntity } from "@modules/assessment/entities/question.entity";
import type { QuestionExplanationEntity } from "@modules/assessment/entities/question-explanation.entity";
import type { AttemptRepository } from "@modules/assessment/repositories/attempt.repository";
import type {
  NewExplanation,
  QuestionExplanationRepository,
} from "@modules/assessment/repositories/question-explanation.repository";
import type { LlmService } from "@modules/ai/services/llm.service";
import { QuestionExplainService } from "./question-explain.service";

const question = (over: Partial<QuestionEntity> = {}): QuestionEntity =>
  ({
    id: "q1",
    type: "mcq",
    prompt: "How many books?",
    options: ["8", "10", "12"],
    answer: ["12"],
    section: { testId: "t1", title: "S1", passage: "Borrow up to twelve books." },
    ...over,
  }) as unknown as QuestionEntity;

const sourceOf = (q: QuestionEntity) => ({
  type: q.type,
  prompt: q.prompt,
  options: q.options,
  answer: q.answer,
  sectionTitle: q.section.title,
  passage: q.section.passage,
});

function setup(q: QuestionEntity | null = question()) {
  const findQuestion = jest.fn((_id: string) => Promise.resolve(q));
  const findCached = jest.fn(
    (_q: string, _l: string): Promise<QuestionExplanationEntity | null> =>
      Promise.resolve(null),
  );
  const upsert = jest.fn((_e: NewExplanation) => Promise.resolve());
  const reviewAccess = jest.fn(
    (_u: string, _t: string): Promise<"ok" | "notSubmitted" | "attemptOpen"> =>
      Promise.resolve("ok"),
  );
  const generateJson = jest.fn(() =>
    Promise.resolve({ explanation: "Because the passage says twelve." }),
  );
  const service = new QuestionExplainService(
    { findQuestion, findCached, upsert } as unknown as QuestionExplanationRepository,
    { reviewAccess } as unknown as AttemptRepository,
    { generateJson } as unknown as LlmService,
  );
  return { service, findCached, upsert, reviewAccess, generateJson };
}

describe("QuestionExplainService", () => {
  it("calls the LLM once and caches the explanation for an answered question", async () => {
    const { service, upsert, generateJson } = setup();
    const res = await service.explainForUser("u1", "q1", { explainLang: "vi" });
    expect(res).toEqual({
      explanation: "Because the passage says twelve.",
      aiGenerated: false,
      userCorrect: null,
    });
    expect(generateJson).toHaveBeenCalledTimes(1);
    const sent = (generateJson.mock.calls[0] as unknown[])[0] as {
      user: string;
      fixture: string;
    };
    expect(JSON.parse(sent.user).officialAnswer).toEqual(["12"]);
    expect(sent.fixture).toBe("explain");
    expect(upsert).toHaveBeenCalledWith(
      expect.objectContaining({ questionId: "q1", lang: "vi", aiGenerated: false }),
    );
  });

  it("returns a fresh cache entry without calling the LLM", async () => {
    const q = question();
    const { service, findCached, generateJson, upsert } = setup(q);
    findCached.mockResolvedValue({
      explanation: "cached",
      aiGenerated: false,
      sourceHash: explainSourceHash(sourceOf(q)),
    } as QuestionExplanationEntity);
    const res = await service.explainForUser("u1", "q1", { explainLang: "en" });
    expect(res.explanation).toBe("cached");
    expect(generateJson).not.toHaveBeenCalled();
    expect(upsert).not.toHaveBeenCalled();
    expect(findCached).toHaveBeenCalledWith("q1", "en");
  });

  it("regenerates when the question changed since it was cached", async () => {
    const { service, findCached, generateJson } = setup();
    findCached.mockResolvedValue({
      explanation: "old",
      aiGenerated: true,
      sourceHash: "stale",
    } as QuestionExplanationEntity);
    const res = await service.explainForUser("u1", "q1", { explainLang: "vi" });
    expect(generateJson).toHaveBeenCalledTimes(1);
    expect(res.aiGenerated).toBe(false);
    expect(res.warning).toBeUndefined();
  });

  it.each<{ answer: string[] | null }>([{ answer: null }, { answer: [] }])(
    "lets the AI solve a question without an answer ($answer) and warns",
    async ({ answer }) => {
      const { service, generateJson, upsert } = setup(question({ answer }));
      const res = await service.explainForUser("u1", "q1", {
        explainLang: "en",
        userAnswer: "12",
      });
      expect(res).toEqual({
        explanation: "Because the passage says twelve.",
        aiGenerated: true,
        warning: AI_SOLVED_WARNING.en,
        userCorrect: null,
      });
      const sent = (generateJson.mock.calls[0] as unknown[])[0] as { user: string };
      expect(JSON.parse(sent.user).officialAnswer).toBeNull();
      expect(upsert).toHaveBeenCalledWith(
        expect.objectContaining({ aiGenerated: true }),
      );
    },
  );

  it.each([
    [" 12 ", true],
    ["10", false],
  ])("reports userCorrect for userAnswer %p", async (userAnswer, expected) => {
    const { service } = setup();
    const res = await service.explainForUser("u1", "q1", {
      explainLang: "vi",
      userAnswer,
    });
    expect(res.userCorrect).toBe(expected);
  });

  it("forbids explaining before the user submitted the test", async () => {
    const { service, reviewAccess, generateJson } = setup();
    reviewAccess.mockResolvedValue("notSubmitted");
    await expect(
      service.explainForUser("u1", "q1", { explainLang: "vi" }),
    ).rejects.toBeInstanceOf(ForbiddenException);
    expect(reviewAccess).toHaveBeenCalledWith("u1", "t1");
    expect(generateJson).not.toHaveBeenCalled();
  });

  it("forbids explaining while the user is retaking the test", async () => {
    const { service, reviewAccess, generateJson } = setup();
    reviewAccess.mockResolvedValue("attemptOpen");
    await expect(
      service.explainForUser("u1", "q1", { explainLang: "vi" }),
    ).rejects.toThrow(/retaking/);
    expect(generateJson).not.toHaveBeenCalled();
  });

  it("calls the LLM once for concurrent requests on the same question", async () => {
    let release!: (v: { explanation: string }) => void;
    const { service, generateJson, upsert } = setup();
    generateJson.mockReturnValue(new Promise((r) => (release = r)));
    const a = service.explainForUser("u1", "q1", { explainLang: "vi" });
    const b = service.explainForUser("u2", "q1", { explainLang: "vi" });
    await new Promise((r) => setImmediate(r));
    release({ explanation: "once" });
    const [ra, rb] = await Promise.all([a, b]);
    expect(ra.explanation).toBe("once");
    expect(rb.explanation).toBe("once");
    expect(generateJson).toHaveBeenCalledTimes(1);
    expect(upsert).toHaveBeenCalledTimes(1);
  });

  it("treats a blank userAnswer as not sent", async () => {
    const { service } = setup();
    const res = await service.explainForUser("u1", "q1", { explainLang: "vi", userAnswer: "  " });
    expect(res.userCorrect).toBeNull();
  });

  it.each(["essay", "speaking"])("rejects %s questions", async (type) => {
    const { service, generateJson } = setup(
      question({ type: type as QuestionEntity["type"], answer: null }),
    );
    await expect(
      service.explainForUser("u1", "q1", { explainLang: "vi" }),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(generateJson).not.toHaveBeenCalled();
  });

  it("404s an unknown question", async () => {
    const { service } = setup(null);
    await expect(
      service.explainForUser("u1", "nope", { explainLang: "vi" }),
    ).rejects.toBeInstanceOf(NotFoundException);
  });

  it("does not cache when the LLM fails", async () => {
    const { service, generateJson, upsert } = setup();
    generateJson.mockRejectedValue(new Error("timeout"));
    await expect(
      service.explainForUser("u1", "q1", { explainLang: "vi" }),
    ).rejects.toThrow("timeout");
    expect(upsert).not.toHaveBeenCalled();
  });
});
