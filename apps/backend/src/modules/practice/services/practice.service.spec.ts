import {
  BadGatewayException,
  BadRequestException,
  ConflictException,
  NotFoundException,
} from "@nestjs/common";
import type { PracticeItemEntity } from "@modules/practice/entities/practice-item.entity";
import type { PracticeQuestionEntity } from "@modules/practice/entities/practice-question.entity";
import type { PracticeSessionEntity } from "@modules/practice/entities/practice-session.entity";
import type { PracticeQuestionRepository } from "@modules/practice/repositories/practice-question.repository";
import type {
  NewSession,
  PracticeSessionRepository,
  RecordedAnswer,
} from "@modules/practice/repositories/practice-session.repository";
import type { StatsRepository } from "@modules/stats/repositories/stats.repository";
import type { PracticeExplainService } from "./practice-explain.service";
import type { QuizGeneratorService } from "./quiz-generator.service";
import { PracticeService } from "./practice.service";

const T0 = new Date("2026-11-28T00:00:00Z");
const at = (sec: number) => new Date(T0.getTime() + sec * 1000);

const question = (id: string, answer = "were"): PracticeQuestionEntity =>
  ({
    id,
    type: "mcq",
    prompt: `${id} ___`,
    options: ["am", "were", "is"],
    answer: [answer],
    tags: ["conditionals"],
    explanations: {},
  }) as unknown as PracticeQuestionEntity;

const item = (position: number, over: Partial<PracticeItemEntity> = {}): PracticeItemEntity =>
  ({
    questionId: `q${position}`,
    position,
    value: null,
    correct: null,
    timedOut: false,
    answeredAt: null,
    question: question(`q${position}`),
    ...over,
  }) as unknown as PracticeItemEntity;

const session = (over: Partial<PracticeSessionEntity> = {}): PracticeSessionEntity =>
  ({
    id: "s1",
    userId: "u1",
    source: "bank",
    topic: null,
    secondsPerQuestion: 20,
    explainLang: "vi",
    focusTags: [],
    retryOfId: null,
    startedAt: T0,
    finishedAt: null,
    items: [item(1), item(2), item(3)],
    ...over,
  }) as unknown as PracticeSessionEntity;

function setup(current: PracticeSessionEntity | null = session()) {
  const markHint = jest.fn((_s: string, _q: string, _l: number) => Promise.resolve(true));
  const findOwned = jest.fn((_id: string, _u: string) => Promise.resolve(current));
  const createWithItems = jest.fn((_s: NewSession, _ids: readonly string[]) =>
    Promise.resolve("s1"),
  );
  const recordAnswer = jest.fn((_id: string, _a: RecordedAnswer) =>
    Promise.resolve({ recorded: true, finished: false }),
  );
  const pickBankIds = jest.fn(
    (_u: string, n: number, _tags: readonly string[] | null, _ex?: readonly string[]) =>
      Promise.resolve(["b1", "b2", "b3"].slice(0, n)),
  );
  const findTopics = jest.fn(() =>
    Promise.resolve([
      { tag: "conditionals", count: 20 },
      { tag: "tenses", count: 20 },
    ]),
  );
  const saveGenerated = jest.fn(() => Promise.resolve(["ai1"]));
  const findWeakTags = jest.fn(() => Promise.resolve([] as { tag: string; total: number; correct: number }[]));
  const explainWithin = jest.fn(() => Promise.resolve<string | null>("vì ..."));
  const generate = jest.fn(() =>
    Promise.resolve([
      { type: "mcq", prompt: "If I ___ you", options: ["am", "were", "is"], answer: ["were"], tags: ["conditionals"], explanation: null },
    ]),
  );
  const service = new PracticeService(
    { findOwned, createWithItems, recordAnswer, markHint } as unknown as PracticeSessionRepository,
    { pickBankIds, findTopics, saveGenerated } as unknown as PracticeQuestionRepository,
    { findWeakTags } as unknown as StatsRepository,
    { explainWithin } as unknown as PracticeExplainService,
    { generate } as unknown as QuizGeneratorService,
  );
  return {
    service, findOwned, createWithItems, recordAnswer, markHint, pickBankIds,
    saveGenerated, findWeakTags, explainWithin, generate,
  };
}

