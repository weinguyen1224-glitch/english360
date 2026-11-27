import type { SpeechProvider } from "@common/infrastructure/ai/speech.provider";
import type { Configuration } from "@config/configuration";
import {
  BadRequestException,
  ServiceUnavailableException,
} from "@nestjs/common";
import type { ConfigService } from "@nestjs/config";
import { wavHeader } from "../common/wav";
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

const make = (llm: LlmService, samples = 3, speech?: Partial<SpeechProvider>) =>
  new AiGradingService(
    llm,
    { get: () => samples } as unknown as ConfigService<Configuration>,
    { available: true, ...speech } as SpeechProvider,
  );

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

  it("bỏ lỗi giả có fix trùng quote", async () => {
    const s = sample([6, 6, 6, 6], ["people has", "very very important"]);
    s.errors[1].fix = "very  very important";
    const { llm } = stubLlm(s);
    const res = await make(llm, 1).gradeWriting(dto());
    expect(res.errors.map((x) => x.quote)).toEqual(["people has"]);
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

describe("AiGradingService.gradeSpeaking", () => {
  const fmt = { sampleRate: 16000, channels: 1, bitsPerSample: 16 };
  /** WAV 16 kHz mono 16-bit dài `sec` giây (im lặng). */
  const wav = (sec: number) => {
    const data = Buffer.alloc(Math.round(sec * 16000) * 2);
    return Buffer.concat([wavHeader(data.length, fmt), data]);
  };
  const sdto = (mode: "strict" | "casual" = "strict") => ({
    questionText: "Describe your hometown.",
    mode,
    explainLang: "vi" as const,
  });
  const text = "I live in Hanoi which is a busy and lively city";
  const pron = {
    accuracy: 90,
    fluency: 60,
    completeness: 100,
    prosody: 80,
    words: [{ word: "I", score: 90, errorType: "None" }],
  };
  const speechOk = (over: Partial<SpeechProvider> = {}) => ({
    transcribe: jest.fn().mockResolvedValue(text),
    assessPronunciation: jest.fn().mockResolvedValue(pron),
    ...over,
  });

  it("không phải WAV => 400", async () => {
    await expect(
      make(new MockLlmService(), 1, speechOk()).gradeSpeaking(
        Buffer.from("not a wav"),
        sdto(),
      ),
    ).rejects.toThrow(BadRequestException);
  });

  it("dài > 130 giây => 400", async () => {
    await expect(
      make(new MockLlmService(), 1, speechOk()).gradeSpeaking(wav(131), sdto()),
    ).rejects.toThrow(BadRequestException);
  });

  it("thiếu key Azure => 503", async () => {
    await expect(
      make(new MockLlmService(), 1, { available: false }).gradeSpeaking(
        wav(2),
        sdto(),
      ),
    ).rejects.toThrow(ServiceUnavailableException);
  });

  it("transcript < 5 từ => 400 audioTooShort, không gọi LLM", async () => {
    const { llm, generateJson } = stubLlm();
    await expect(
      make(
        llm,
        1,
        speechOk({ transcribe: jest.fn().mockResolvedValue("hi there") }),
      ).gradeSpeaking(wav(2), sdto()),
    ).rejects.toThrow(BadRequestException);
    expect(generateJson).not.toHaveBeenCalled();
  });

  it("đủ: FC/LR/GRA từ LLM + P từ Azure, overall = trung bình 4 tiêu chí", async () => {
    const res = await make(new MockLlmService(), 1, speechOk()).gradeSpeaking(
      wav(3),
      sdto("strict"),
    );
    expect(res.transcript).toBe(text);
    // strict: 0.6*90 + 0.4*80 = 86 => 8
    expect(res.criteria.map((c) => [c.name, c.band])).toEqual([
      ["FC", 6],
      ["LR", 6],
      ["GRA", 5.5],
      ["P", 8],
    ]);
    expect(res.overall).toBe(6.5); // 25.5/4 = 6.375
    expect(res.warning).toBeUndefined();
  });

  it("strict và casual cùng input cho P khác nhau", async () => {
    const svc = make(new MockLlmService(), 1, speechOk());
    const p = async (m: "strict" | "casual") =>
      (await svc.gradeSpeaking(wav(3), sdto(m))).criteria.find(
        (c) => c.name === "P",
      )!.band;
    // casual: 0.3*90 + 0.7*60 = 69 => 6
    expect(await p("strict")).toBe(8);
    expect(await p("casual")).toBe(6);
  });

  it("chấm phát âm lỗi => pronunciation null + warning, vẫn có 3 tiêu chí", async () => {
    const res = await make(
      new MockLlmService(),
      1,
      speechOk({
        assessPronunciation: jest.fn().mockRejectedValue(new Error("quota")),
      }),
    ).gradeSpeaking(wav(3), sdto());
    expect(res.pronunciation).toBeNull();
    expect(res.warning).toBeTruthy();
    expect(res.criteria.map((c) => c.name)).toEqual(["FC", "LR", "GRA"]);
  });

  it("audio 120 giây => cắt 3 đoạn ≤ 55 giây, gộp transcript", async () => {
    const speech = speechOk();
    const res = await make(new MockLlmService(), 1, speech).gradeSpeaking(
      wav(120),
      sdto(),
    );
    expect(speech.transcribe).toHaveBeenCalledTimes(3);
    expect(speech.assessPronunciation).toHaveBeenCalledTimes(3);
    expect(res.transcript).toBe([text, text, text].join(" "));
    expect(res.pronunciation!.words).toHaveLength(3);
  });
});
