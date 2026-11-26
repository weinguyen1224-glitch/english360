import { pronunciationScore, scoreToBand } from "./pronunciation-map";

describe("scoreToBand", () => {
  it.each([
    [0, 2],
    [50, 5],
    [70, 6.5],
    [85, 8],
    [100, 9],
  ])("%p => %p", (s, b) => expect(scoreToBand(s)).toBe(b));

  it("đơn điệu không giảm", () => {
    for (let s = 1; s <= 100; s++)
      expect(scoreToBand(s)).toBeGreaterThanOrEqual(scoreToBand(s - 1));
  });
});

describe("pronunciationScore", () => {
  const p = { accuracy: 90, fluency: 60, completeness: 100, prosody: 80 };
  it("strict = 0.6*acc + 0.4*prosody", () =>
    expect(pronunciationScore(p, "strict")).toBeCloseTo(86));
  it("casual = 0.3*acc + 0.7*fluency", () =>
    expect(pronunciationScore(p, "casual")).toBeCloseTo(69));
  it("strict thiếu prosody thì dùng fluency", () =>
    expect(pronunciationScore({ ...p, prosody: null }, "strict")).toBeCloseTo(
      78,
    ));
});
