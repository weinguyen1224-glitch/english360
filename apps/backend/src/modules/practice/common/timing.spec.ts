import { PRACTICE_GRACE_SEC } from "./constant";
import { itemDeadline } from "./timing";

const T0 = new Date("2026-11-28T00:00:00Z");
const at = (sec: number) => new Date(T0.getTime() + sec * 1000);
const g = PRACTICE_GRACE_SEC;

describe("itemDeadline", () => {
  it("is null for untimed sessions", () => {
    expect(itemDeadline(null, T0, [], 1)).toBeNull();
  });

  it("first question: start + seconds + grace", () => {
    expect(itemDeadline(20, T0, [{ position: 1, answeredAt: null }], 1)).toEqual(
      at(20 + g),
    );
  });

  it("next question starts when the previous one was answered", () => {
    const slots = [
      { position: 1, answeredAt: at(7) },
      { position: 2, answeredAt: null },
    ];
    expect(itemDeadline(20, T0, slots, 2)).toEqual(at(7 + 20 + g));
  });

  it("each skipped question in between counts as a full turn", () => {
    const slots = [
      { position: 1, answeredAt: at(5) },
      { position: 2, answeredAt: null },
      { position: 3, answeredAt: null },
      { position: 4, answeredAt: null },
    ];
    // câu 2, 3 bị bỏ qua: câu 4 có thêm 2 lượt.
    expect(itemDeadline(10, T0, slots, 4)).toEqual(at(5 + 30 + g));
  });

  it("ignores answers to later positions", () => {
    const slots = [
      { position: 1, answeredAt: null },
      { position: 3, answeredAt: at(50) },
    ];
    expect(itemDeadline(10, T0, slots, 1)).toEqual(at(10 + g));
  });
});
