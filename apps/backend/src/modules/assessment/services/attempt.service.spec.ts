import {
  BadRequestException,
  ConflictException,
  NotFoundException,
  ServiceUnavailableException,
} from "@nestjs/common";
import type { AiGradingService } from "@modules/ai/services/ai-grading.service";
import type { AttemptEntity } from "@modules/assessment/entities/attempt.entity";
import type { TestEntity } from "@modules/assessment/entities/test.entity";
import type {
  AttemptRepository,
  FinalAnswer,
  FinalScore,
} from "@modules/assessment/repositories/attempt.repository";
import type { TestRepository } from "@modules/assessment/repositories/test.repository";
import { QueryFailedError } from "typeorm";
import { AttemptService } from "./attempt.service";

const NOW = new Date("2026-11-27T10:00:00Z");
const minutes = (n: number) => new Date(NOW.getTime() + n * 60_000);

const readingTest = {
  id: "t1",
  title: "Reading",
  skill: "reading",
  durationMin: 60,
  sections: [
    {
      position: 1,
      questions: [
        { id: "q1", position: 1, type: "mcq", answer: ["B"], prompt: "p" },
        { id: "q2", position: 2, type: "fill", answer: ["x"], prompt: "p" },
        { id: "q3", position: 3, type: "speaking", answer: null, prompt: "Talk" },
      ],
    },
  ],
} as unknown as TestEntity;

const writingTest = {
  id: "tw",
  title: "Writing",
  skill: "writing",
  durationMin: 60,
  sections: [
    {
      position: 1,
      questions: [
        { id: "w1", position: 1, type: "essay", taskType: "task1", answer: null, prompt: "Chart" },
        { id: "w2", position: 2, type: "essay", taskType: "task2", answer: null, prompt: "Opinion" },
      ],
    },
  ],
} as unknown as TestEntity;

const attempt = (over: Partial<AttemptEntity> = {}): AttemptEntity =>
  ({
    id: "a1",
    userId: "u1",
    testId: "t1",
    status: "in_progress",
    startedAt: minutes(-10),
    deadlineAt: minutes(50),
    submittedAt: null,
    raw: null,
    total: null,
    band: null,
    cefr: null,
    ...over,
  }) as AttemptEntity;

const setup = (opts: { test?: TestEntity; current?: AttemptEntity | null } = {}) => {
  const test = opts.test ?? readingTest;
  // Trạng thái attempt trong "DB": finalize thành công thì chuyển sang submitted.
  let stored: AttemptEntity | null = opts.current === undefined ? attempt() : opts.current;
  const attempts = {
    findInProgress: jest.fn().mockResolvedValue(null),
    findOwned: jest.fn(() => Promise.resolve(stored)),
    findOverdueObjective: jest.fn().mockResolvedValue([]),
    findAnswers: jest.fn().mockResolvedValue([]),
    findPage: jest.fn().mockResolvedValue({ rows: [], total: 0 }),
    createAttempt: jest.fn((userId, testId, startedAt, deadlineAt) =>
      Promise.resolve(attempt({ id: "new", userId, testId, startedAt, deadlineAt })),
    ),
    saveAnswer: jest.fn().mockResolvedValue(true),
    markHint: jest.fn().mockResolvedValue(true),
    claimForGrading: jest.fn().mockResolvedValue(true),
    releaseClaim: jest.fn().mockResolvedValue(undefined),
    finalize: jest.fn((_id: string, _score: FinalScore, _answers: FinalAnswer[]) => {
      if (stored) stored = { ...stored, status: "submitted" } as AttemptEntity;
      return Promise.resolve(true);
    }),
  };
  const tests = {
    findDetail: jest.fn().mockResolvedValue(test),
    findDetailWithRetired: jest.fn().mockResolvedValue(test),
  };
  const grading = {
    gradeWriting: jest.fn(),
    gradeSpeaking: jest.fn(),
  };
  const service = new AttemptService(
    attempts as unknown as AttemptRepository,
    tests as unknown as TestRepository,
    grading as unknown as AiGradingService,
  );
  return { service, attempts, tests, grading };
};

