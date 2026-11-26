import { parseWav, wavChunks, wavHeader } from "./wav";

const fmt = { sampleRate: 16000, channels: 1, bitsPerSample: 16 };
const make = (samples: number) => {
  const data = Buffer.alloc(samples * 2);
  return Buffer.concat([wavHeader(data.length, fmt), data]);
};

describe("wav", () => {
  it("parse header + duration", () => {
    const w = parseWav(make(16000 * 3))!;
    expect(w).toMatchObject(fmt);
    expect(w.durationSec).toBe(3);
  });

  it("không phải WAV => null", () => {
    expect(parseWav(Buffer.from("hello world, not riff"))).toBeNull();
  });

  it("data size = 0 (recorder dạng stream) => lấy tới hết file", () => {
    const buf = make(16000);
    buf.writeUInt32LE(0, 40);
    expect(parseWav(buf)!.durationSec).toBe(1);
  });

  it("cắt 120 giây thành đoạn ≤ 55 giây, mỗi đoạn là WAV hợp lệ", () => {
    const parts = wavChunks(parseWav(make(16000 * 120))!, 55);
    expect(parts.map((p) => parseWav(p)!.durationSec)).toEqual([55, 55, 10]);
  });
});
