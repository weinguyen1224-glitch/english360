import "reflect-metadata";
import { BadRequestException } from "@nestjs/common";
import type { LlmService } from "@modules/ai/services/llm.service";
import type { AttemptService } from "@modules/assessment/services/attempt.service";
import { fallbackHint, hintLeaksAnswer, hintSourceHash } from "@modules/practice/common/hint";
import type { QuestionHintEntity } from "@modules/practice/entities/question-hint.entity";
import type {
  HintKey,
  QuestionHintRepository,
} from "@modules/practice/repositories/question-hint.repository";
import type { PracticeService } from "./practice.service";
import { HintService } from "./hint.service";

const testQuestion = {
  id: "q1",
  type: "fill",
  prompt: "Group study rooms are on the ___ floor.",
  options: null,
  answer: ["third", "3rd"],
};
const section = { passage: "Rooms on the third floor can be booked." };
const practiceQuestion = {
  id: "p1",
  type: "mcq",
  prompt: "If I ___ you",
  options: ["am", "were", "is"],
  answer: ["were"],
};

function setup(llmHints: (string | Error)[] = ["Tìm đoạn [1] nói về phòng học nhóm."]) {
  const useHintAttempt = jest.fn(() => Promise.resolve({ question: testQuestion, section }));
  const useHintSession = jest.fn(() => Promise.resolve({ question: practiceQuestion, lang: "en" }));
  const findCached = jest.fn((_k: HintKey): Promise<QuestionHintEntity | null> => Promise.resolve(null));
  const upsert = jest.fn((_k: HintKey, _h: string, _f: boolean, _s: string) => Promise.resolve());
  let i = 0;
  const generateJson = jest.fn(() => {
    const r = llmHints[Math.min(i++, llmHints.length - 1)];
    return r instanceof Error ? Promise.reject(r) : Promise.resolve({ hint: r });
  });
  const service = new HintService(
    { useHint: useHintAttempt } as unknown as AttemptService,
    { useHint: useHintSession } as unknown as PracticeService,
    { findCached, upsert } as unknown as QuestionHintRepository,
    { generateJson } as unknown as LlmService,
  );
  return { service, useHintAttempt, useHintSession, findCached, upsert, generateJson };
}

describe("HintService", () => {
  it.each([[{}], [{ attemptId: "a1", sessionId: "s1" }]])(
    "400 unless exactly one of attemptId/sessionId (%p)",
    async (ctx) => {
      await expect(
        setup().service.hint("u1", "q1", { level: 1, ...ctx }),
      ).rejects.toBeInstanceOf(BadRequestException);
    },
  );

  it("attempt: records the hint, generates with the passage and caches it", async () => {
    const { service, useHintAttempt, upsert, generateJson } = setup();
    const res = await service.hint("u1", "q1", { level: 2, attemptId: "a1" });
    expect(res).toEqual({ hint: "Tìm đoạn [1] nói về phòng học nhóm.", level: 2 });
    expect(useHintAttempt).toHaveBeenCalledWith("u1", "a1", "q1", 2);
    const sent = (generateJson.mock.calls[0] as unknown[])[0] as { system: string; user: string; fixture: string };
    expect(sent.fixture).toBe("hint");
    expect(sent.system).toMatch(/paragraph numbers/);
    expect(JSON.parse(sent.user).passage).toMatch(/^\[1\]/);
    expect(upsert).toHaveBeenCalledWith(
      { kind: "test", questionId: "q1", level: 2, lang: "vi" },
      "Tìm đoạn [1] nói về phòng học nhóm.",
      false,
      expect.any(String),
    );
  });

  it("session: uses the session language and no passage", async () => {
    const { service, useHintSession, upsert } = setup(["Câu điều kiện loại 2."]);
    await service.hint("u1", "p1", { level: 1, sessionId: "s1" });
    expect(useHintSession).toHaveBeenCalledWith("u1", "s1", "p1", 1);
    expect(upsert.mock.calls[0][0]).toEqual({ kind: "practice", questionId: "p1", level: 1, lang: "en" });
  });

  it("returns a fresh cached hint without calling the LLM, but still records usage", async () => {
    const { service, findCached, generateJson, useHintAttempt } = setup();
    findCached.mockResolvedValue({
      hint: "cached",
      sourceHash: hintSourceHash({ ...testQuestion, passage: section.passage }),
    } as QuestionHintEntity);
    const res = await service.hint("u1", "q1", { level: 1, attemptId: "a1" });
    expect(res.hint).toBe("cached");
    expect(generateJson).not.toHaveBeenCalled();
    expect(useHintAttempt).toHaveBeenCalled();
  });

  it("never returns a hint that contains the answer: retries, then falls back", async () => {
    const { service, generateJson, upsert } = setup([
      "Đáp án là third.",
      "Hãy điền 3rd vào chỗ trống.",
    ]);
    const res = await service.hint("u1", "q1", { level: 2, attemptId: "a1" });
    expect(generateJson).toHaveBeenCalledTimes(2);
    expect(res.hint).toBe(fallbackHint(2, "vi", true));
    expect(hintLeaksAnswer(res.hint, testQuestion.answer)).toBe(false);
    expect(upsert.mock.calls[0][2]).toBe(true);
  });

  it("uses the second attempt when the first leaks", async () => {
    const { service } = setup(["Chọn were.", "Nhớ cấu trúc câu điều kiện loại 2 với chủ ngữ I."]);
    const res = await service.hint("u1", "p1", { level: 1, sessionId: "s1" });
    expect(res.hint).toBe("Nhớ cấu trúc câu điều kiện loại 2 với chủ ngữ I.");
  });

  it("retries the LLM when the cached hint is an old fallback", async () => {
    const { service, findCached, generateJson } = setup(["Gợi ý mới từ AI."]);
    findCached.mockResolvedValue({
      hint: "fallback cũ",
      fallback: true,
      updatedAt: new Date(Date.now() - 2 * 60 * 60_000),
      sourceHash: hintSourceHash({ ...practiceQuestion, passage: null }),
    } as QuestionHintEntity);
    const res = await service.hint("u1", "p1", { level: 1, sessionId: "s1" });
    expect(generateJson).toHaveBeenCalledTimes(1);
    expect(res.hint).toBe("Gợi ý mới từ AI.");
  });

  it("keeps a recent fallback without calling the LLM", async () => {
    const { service, findCached, generateJson } = setup();
    findCached.mockResolvedValue({
      hint: "fallback mới",
      fallback: true,
      updatedAt: new Date(),
      sourceHash: hintSourceHash({ ...practiceQuestion, passage: null }),
    } as QuestionHintEntity);
    expect((await service.hint("u1", "p1", { level: 1, sessionId: "s1" })).hint).toBe("fallback mới");
    expect(generateJson).not.toHaveBeenCalled();
  });

  it("falls back when the LLM fails", async () => {
    const { service } = setup([new Error("timeout")]);
    const res = await service.hint("u1", "p1", { level: 1, sessionId: "s1", lang: "vi" });
    expect(res.hint).toBe(fallbackHint(1, "vi", false));
  });
});