describe("AttemptService.start", () => {
  it("tạo bài mới với hạn = bây giờ + durationMin", async () => {
    const { service, attempts } = setup();
    const dto = await service.start("u1", "t1", NOW);
    expect(attempts.createAttempt).toHaveBeenCalledWith("u1", "t1", NOW, minutes(60));
    expect(dto).toMatchObject({ id: "new", status: "in_progress", deadlineAt: minutes(60) });
    expect(dto.items.every((i) => i.answer === null)).toBe(true);
  });

  it("đang có bài dở còn hạn → trả lại bài đó, không tạo mới", async () => {
    const { service, attempts } = setup();
    attempts.findInProgress.mockResolvedValue(attempt());
    attempts.findAnswers.mockResolvedValue([{ questionId: "q1", value: "B" }]);
    const dto = await service.start("u1", "t1", NOW);
    expect(attempts.createAttempt).not.toHaveBeenCalled();
    expect(dto.items[0]).toMatchObject({ questionId: "q1", value: "B", answer: null });
  });

  it("bài R/L dở đã quá hạn → tự nộp bài cũ rồi tạo bài mới", async () => {
    const { service, attempts } = setup();
    attempts.findInProgress.mockResolvedValue(attempt({ deadlineAt: minutes(-5) }));
    await service.start("u1", "t1", NOW);
    expect(attempts.finalize).toHaveBeenCalledWith("a1", expect.anything(), expect.anything());
    expect(attempts.createAttempt).toHaveBeenCalled();
  });

  it("đề không tồn tại → 404", async () => {
    const { service, tests } = setup();
    tests.findDetail.mockResolvedValue(null);
    await expect(service.start("u1", "x", NOW)).rejects.toThrow(NotFoundException);
  });
});

describe("AttemptService.saveAnswer", () => {
  it("lưu câu trả lời; chuỗi rỗng là xoá (null)", async () => {
    const { service, attempts } = setup();
    expect(await service.saveAnswer("u1", "a1", { questionId: "q1", value: "B" }, NOW)).toEqual({
      questionId: "q1",
      value: "B",
    });
    await service.saveAnswer("u1", "a1", { questionId: "q2", value: "  " }, NOW);
    expect(attempts.saveAnswer).toHaveBeenLastCalledWith("a1", "q2", null, null);
  });

  it("vẫn nhận trong 60 giây ân hạn sau deadline, quá nữa thì 409", async () => {
    const inGrace = setup({ current: attempt({ deadlineAt: new Date(NOW.getTime() - 30_000) }) });
    await expect(
      inGrace.service.saveAnswer("u1", "a1", { questionId: "q1", value: "B" }, NOW),
    ).resolves.toBeDefined();
    const late = setup({ current: attempt({ deadlineAt: new Date(NOW.getTime() - 61_000) }) });
    await expect(
      late.service.saveAnswer("u1", "a1", { questionId: "q1", value: "B" }, NOW),
    ).rejects.toThrow(ConflictException);
  });

  it("bài đã nộp → 409", async () => {
    const { service } = setup({ current: attempt({ status: "submitted" }) });
    await expect(service.saveAnswer("u1", "a1", { questionId: "q1", value: "B" }, NOW)).rejects.toThrow(
      ConflictException,
    );
  });

  it("câu không thuộc đề hoặc câu speaking → 400", async () => {
    const { service } = setup();
    await expect(service.saveAnswer("u1", "a1", { questionId: "zz", value: "B" }, NOW)).rejects.toThrow(
      BadRequestException,
    );
    await expect(service.saveAnswer("u1", "a1", { questionId: "q3", value: "B" }, NOW)).rejects.toThrow(
      BadRequestException,
    );
  });

  it("bài của người khác → 404", async () => {
    const { service } = setup({ current: null });
    await expect(service.saveAnswer("u2", "a1", { questionId: "q1", value: "B" }, NOW)).rejects.toThrow(
      NotFoundException,
    );
  });
});

