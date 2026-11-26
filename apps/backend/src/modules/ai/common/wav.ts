/** Đọc/cắt WAV PCM thuần (không ffmpeg). Azure short-audio chỉ nhận WAV PCM, tối đa 60 giây/request. */
export interface Wav {
  sampleRate: number;
  channels: number;
  bitsPerSample: number;
  data: Buffer;
  durationSec: number;
}

const PCM = 1;
const EXTENSIBLE = 0xfffe;

export function parseWav(buf: Buffer): Wav | null {
  if (
    buf.length < 12 ||
    buf.toString("ascii", 0, 4) !== "RIFF" ||
    buf.toString("ascii", 8, 12) !== "WAVE"
  )
    return null;
  let fmt: Omit<Wav, "data" | "durationSec"> | null = null;
  let data: Buffer | null = null;
  let off = 12;
  while (off + 8 <= buf.length) {
    const id = buf.toString("ascii", off, off + 4);
    let size = buf.readUInt32LE(off + 4);
    const body = off + 8;
    if (id === "fmt " && body + 16 <= buf.length) {
      const format = buf.readUInt16LE(body);
      if (format !== PCM && format !== EXTENSIBLE) return null;
      fmt = {
        channels: buf.readUInt16LE(body + 2),
        sampleRate: buf.readUInt32LE(body + 4),
        bitsPerSample: buf.readUInt16LE(body + 14),
      };
    } else if (id === "data") {
      // Recorder dạng stream có thể ghi size = 0 hoặc 0xFFFFFFFF.
      if (size === 0 || body + size > buf.length) size = buf.length - body;
      data = buf.subarray(body, body + size);
      break;
    }
    off = body + size + (size & 1);
  }
  if (!fmt || !data || !fmt.sampleRate || !fmt.channels) return null;
  const bytesPerSec = (fmt.sampleRate * fmt.channels * fmt.bitsPerSample) / 8;
  return { ...fmt, data, durationSec: data.length / bytesPerSec };
}

export function wavHeader(
  dataLen: number,
  w: Pick<Wav, "sampleRate" | "channels" | "bitsPerSample">,
): Buffer {
  const h = Buffer.alloc(44);
  const blockAlign = (w.channels * w.bitsPerSample) / 8;
  h.write("RIFF", 0, "ascii");
  h.writeUInt32LE(36 + dataLen, 4);
  h.write("WAVE", 8, "ascii");
  h.write("fmt ", 12, "ascii");
  h.writeUInt32LE(16, 16);
  h.writeUInt16LE(PCM, 20);
  h.writeUInt16LE(w.channels, 22);
  h.writeUInt32LE(w.sampleRate, 24);
  h.writeUInt32LE(w.sampleRate * blockAlign, 28);
  h.writeUInt16LE(blockAlign, 32);
  h.writeUInt16LE(w.bitsPerSample, 34);
  h.write("data", 36, "ascii");
  h.writeUInt32LE(dataLen, 40);
  return h;
}

/** Cắt thành các file WAV hoàn chỉnh, mỗi file ≤ maxSec giây, căn theo block. */
export function wavChunks(w: Wav, maxSec: number): Buffer[] {
  const blockAlign = (w.channels * w.bitsPerSample) / 8;
  const step = Math.floor(w.sampleRate * maxSec) * blockAlign;
  const out: Buffer[] = [];
  for (let i = 0; i < w.data.length; i += step) {
    const part = w.data.subarray(i, i + step);
    out.push(Buffer.concat([wavHeader(part.length, w), part]));
  }
  return out;
}
