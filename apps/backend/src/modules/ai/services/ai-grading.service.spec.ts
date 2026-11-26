import type { Configuration } from "@config/configuration";
import { BadRequestException } from "@nestjs/common";
import type { ConfigService } from "@nestjs/config";
import {
  AiGradingService,
  locateQuote,
  median,
  roundBand,
} from "./ai-grading.service";
import { LlmService, MockLlmService } from "./llm.service";

const essay = (extra = "") =>
  `Nowadays people has access to the internet, which is very very important for education. ${"word ".repeat(50)}${extra}`;

const dto = (e = essay()) => ({
  taskType: "task2" as const,
  prompt: "Discuss the internet.",
  essay: e,
  explainLang: "vi" as const,
});

const sample = (
  b: [number, number, number, number],
  quotes: string[] = [],
) => ({
  criteria: ["TR", "CC", "LR", "GRA"].map((name, i) => ({
    name,
    band: b[i],
    comment: `c${b[i]}`,
  })),
  errors: quotes.map((quote) => ({
    quote,
    type: "grammar",
    fix: "x",
    explanation: "y",
  })),
  improvedVersion: `v${b.join("")}`,
});

const make = (llm: LlmService, samples = 3) =>
  new AiGradingService(llm, {
    get: () => samples,
  } as unknown as ConfigService<Configuration>);

const stubLlm = (...outs: unknown[]) => {
  const generateJson = jest.fn();
  outs.forEach((o) => generateJson.mockResolvedValueOnce(o));
  return { llm: { generateJson } as unknown as LlmService, generateJson };
};

describe("roundBand / median", () => {
  it.each([
    [6.125, 6],
    [6.25, 6.5],
    [6.375, 6.5],
    [6.625, 6.5],
    [6.75, 7],
    [5.875, 6],
    [9, 9],
  ])("roundBand(%p) = %p", (x, y) => expect(roundBand(x)).toBe(y));

  it("median", () => {
    expect(median([7, 5, 6])).toBe(6);
    expect(median([5, 6])).toBe(5.5);
  });
});

describe("locateQuote", () => {
  const text = "Hello   World,\nthis is  a test.";
  it("bỏ qua khác biệt khoảng trắng và hoa/thường, trả offset gốc", () => {
    const pos = locateQuote(text, "world, this is a")!;
    expect(text.slice(pos.start, pos.end)).toBe("World,\nthis is  a");
  });
  it("quote bịa => null", () => {
    expect(locateQuote(text, "not here")).toBeNull();
    expect(locateQuote(text, "   ")).toBeNull();
  });
});

describe("AiGradingService.gradeWriting", () => {
  it("bài < 50 từ => 400 essayTooShort, không gọi LLM", async () => {
    const { llm, generateJson } = stubLlm();
    await expect(make(llm).gradeWriting(dto("too short"))).rejects.toThrow(
      BadRequestException,
    );
    expect(generateJson).not.toHaveBeenCalled();
  });

  it("bài > 1000 từ => 400", async () => {
    const { llm } = stubLlm();
    await expect(
      make(llm).gradeWriting(dto("w ".repeat(1001))),
    ).rejects.toThrow(BadRequestException);
  });

  it("gọi GRADING_SAMPLES lần, lấy trung vị từng tiêu chí, overall làm tròn IELTS", async () => {
    const { llm, generateJson } = stubLlm(
      sample([5, 6, 7, 5]),
      sample([6, 6.5, 6, 6]),
      sample([7, 7, 6, 5.5]),
    );
    const res = await make(llm).gradeWriting(dto());
    expect(generateJson).toHaveBeenCalledTimes(3);
    expect(generateJson.mock.calls[0][0].temperature).toBe(0.2);
    expect(res.criteria.map((c) => c.band)).toEqual([6, 6.5, 6, 5.5]);
    expect(res.overall).toBe(6); // mean 6.0
    // comment/improvedVersion lấy từ mẫu gần trung vị nhất (mẫu 2)
    expect(res.improvedVersion).toBe("v66.566");
  });

  it("overall 6.25 => 6.5, 6.75 => 7", async () => {
    let { llm } = stubLlm(sample([6, 6, 6.5, 6.5]));
    expect((await make(llm, 1).gradeWriting(dto())).overall).toBe(6.5);
    ({ llm } = stubLlm(sample([7, 7, 7, 6])));
    expect((await make(llm, 1).gradeWriting(dto())).overall).toBe(7);
  });

  it("lọc quote bịa, thêm start/end đúng", async () => {
    const e = essay();
    const { llm } = stubLlm(
      sample(
        [6, 6, 6, 6],
        ["people  HAS", "invented phrase", "very very important"],
      ),
    );
    const res = await make(llm, 1).gradeWriting(dto(e));
    expect(res.errors).toHaveLength(2);
    for (const err of res.errors)
      expect(e.slice(err.start, err.end)).toBe(err.quote);
    expect(res.errors[0].quote).toBe("people has");
  });

  it("chạy được với MockLlmService + fixture writing-grade", async () => {
    const res = await make(new MockLlmService()).gradeWriting(dto());
    expect(res.criteria).toHaveLength(4);
    expect(res.overall).toBe(6); // (6+6.5+6+5.5)/4 = 6
    expect(res.errors.map((x) => x.quote)).toEqual([
      "people has",
      "very very important",
    ]);
  });
});