describe("AttemptService.submit", () => {
  it("Reading: chấm, ghi một dòng cho mọi câu (bỏ trống tính sai) và trả kết quả có đáp án", async () => {
    const { service, attempts } = setup();
    attempts.findAnswers.mockResolvedValue([{ questionId: "q1", value: "b", grading: null }]);
    attempts.findOwned
      .mockResolvedValueOnce(attempt())
      .mockResolvedValueOnce(attempt({ status: "submitted", raw: 1, total: 2, band: 4, cefr: "B1" }));

    const dto = await service.submit("u1", "a1");

    expect(attempts.finalize).toHaveBeenCalledWith(
      "a1",
      // 1/2 câu → 20/40 → Reading 5.5
      expect.objectContaining({ raw: 1, total: 2, band: 5.5, cefr: "B2" }),
      [
        { questionId: "q1", value: "b", correct: true, grading: null },
        { questionId: "q2", value: null, correct: false, grading: null },
        { questionId: "q3", value: null, correct: null, grading: null },
      ],
    );
    expect(dto).toMatchObject({ status: "submitted", band: 4, cefr: "B1" });
  });

  it("nộp lại bài đã nộp → trả kết quả cũ, không chấm lại", async () => {
    const { service, attempts } = setup({ current: attempt({ status: "submitted", band: 6 }) });
    const dto = await service.submit("u1", "a1");
    expect(attempts.finalize).not.toHaveBeenCalled();
    expect(dto.band).toBe(6);
  });

  it("Writing: chấm từng bài bằng AI; bài trống hoặc bị từ chối tính 0 kèm lý do", async () => {
    const { service, attempts, grading } = setup({
      test: writingTest,
      current: attempt({ testId: "tw" }),
    });
    attempts.findAnswers.mockResolvedValue([
      { questionId: "w2", value: "A long essay", grading: null },
    ]);
    grading.gradeWriting.mockResolvedValue({ overall: 7, criteria: [], errors: [], improvedVersion: "" });

    await service.submit("u1", "a1", "en");

    expect(grading.gradeWriting).toHaveBeenCalledTimes(1);
    expect(grading.gradeWriting).toHaveBeenCalledWith({
      taskType: "task2",
      prompt: "Opinion",
      essay: "A long essay",
      explainLang: "en",
    });
    const [, score, answers] = attempts.finalize.mock.calls[0];
    // (0 + 2×7) / 3 = 4.67 → 4.5
    expect(score).toMatchObject({ band: 4.5, cefr: "B1", raw: null, total: null });
    expect(answers[0].grading).toEqual({ error: expect.any(String) });
  });

  it("Writing: AI từ chối bài (400) → band 0 cho bài đó; AI lỗi khác → báo lỗi, chưa nộp", async () => {
    const rejected = setup({ test: writingTest, current: attempt({ testId: "tw" }) });
    rejected.attempts.findAnswers.mockResolvedValue([
      { questionId: "w1", value: "short", grading: null },
    ]);
    rejected.grading.gradeWriting.mockRejectedValue(new BadRequestException("Bài quá ngắn"));
    await rejected.service.submit("u1", "a1");
    expect(rejected.attempts.finalize.mock.calls[0][1]).toMatchObject({ band: 0 });

    const down = setup({ test: writingTest, current: attempt({ testId: "tw" }) });
    down.attempts.findAnswers.mockResolvedValue([{ questionId: "w1", value: "essay", grading: null }]);
    down.grading.gradeWriting.mockRejectedValue(new ServiceUnavailableException());
    await expect(down.service.submit("u1", "a1")).rejects.toThrow(ServiceUnavailableException);
    expect(down.attempts.finalize).not.toHaveBeenCalled();
    // Trả bài về in_progress để nộp lại được.
    expect(down.attempts.releaseClaim).toHaveBeenCalledWith("a1");
  });
});

