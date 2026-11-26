import {
  stripFence,
  type OpenAiCompatProvider,
} from "@common/infrastructure/ai/openai-compat.provider";
import { InternalServerErrorException } from "@nestjs/common";
import { IsNumber, IsString } from "class-validator";
import { OpenAiLlmService, MockLlmService } from "./llm.service";

class Ping {
  @IsString() message!: string;
  @IsNumber() score!: number;
}

const opts = { system: "s", user: "u", schema: Ping, fixture: "ping" };

describe("OpenAiLlmService.generateJson", () => {
  const make = (...outputs: unknown[]) => {
    const generateJson = jest.fn();
    outputs.forEach((o) => generateJson.mockResolvedValueOnce(o));
    const svc = new OpenAiLlmService({
      generateJson,
    } as unknown as OpenAiCompatProvider);
    return { svc, generateJson };
  };

  it("trả instance khi JSON đúng schema", async () => {
    const { svc, generateJson } = make({ message: "hi", score: 6 });
    const res = await svc.generateJson(opts);
    expect(res).toBeInstanceOf(Ping);
    expect(res.score).toBe(6);
    expect(generateJson).toHaveBeenCalledTimes(1);
    expect(generateJson.mock.calls[0][1].signal).toBeInstanceOf(AbortSignal);
  });

  it("sai lần 1, đúng lần 2 => retry kèm lỗi, trả kết quả lần 2", async () => {
    const { svc, generateJson } = make(
      { message: "hi" },
      { message: "ok", score: 7 },
    );
    const res = await svc.generateJson(opts);
    expect(res.message).toBe("ok");
    expect(generateJson).toHaveBeenCalledTimes(2);
    const retryMsgs = generateJson.mock.calls[1][0];
    expect(retryMsgs[retryMsgs.length - 1].content).toContain("score");
  });

  it("sai cả 2 lần => InternalServerErrorException", async () => {
    const { svc } = make({ score: "x" }, []);
    await expect(svc.generateJson(opts)).rejects.toBeInstanceOf(
      InternalServerErrorException,
    );
  });
});

describe("MockLlmService", () => {
  const svc = new MockLlmService();

  it("đọc fixture và validate", async () => {
    const res = await svc.generateJson(opts);
    expect(res).toEqual(
      Object.assign(new Ping(), { message: "pong", score: 7 }),
    );
  });

  it("fixture không tồn tại => lỗi rõ ràng", async () => {
    await expect(
      svc.generateJson({ ...opts, fixture: "nope" }),
    ).rejects.toThrow("nope.json");
  });

  it("chat stream ra từng mẩu", async () => {
    let out = "";
    for await (const chunk of svc.chat([{ role: "user", content: "hello" }]))
      out += chunk;
    expect(out).toContain("hello");
  });
});

describe("stripFence", () => {
  it("bỏ code fence markdown quanh JSON", () => {
    expect(stripFence("```json\n{\"a\":1}\n```")).toBe('{"a":1}');
    expect(stripFence('{"a":1}')).toBe('{"a":1}');
  });
});
