import type {
  DailyCardDto,
  DailyQuestionDto,
} from "@modules/daily/dto/daily.dto";
import type { DailyEntity } from "@modules/daily/entities/daily.entity";
import type { DailyRepository } from "@modules/daily/repositories/daily.repository";
import type { VocabService } from "@modules/vocab/services/vocab.service";
import { DailyService } from "./daily.service";

const at = (iso: string) => new Date(iso);
// 03:00 UTC = 10:00 giờ VN, cùng ngày dương lịch
const DAY1 = at("2026-11-26T03:00:00Z");
const DAY1_LATER = at("2026-11-26T15:00:00Z");
const DAY2 = at("2026-11-27T03:00:00Z");
const DAY4 = at("2026-11-29T03:00:00Z");

let seq = 0;
const card = (): DailyCardDto => ({
  id: `c${++seq}`,
  word: `w${seq}`,
  ipa: "/x/",
  pos: "n",
  meaningVi: "x",
  example: "x",
  cefr: "B1",
});
const question = (): DailyQuestionDto => ({
  id: `q${++seq}`,
  type: "mcq",
  prompt: "x ___",
  options: ["a", "b"],
  answer: ["a"],
  tags: ["t"],
});

/** Repo + VocabService giả trong RAM, mỗi lần chọn trả bộ mới (để kiểm tra "cùng ngày = bộ cũ"). */
function makeService(): DailyService {
  const rows = new Map<string, DailyEntity>();
  const key = (u: string, d: string) => `${u}:${d}`;
  const repo = {
    findDay: (u: string, d: string) =>
      Promise.resolve(rows.get(key(u, d)) ?? null),
    createIfAbsent: (
      u: string,
      d: string,
      words: DailyCardDto[],
      questions: DailyQuestionDto[],
    ) => {
      const row =
        rows.get(key(u, d)) ??
        ({
          id: key(u, d),
          userId: u,
          date: d,
          words,
          questions,
          done: false,
          streak: 0,
        } as DailyEntity);
      rows.set(key(u, d), row);
      return Promise.resolve(row);
    },
    markDone: (id: string, streak: number) => {
      const row = rows.get(id)!;
      if (row.done) return Promise.resolve(false);
      Object.assign(row, { done: true, streak });
      return Promise.resolve(true);
    },
    pickBankQuestions: (n: number) =>
      Promise.resolve(Array.from({ length: n }, question)),
  } as unknown as DailyRepository;
  const vocab = {
    pickNew: (_u: string, n: number) =>
      Promise.resolve(Array.from({ length: n }, card)),
  } as unknown as VocabService;
  return new DailyService(repo, vocab);
}

describe("DailyService", () => {
  let service: DailyService;
  beforeEach(() => {
    service = makeService();
  });

  describe("getToday", () => {
    it("trả đúng số từ và số câu yêu cầu, ngày theo giờ VN", async () => {
      const today = await service.getToday(
        "u1",
        { words: 2, questions: 3 },
        DAY1,
      );
      expect(today.date).toBe("2026-11-26");
      expect(today.words).toHaveLength(2);
      expect(today.questions).toHaveLength(3);
      expect(today).toMatchObject({ done: false, streak: 0 });
    });

    it("mặc định 5 từ, 5 câu", async () => {
      const today = await service.getToday("u1", {}, DAY1);
      expect(today.words).toHaveLength(5);
      expect(today.questions).toHaveLength(5);
    });

    it("gọi lại trong cùng ngày trả đúng bộ cũ", async () => {
      const a = await service.getToday("u1", {}, DAY1);
      const b = await service.getToday("u1", {}, DAY1_LATER);
      expect(b.words.map((w) => w.id)).toEqual(a.words.map((w) => w.id));
      expect(b.questions.map((q) => q.id)).toEqual(
        a.questions.map((q) => q.id),
      );
    });
  });

  describe("complete + streak", () => {
    it("lần đầu hoàn thành => streak 1, done = true", async () => {
      expect(await service.complete("u1", DAY1)).toEqual({ streak: 1 });
      expect(await service.getToday("u1", {}, DAY1)).toMatchObject({
        done: true,
        streak: 1,
      });
    });

    it("gọi complete 2 lần trong ngày không tăng thêm", async () => {
      await service.complete("u1", DAY1);
      expect(await service.complete("u1", DAY1_LATER)).toEqual({ streak: 1 });
    });

    it("ngày liên tiếp => streak tăng", async () => {
      await service.complete("u1", DAY1);
      expect(await service.complete("u1", DAY2)).toEqual({ streak: 2 });
    });

    it("bỏ 1 ngày => getToday trả streak 0, complete bắt đầu lại từ 1", async () => {
      await service.complete("u1", DAY1);
      await service.complete("u1", DAY2);
      expect(await service.getToday("u1", {}, DAY4)).toMatchObject({
        done: false,
        streak: 0,
      });
      expect(await service.complete("u1", DAY4)).toEqual({ streak: 1 });
    });

    it("hôm qua đã hoàn thành, hôm nay chưa => vẫn hiện streak hiện tại", async () => {
      await service.complete("u1", DAY1);
      expect(await service.getToday("u1", {}, DAY2)).toMatchObject({
        done: false,
        streak: 1,
      });
    });

    it("streak tách riêng từng người dùng", async () => {
      await service.complete("u1", DAY1);
      expect(await service.getToday("u2", {}, DAY1)).toMatchObject({
        done: false,
        streak: 0,
      });
    });
  });
});