describe("AttemptService tự nộp bài quá hạn", () => {
  it("GET bài Reading quá hạn → tự nộp", async () => {
    const { service, attempts } = setup({ current: attempt({ deadlineAt: minutes(-5) }) });
    await service.get("u1", "a1", NOW);
    expect(attempts.finalize).toHaveBeenCalled();
  });

  it("GET bài Writing quá hạn → không tự chấm (cần gọi AI), chờ người dùng nộp", async () => {
    const { service, attempts, grading } = setup({
      test: writingTest,
      current: attempt({ testId: "tw", deadlineAt: minutes(-5) }),
    });
    await service.get("u1", "a1", NOW);
    expect(attempts.finalize).not.toHaveBeenCalled();
    expect(grading.gradeWriting).not.toHaveBeenCalled();
  });

  it("danh sách: tự nộp các bài R/L quá hạn trước khi trả về", async () => {
    const { service, attempts } = setup();
    attempts.findOverdueObjective.mockResolvedValue([attempt({ deadlineAt: minutes(-5) })]);
    const page = await service.list("u1", {}, NOW);
    expect(attempts.finalize).toHaveBeenCalledTimes(1);
    expect(page).toMatchObject({ items: [], total: 0, page: 1, size: 20, totalPages: 0 });
  });
});

describe("AttemptService.saveSpeaking", () => {
  it("chấm câu speaking và lưu transcript + kết quả", async () => {
    const { service, attempts, grading } = setup();
    const result = { transcript: "I live in Hanoi", overall: 6.5, criteria: [], pronunciation: null, feedback: "" };
    grading.gradeSpeaking.mockResolvedValue(result);
    const audio = Buffer.from("wav");
    await expect(
      service.saveSpeaking("u1", "a1", "q3", audio, { mode: "casual", explainLang: "vi" }, NOW),
    ).resolves.toBe(result);
    expect(grading.gradeSpeaking).toHaveBeenCalledWith(audio, {
      questionText: "Talk",
      mode: "casual",
      explainLang: "vi",
    });
    expect(attempts.saveAnswer).toHaveBeenCalledWith("a1", "q3", "I live in Hanoi", result);
  });

  it("câu không phải speaking → 400", async () => {
    const { service } = setup();
    await expect(
      service.saveSpeaking("u1", "a1", "q1", Buffer.from(""), { mode: "casual", explainLang: "vi" }, NOW),
    ).rejects.toThrow(BadRequestException);
  });
});

