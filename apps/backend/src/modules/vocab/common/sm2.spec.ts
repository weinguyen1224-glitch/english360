import { SM2_INITIAL, sm2 } from "./sm2";

const NOW = new Date("2026-11-28T00:00:00Z");
const MATURE = { repetitions: 3, interval: 10, easiness: 2.5 };

describe("sm2", () => {
  it("grade 0: quên, reset repetitions, ôn lại sau 1 ngày, EF giảm 0.8", () => {
    const r = sm2(MATURE, 0, NOW);
    expect(r).toMatchObject({ repetitions: 0, interval: 1, easiness: 1.7 });
    expect(r.nextReviewAt.toISOString()).toBe("2026-11-29T00:00:00.000Z");
  });

  it("grade 3: nhớ khó, interval = interval * EF cũ, EF giảm 0.14", () => {
    expect(sm2(MATURE, 3, NOW)).toMatchObject({
      repetitions: 4,
      interval: 25,
      easiness: 2.36,
    });
  });

  it("grade 5: chuỗi 1 -> 6 ngày, EF tăng 0.1", () => {
    const first = sm2(SM2_INITIAL, 5, NOW);
    expect(first).toMatchObject({ repetitions: 1, interval: 1, easiness: 2.6 });
    expect(sm2(first, 5, NOW)).toMatchObject({ repetitions: 2, interval: 6, easiness: 2.7 });
  });

  it("EF không xuống dưới 1.3", () => {
    expect(sm2({ ...MATURE, easiness: 1.3 }, 0, NOW).easiness).toBe(1.3);
  });
});