describe("PracticeService.create", () => {
  it("bank: picks by topic tag and never returns answers", async () => {
    const { service, pickBankIds, createWithItems } = setup();
    const res = await service.create("u1", { source: "bank", topic: "conditionals", count: 2 }, T0);
    expect(pickBankIds).toHaveBeenCalledWith("u1", 2, ["conditionals"]);
    expect(createWithItems.mock.calls[0][1]).toEqual(["b1", "b2"]);
    expect(createWithItems.mock.calls[0][0]).toMatchObject({ explainLang: "vi", secondsPerQuestion: null });
    expect(res.items.every((i) => i.answer === null && i.correct === null)).toBe(true);
  });

  it("bank: 400 when nothing matches the topic", async () => {
    const { service, pickBankIds } = setup();
    pickBankIds.mockResolvedValue([]);
    await expect(
      service.create("u1", { source: "bank", topic: "nope", count: 5 }, T0),
    ).rejects.toBeInstanceOf(BadRequestException);
  });

  it("weak: focuses on weak tags present in the bank, then tops up", async () => {
    const { service, findWeakTags, pickBankIds, createWithItems } = setup();
    findWeakTags.mockResolvedValue([
      { tag: "tfng", total: 9, correct: 1 },
      { tag: "conditionals", total: 6, correct: 2 },
    ]);
    pickBankIds.mockResolvedValueOnce(["c1"]).mockResolvedValueOnce(["r1", "r2"]);
    await service.create("u1", { source: "weak", topic: "ignored", count: 3 }, T0);
    expect(pickBankIds).toHaveBeenNthCalledWith(1, "u1", 3, ["conditionals"]);
    expect(pickBankIds).toHaveBeenNthCalledWith(2, "u1", 2, null, ["c1"]);
    expect(createWithItems.mock.calls[0][0]).toMatchObject({ focusTags: ["conditionals"], topic: null });
    expect(createWithItems.mock.calls[0][1]).toEqual(["c1", "r1", "r2"]);
  });

  it("weak: without enough data falls back to random bank questions", async () => {
    const { service, pickBankIds, createWithItems } = setup();
    await service.create("u1", { source: "weak", count: 2 }, T0);
    expect(pickBankIds).toHaveBeenCalledTimes(1);
    expect(pickBankIds).toHaveBeenCalledWith("u1", 2, null, []);
    expect(createWithItems.mock.calls[0][0].focusTags).toEqual([]);
  });

  it("ai: passes topic, count, language and bank tags to the generator and stores the result", async () => {
    const { service, saveGenerated, generate } = setup();
    await service.create("u1", { source: "ai", topic: "travel", count: 5, explainLang: "en" }, T0);
    expect(generate).toHaveBeenCalledWith("travel", 5, "en", ["conditionals", "tenses"]);
    const [, topic, lang, clean] = saveGenerated.mock.calls[0] as unknown as [string, string, string, { prompt: string }[]];
    expect(topic).toBe("travel");
    expect(lang).toBe("en");
    expect(clean.map((q) => q.prompt)).toEqual(["If I ___ you"]);
  });

  it("ai: one generation per user at a time", async () => {
    const { service, generate } = setup();
    let release!: () => void;
    generate.mockReturnValueOnce(
      new Promise((r) => (release = () => r([{ type: "mcq", prompt: "x ___", options: ["a", "b", "c"], answer: ["a"], tags: [], explanation: null }]))),
    );
    const first = service.create("u1", { source: "ai", count: 1 }, T0);
    await new Promise((r) => setImmediate(r));
    await expect(service.create("u1", { source: "ai", count: 1 }, T0)).rejects.toThrow(/being generated/);
    release();
    await first;
    await expect(service.create("u1", { source: "ai", count: 1 }, T0)).resolves.toBeDefined();
  });

  it("ai: 502 when nothing valid comes back", async () => {
    const { service, generate } = setup();
    generate.mockResolvedValue([]);
    await expect(
      service.create("u1", { source: "ai", count: 3 }, T0),
    ).rejects.toBeInstanceOf(BadGatewayException);
  });
});

