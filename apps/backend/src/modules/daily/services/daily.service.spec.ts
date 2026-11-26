import { DailyService } from "./daily.service";

const at = (iso: string) => new Date(iso);
// 03:00 UTC = 10:00 giờ VN, cùng ngày dương lịch
const DAY1 = at("2026-11-26T03:00:00Z");
const DAY1_LATER = at("2026-11-26T15:00:00Z");
const DAY2 = at("2026-11-27T03:00:00Z");
const DAY4 = at("2026-11-29T03:00:00Z");

describe("DailyService (hợp đồng API, dữ liệu mẫu)", () => {
  let service: DailyService;
  beforeEach(() => {
    service = new DailyService();
  });

  describe("getToday", () => {
    it("trả đúng số từ và số câu yêu cầu, ngày theo giờ VN", () => {
      const today = service.getToday("u1", { words: 2, questions: 3 }, DAY1);
      expect(today.date).toBe("2026-11-26");
      expect(today.words).toHaveLength(2);
      expect(today.questions).toHaveLength(3);
      expect(today).toMatchObject({ done: false, streak: 0 });
    });

    it("mặc định 5 từ, 5 câu", () => {
      const today = service.getToday("u1", {}, DAY1);
      expect(today.words).toHaveLength(5);
      expect(today.questions).toHaveLength(5);
    });

    it("câu hỏi luôn có answer dạng mảng và tags", () => {
      for (const q of service.getToday("u1", {}, DAY1).questions) {
        expect(Array.isArray(q.answer)).toBe(true);
        expect(q.answer.length).toBeGreaterThan(0);
        expect(q.tags.length).toBeGreaterThan(0);
      }
    });

    it("gọi lại trong cùng ngày trả đúng bộ cũ", () => {
      const a = service.getToday("u1", {}, DAY1);
      const b = service.getToday("u1", {}, DAY1_LATER);
      expect(b.words.map((w) => w.id)).toEqual(a.words.map((w) => w.id));
      expect(b.questions.map((q) => q.id)).toEqual(a.questions.map((q) => q.id));
    });
  });

  describe("complete + streak", () => {
    it("lần đầu hoàn thành => streak 1, done = true", () => {
      expect(service.complete("u1", DAY1)).toEqual({ streak: 1 });
      expect(service.getToday("u1", {}, DAY1)).toMatchObject({ done: true, streak: 1 });
    });

    it("gọi complete 2 lần trong ngày không tăng thêm", () => {
      service.complete("u1", DAY1);
      expect(service.complete("u1", DAY1_LATER)).toEqual({ streak: 1 });
    });

    it("ngày liên tiếp => streak tăng", () => {
      service.complete("u1", DAY1);
      expect(service.complete("u1", DAY2)).toEqual({ streak: 2 });
    });

    it("bỏ 1 ngày => getToday trả streak 0, complete bắt đầu lại từ 1", () => {
      service.complete("u1", DAY1);
      service.complete("u1", DAY2);
      expect(service.getToday("u1", {}, DAY4)).toMatchObject({ done: false, streak: 0 });
      expect(service.complete("u1", DAY4)).toEqual({ streak: 1 });
    });

    it("hôm qua đã hoàn thành, hôm nay chưa => vẫn hiện streak hiện tại", () => {
      service.complete("u1", DAY1);
      expect(service.getToday("u1", {}, DAY2)).toMatchObject({ done: false, streak: 1 });
    });

    it("streak tách riêng từng người dùng", () => {
      service.complete("u1", DAY1);
      expect(service.getToday("u2", {}, DAY1)).toMatchObject({ done: false, streak: 0 });
    });
  });
});