describe("AttemptService: chống chạy đua", () => {
  it("nộp 2 lần cùng lúc: request không giữ được bài → không chấm, trả 409 'đang chấm'", async () => {
    const { service, attempts, grading } = setup({ test: writingTest, current: attempt({ testId: "tw" }) });
    attempts.claimForGrading.mockResolvedValue(false);
    await expect(service.submit("u1", "a1")).rejects.toThrow(ConflictException);
    expect(grading.gradeWriting).not.toHaveBeenCalled();
    expect(attempts.findAnswers).not.toHaveBeenCalled();
  });

  it("đọc đáp án sau khi đã giữ bài (không chấm trên dữ liệu cũ)", async () => {
    const { service, attempts } = setup();
    await service.submit("u1", "a1", "vi", NOW);
    expect(attempts.claimForGrading.mock.invocationCallOrder[0]).toBeLessThan(
      attempts.findAnswers.mock.invocationCallOrder[0],
    );
    expect(attempts.finalize.mock.calls[0][1]).toMatchObject({ submittedAt: NOW });
  });

  it("lưu câu trả lời khi bài vừa bị nộp/giữ để chấm → 409", async () => {
    const { service, attempts } = setup();
    attempts.saveAnswer.mockResolvedValue(false);
    await expect(service.saveAnswer("u1", "a1", { questionId: "q1", value: "B" }, NOW)).rejects.toThrow(
      ConflictException,
    );
  });

  it("chấm speaking xong nhưng bài đã nộp trong lúc chấm → 409, kết quả bị bỏ", async () => {
    const { service, attempts, grading } = setup();
    grading.gradeSpeaking.mockResolvedValue({ transcript: "t", overall: 6 });
    attempts.saveAnswer.mockResolvedValue(false);
    await expect(
      service.saveSpeaking("u1", "a1", "q3", Buffer.from(""), { mode: "casual", explainLang: "vi" }, NOW),
    ).rejects.toThrow(ConflictException);
  });

  it("bấm bắt đầu 2 lần: unique index chặn bài thứ 2 → trả bài đã tạo", async () => {
    const { service, attempts } = setup();
    const err = new QueryFailedError("INSERT", [], Object.assign(new Error("dup"), { code: "23505" }));
    attempts.createAttempt.mockRejectedValue(err);
    attempts.findInProgress.mockResolvedValueOnce(null).mockResolvedValueOnce(attempt({ id: "winner" }));
    expect((await service.start("u1", "t1", NOW)).id).toBe("winner");
  });

  it("lỗi DB khác khi tạo bài → báo lỗi, không nuốt", async () => {
    const { service, attempts } = setup();
    attempts.createAttempt.mockRejectedValue(new Error("db down"));
    await expect(service.start("u1", "t1", NOW)).rejects.toThrow("db down");
  });

  it("bắt đầu lại đề Writing có bài cũ quá hạn → chấm bài cũ bằng AI, ghi giờ nộp = deadline", async () => {
    const old = attempt({ testId: "tw", deadlineAt: minutes(-5) });
    const { service, attempts, grading } = setup({ test: writingTest, current: old });
    attempts.findInProgress.mockResolvedValue(old);
    attempts.findAnswers.mockResolvedValue([{ questionId: "w2", value: "essay", grading: null }]);
    grading.gradeWriting.mockResolvedValue({ overall: 6, criteria: [], errors: [], improvedVersion: "" });
    await service.start("u1", "tw", NOW);
    expect(grading.gradeWriting).toHaveBeenCalled();
    expect(attempts.finalize.mock.calls[0][1]).toMatchObject({ submittedAt: minutes(-5) });
    expect(attempts.createAttempt).toHaveBeenCalled();
  });
});

describe("AttemptService.useHint", () => {
  it("ghi nhận mức gợi ý và trả câu kèm section", async () => {
    const { service, attempts } = setup();
    const res = await service.useHint("u1", "a1", "q2", 2, minutes(5));
    expect(attempts.markHint).toHaveBeenCalledWith("a1", "q2", 2);
    expect(res.question.id).toBe("q2");
    expect(res.section.position).toBe(1);
  });

  it("câu speaking/essay → 400, không ghi nhận", async () => {
    const { service, attempts } = setup();
    await expect(service.useHint("u1", "a1", "q3", 1, minutes(5))).rejects.toBeInstanceOf(BadRequestException);
    expect(attempts.markHint).not.toHaveBeenCalled();
  });

  it("bài đã nộp hoặc quá hạn → 409", async () => {
    const submitted = setup({ current: attempt({ status: "submitted" }) });
    await expect(submitted.service.useHint("u1", "a1", "q1", 1, minutes(5))).rejects.toBeInstanceOf(ConflictException);
    const late = setup();
    await expect(late.service.useHint("u1", "a1", "q1", 1, minutes(62))).rejects.toBeInstanceOf(ConflictException);
  });

  it("bài vừa bị nộp trong lúc đó (markHint false) → 409", async () => {
    const { service, attempts } = setup();
    attempts.markHint.mockResolvedValue(false);
    await expect(service.useHint("u1", "a1", "q1", 1, minutes(5))).rejects.toBeInstanceOf(ConflictException);
  });
});
