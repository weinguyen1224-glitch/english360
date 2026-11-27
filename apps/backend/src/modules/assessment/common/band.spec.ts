import {
  bandToCefr,
  isCorrect,
  normalizeAnswer,
  rawToBand,
  roundBand,
  writingBand,
} from "./band";

describe("rawToBand: Listening (thang 40), đủ các mốc biên", () => {
  it.each([
    [40, 9], [39, 9], [38, 8.5], [37, 8.5], [36, 8], [35, 8],
    [34, 7.5], [32, 7.5], [31, 7], [30, 7], [29, 6.5], [26, 6.5],
    [25, 6], [23, 6], [22, 5.5], [18, 5.5], [17, 5], [16, 5],
    [15, 4.5], [13, 4.5], [12, 4], [10, 4], [9, 3.5], [8, 3.5],
    [7, 3], [6, 3], [5, 2.5], [4, 2.5], [3, 2], [2, 1.5], [1, 1], [0, 0],
  ])("%i/40 → %d", (raw, band) => {
    expect(rawToBand("listening", raw, 40)).toBe(band);
  });
});

describe("rawToBand: Academic Reading (thang 40), đủ các mốc biên", () => {
  it.each([
    [40, 9], [39, 9], [38, 8.5], [37, 8.5], [36, 8], [35, 8],
    [34, 7.5], [33, 7.5], [32, 7], [30, 7], [29, 6.5], [27, 6.5],
    [26, 6], [23, 6], [22, 5.5], [19, 5.5], [18, 5], [15, 5],
    [14, 4.5], [13, 4.5], [12, 4], [10, 4], [9, 3.5], [8, 3.5],
    [7, 3], [6, 3], [5, 2.5], [4, 2.5], [3, 2], [0, 0],
  ])("%i/40 → %d", (raw, band) => {
    expect(rawToBand("reading", raw, 40)).toBe(band);
  });

  it("ví dụ trong đặc tả: 32/40 Reading → 7.0", () => {
    expect(rawToBand("reading", 32, 40)).toBe(7);
  });
});

describe("rawToBand: đề ngắn quy về thang 40", () => {
  it("6/8 → 30/40", () => {
    expect(rawToBand("reading", 6, 8)).toBe(7);
  });

  it("đủ câu → 9, không câu nào → 0", () => {
    expect(rawToBand("listening", 7, 7)).toBe(9);
    expect(rawToBand("listening", 0, 7)).toBe(0);
  });

  it("raw ngoài khoảng bị kẹp lại; total 0 → null", () => {
    expect(rawToBand("reading", 50, 40)).toBe(9);
    expect(rawToBand("reading", -1, 40)).toBe(0);
    expect(rawToBand("reading", 0, 0)).toBeNull();
  });
});

describe("bandToCefr", () => {
  it.each([
    [9, "C2"], [8.5, "C2"], [8, "C1"], [7, "C1"], [6.5, "B2"], [5.5, "B2"],
    [5, "B1"], [4, "B1"], [3.5, "A2"], [3, "A2"], [2.5, "A1"], [0, "A1"],
  ])("band %d → %s", (band, cefr) => {
    expect(bandToCefr(band)).toBe(cefr);
  });
});

describe("roundBand và writingBand", () => {
  it.each([
    [6.25, 6.5], [6.75, 7], [6.124, 6], [6.6, 6.5],
  ])("roundBand(%d) = %d", (x, band) => {
    expect(roundBand(x)).toBe(band);
  });

  it("Task 2 nặng gấp đôi: (6 + 2×7) / 3 = 6.67 → 6.5", () => {
    expect(writingBand(6, 7)).toBe(6.5);
  });

  it("chỉ một task thì lấy band task đó; không task nào → null", () => {
    expect(writingBand(null, 6)).toBe(6);
    expect(writingBand(5.5, null)).toBe(5.5);
    expect(writingBand(null, null)).toBeNull();
  });
});

describe("so đáp án", () => {
  it("không phân biệt hoa thường, bỏ khoảng trắng thừa", () => {
    expect(normalizeAnswer("  Not   Given ")).toBe("not given");
    expect(isCorrect(" not given", ["NOT GIVEN"])).toBe(true);
    expect(isCorrect("Recycle", ["recycled", "recycle"])).toBe(true);
  });

  it("sai, rỗng hoặc chưa trả lời → false", () => {
    expect(isCorrect("recycling", ["recycled"])).toBe(false);
    expect(isCorrect("   ", ["x"])).toBe(false);
    expect(isCorrect(null, ["x"])).toBe(false);
  });
});