describe("PracticeService.answer", () => {
  it("scores a correct answer in time and returns answer + explanation", async () => {
    const { service, recordAnswer } = setup();
    const res = await service.answer("u1", "s1", { questionId: "q1", value: " Were " }, at(10));
    expect(res).toEqual({
      questionId: "q1",
      correct: true,
      timedOut: false,
      answer: ["were"],
      explanation: "vì ...",
      finished: false,
      score: { correct: 1, answered: 1, total: 3 },
    });
    expect(recordAnswer).toHaveBeenCalledWith(
      "s1",
      { position: 1, value: "Were", correct: true, timedOut: false, answeredAt: at(10) },
    );
  });

  it("marks a late answer wrong even if it matches", async () => {
    const { service } = setup();
    const res = await service.answer("u1", "s1", { questionId: "q1", value: "were" }, at(24));
    expect(res.correct).toBe(false);
    expect(res.timedOut).toBe(true);
  });

  it("untimed sessions never time out", async () => {
    const { service } = setup(session({ secondsPerQuestion: null }));
    const res = await service.answer("u1", "s1", { questionId: "q1", value: "were" }, at(9999));
    expect(res.correct).toBe(true);
  });

  it("409 when answering ahead of an unanswered question (no skipping, no answer leak)", async () => {
    const { service, recordAnswer, explainWithin } = setup();
    await expect(
      service.answer("u1", "s1", { questionId: "q3", value: "were" }, at(5)),
    ).rejects.toThrow(/order/);
    expect(recordAnswer).not.toHaveBeenCalled();
    expect(explainWithin).not.toHaveBeenCalled();
  });

  it("the next question is timed from the previous answer", async () => {
    const { service } = setup(session({ items: [item(1, { answeredAt: at(30), correct: true }), item(2)] }));
    const ok = await service.answer("u1", "s1", { questionId: "q2", value: "were" }, at(52));
    expect(ok).toMatchObject({ correct: true, timedOut: false, score: { correct: 2, answered: 2, total: 2 } });
  });

  it("an empty value in a timed session counts as timed out", async () => {
    const { service } = setup();
    const res = await service.answer("u1", "s1", { questionId: "q1", value: "  " }, at(1));
    expect(res).toMatchObject({ correct: false, timedOut: true });
  });

  it("an empty value in an untimed session is just wrong", async () => {
    const { service } = setup(session({ secondsPerQuestion: null }));
    const res = await service.answer("u1", "s1", { questionId: "q1", value: "" }, at(1));
    expect(res).toMatchObject({ correct: false, timedOut: false });
  });

  it("409 when the question was already answered", async () => {
    const { service } = setup(session({ items: [item(1, { answeredAt: at(1), correct: true })] }));
    await expect(
      service.answer("u1", "s1", { questionId: "q1", value: "were" }, at(2)),
    ).rejects.toBeInstanceOf(ConflictException);
  });

  it("409 when a concurrent request answered first", async () => {
    const { service, recordAnswer } = setup();
    recordAnswer.mockResolvedValue({ recorded: false, finished: false });
    await expect(
      service.answer("u1", "s1", { questionId: "q1", value: "were" }, at(2)),
    ).rejects.toBeInstanceOf(ConflictException);
  });

  it("still returns the result when the explanation is unavailable", async () => {
    const { service, explainWithin } = setup();
    explainWithin.mockResolvedValue(null);
    const res = await service.answer("u1", "s1", { questionId: "q1", value: "were" }, at(2));
    expect(res).toMatchObject({ correct: true, explanation: null });
  });

  it("400 for a question outside the session, 404 for someone else's session", async () => {
    await expect(
      setup().service.answer("u1", "s1", { questionId: "zz", value: "a" }, at(1)),
    ).rejects.toBeInstanceOf(BadRequestException);
    await expect(
      setup(null).service.answer("u2", "s1", { questionId: "q1", value: "a" }, at(1)),
    ).rejects.toBeInstanceOf(NotFoundException);
  });
});

describe("PracticeService.retry", () => {
  it("creates a session from the wrong answers in order", async () => {
    const s = session({
      items: [
        item(1, { answeredAt: at(1), correct: true }),
        item(2, { answeredAt: at(2), correct: false }),
        item(3, { answeredAt: at(3), correct: false, timedOut: true }),
      ],
    });
    const { service, createWithItems } = setup(s);
    await service.retry("u1", "s1", T0);
    expect(createWithItems.mock.calls[0][1]).toEqual(["q2", "q3"]);
    expect(createWithItems.mock.calls[0][0]).toMatchObject({ retryOfId: "s1", secondsPerQuestion: 20 });
  });

  it("400 when there is nothing to retry", async () => {
    const { service } = setup();
    await expect(service.retry("u1", "s1", T0)).rejects.toBeInstanceOf(BadRequestException);
  });
});

describe("PracticeService.useHint", () => {
  it("records the hint on the current question and returns it with the session language", async () => {
    const { service, markHint } = setup();
    const res = await service.useHint("u1", "s1", "q1", 2, at(5));
    expect(markHint).toHaveBeenCalledWith("s1", "q1", 2);
    expect(res).toMatchObject({ question: { id: "q1" }, lang: "vi" });
  });

  it("409 for a later question (only the current one)", async () => {
    const { service, markHint } = setup();
    await expect(service.useHint("u1", "s1", "q2", 1, at(5))).rejects.toThrow(/order/);
    expect(markHint).not.toHaveBeenCalled();
  });

  it("409 once the time for the question is up", async () => {
    const { service, markHint } = setup();
    await expect(service.useHint("u1", "s1", "q1", 1, at(60))).rejects.toThrow(/Time is up/);
    expect(markHint).not.toHaveBeenCalled();
  });

  it("409 when the question was answered meanwhile", async () => {
    const { service, markHint } = setup();
    markHint.mockResolvedValue(false);
    await expect(service.useHint("u1", "s1", "q1", 1, at(5))).rejects.toBeInstanceOf(ConflictException);
  });
});
