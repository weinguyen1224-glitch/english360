import { t } from "@common/i18n/t";
import {
  type PronAssessment,
  SpeechProvider,
} from "@common/infrastructure/ai/speech.provider";
import { Configuration } from "@config/configuration";
import {
  BadRequestException,
  Injectable,
  Logger,
  ServiceUnavailableException,
} from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { speakingGradePrompt, writingGradePrompt } from "../common/prompt";
import { SPEAKING_LLM_CRITERIA } from "../common/rubric/ielts-speaking";
import { WRITING_CRITERIA } from "../common/rubric/ielts-writing";
import {
  pronunciationScore,
  scoreToBand,
} from "../common/rubric/pronunciation-map";
import { parseWav, wavChunks } from "../common/wav";
import {
  GradeSpeakingDto,
  LlmSpeakingGradeDto,
  SpeakingGradeResponseDto,
  SpeakingResultCriterionDto,
} from "../dto/grade-speaking.dto";
import {
  GradeWritingDto,
  LlmWritingGradeDto,
  WritingErrorDto,
  WritingGradeResponseDto,
} from "../dto/grade-writing.dto";
import { type GenerateJsonOptions, LlmService } from "./llm.service";

const MIN_WORDS = 50;
const MAX_WORDS = 1000;
const MIN_SPOKEN_WORDS = 5;
const MAX_AUDIO_SEC = 130;
/** Azure short-audio nhận tối đa 60 giây/request. */
const CHUNK_SEC = 55;

export const countWords = (s: string): number =>
  s.split(/\s+/).filter(Boolean).length;

/** Làm tròn về 0.5 theo kiểu IELTS: .25 lên .5, .75 lên số nguyên (6.125 → 6, 6.25 → 6.5, 6.75 → 7). */
export const roundBand = (x: number): number => Math.floor(x * 2 + 0.5) / 2;

export const median = (xs: number[]): number => {
  const s = [...xs].sort((a, b) => a - b);
  const m = s.length >> 1;
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
};

const mean = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / xs.length;

/**
 * Tìm `quote` trong `text`, bỏ qua khác biệt khoảng trắng và hoa/thường.
 * Trả offset [start, end) trong text gốc, hoặc null nếu LLM bịa quote.
 */
export function locateQuote(
  text: string,
  quote: string,
): { start: number; end: number } | null {
  let norm = "";
  const map: number[] = [];
  for (let i = 0; i < text.length; i++) {
    const ws = /\s/.test(text[i]);
    if (ws && (norm === "" || norm.endsWith(" "))) continue;
    norm += ws ? " " : text[i].toLowerCase();
    map.push(i);
  }
  const q = quote.trim().replace(/\s+/g, " ").toLowerCase();
  if (!q) return null;
  const idx = norm.indexOf(q);
  if (idx < 0) return null;
  return { start: map[idx], end: map[idx + q.length - 1] + 1 };
}

/** Gộp nhiều kết quả chấm theo số từ của từng đoạn audio. */
export function mergePron(parts: PronAssessment[]): PronAssessment {
  const w = parts.map((p) => Math.max(1, p.words.length));
  const total = w.reduce((a, b) => a + b, 0);
  const avg = (f: (p: PronAssessment) => number) =>
    parts.reduce((s, p, i) => s + f(p) * w[i], 0) / total;
  const prosodies = parts.map((p) => p.prosody);
  return {
    accuracy: avg((p) => p.accuracy),
    fluency: avg((p) => p.fluency),
    completeness: avg((p) => p.completeness),
    prosody: prosodies.every((p) => p !== null) ? avg((p) => p.prosody) : null,
    words: parts.flatMap((p) => p.words),
  };
}

interface Graded {
  criteria: { name: string; band: number; comment: string }[];
}

@Injectable()
export class AiGradingService {
  private readonly logger = new Logger(AiGradingService.name);

  constructor(
    private readonly llm: LlmService,
    private readonly config: ConfigService<Configuration>,
    private readonly speech: SpeechProvider,
  ) {}

  /**
   * Gọi LLM GRADING_SAMPLES lần song song, lấy trung vị từng tiêu chí (làm tròn 0.5).
   * `best` = mẫu gần trung vị nhất, dùng lấy comment/feedback cho khớp điểm.
   */
  private async sampleMedian<T extends Graded>(
    names: readonly string[],
    opts: GenerateJsonOptions<T>,
  ): Promise<{ bands: Record<string, number>; best: T }> {
    const n = this.config.get("gradingSamples", { infer: true }) ?? 3;
    const samples = await Promise.all(
      Array.from({ length: n }, () => this.llm.generateJson(opts)),
    );
    const bandOf = (s: T, name: string) =>
      s.criteria.find((c) => c.name === name).band;
    const bands = Object.fromEntries(
      names.map((name) => [
        name,
        roundBand(median(samples.map((s) => bandOf(s, name)))),
      ]),
    );
    const dist = (s: T) =>
      names.reduce((d, name) => d + Math.abs(bandOf(s, name) - bands[name]), 0);
    const best = samples.reduce((a, b) => (dist(b) < dist(a) ? b : a));
    return { bands, best };
  }

  async gradeWriting(dto: GradeWritingDto): Promise<WritingGradeResponseDto> {
    const words = countWords(dto.essay);
    if (words < MIN_WORDS)
      throw new BadRequestException(
        t("errors.ai.essayTooShort", { min: MIN_WORDS, count: words }),
      );
    if (words > MAX_WORDS)
      throw new BadRequestException(
        t("errors.ai.essayTooLong", { max: MAX_WORDS, count: words }),
      );

    const { bands, best } = await this.sampleMedian(WRITING_CRITERIA, {
      system: writingGradePrompt(dto.taskType, dto.explainLang),
      user: `TASK PROMPT:\n${dto.prompt}\n\nCANDIDATE ESSAY:\n${dto.essay}`,
      schema: LlmWritingGradeDto,
      fixture: "writing-grade",
      temperature: 0.2,
    });

    const squash = (s: string) => s.trim().replace(/\s+/g, " ");
    const errors: WritingErrorDto[] = best.errors.flatMap((e) => {
      const pos = locateQuote(dto.essay, e.quote);
      if (!pos) return [];
      const quote = dto.essay.slice(pos.start, pos.end);
      // LLM đôi khi liệt kê đoạn đúng với fix y hệt quote => không phải lỗi.
      if (squash(e.fix) === squash(quote)) return [];
      return [{ ...e, quote, ...pos }];
    });

    return {
      overall: roundBand(mean(WRITING_CRITERIA.map((n) => bands[n]))),
      criteria: WRITING_CRITERIA.map((name) => ({
        name,
        band: bands[name],
        comment: best.criteria.find((c) => c.name === name).comment,
      })),
      errors,
      improvedVersion: best.improvedVersion,
    };
  }

  /** `audio`: WAV PCM (mobile ghi 16 kHz mono). Cắt đoạn ≤ 55 giây cho Azure. */
  async gradeSpeaking(
    audio: Buffer,
    dto: GradeSpeakingDto,
  ): Promise<SpeakingGradeResponseDto> {
    const wav = parseWav(audio);
    if (!wav || wav.data.length === 0)
      throw new BadRequestException(t("errors.ai.audioInvalid"));
    if (wav.durationSec > MAX_AUDIO_SEC)
      throw new BadRequestException(
        t("errors.ai.audioTooLong", { max: MAX_AUDIO_SEC }),
      );
    if (!this.speech.available)
      throw new ServiceUnavailableException(t("errors.ai.speechUnavailable"));

    const chunks = wavChunks(wav, CHUNK_SEC);
    const texts = await Promise.all(
      chunks.map((c) => this.speech.transcribe(c, wav.sampleRate)),
    );
    const transcript = texts.filter(Boolean).join(" ").trim();
    const words = countWords(transcript);
    if (words < MIN_SPOKEN_WORDS)
      throw new BadRequestException(
        t("errors.ai.audioTooShort", { min: MIN_SPOKEN_WORDS, count: words }),
      );

    const pronP = this.assessPronunciationSafe(chunks, texts, wav.sampleRate);
    const [pron, { bands, best }] = await Promise.all([
      pronP,
      this.sampleMedian(SPEAKING_LLM_CRITERIA, {
        system: speakingGradePrompt(dto.explainLang),
        user: `QUESTION:\n${dto.questionText}\n\nTRANSCRIPT:\n${transcript}`,
        schema: LlmSpeakingGradeDto,
        fixture: "speaking-grade",
        temperature: 0.2,
      }),
    ]);

    const criteria: SpeakingResultCriterionDto[] = SPEAKING_LLM_CRITERIA.map(
      (name) => ({
        name: name,
        band: bands[name],
        comment: best.criteria.find((c) => c.name === name).comment,
      }),
    );
    if (pron) {
      const score = pronunciationScore(pron, dto.mode);
      criteria.push({
        name: "P",
        band: scoreToBand(score),
        comment: `Azure: accuracy ${Math.round(pron.accuracy)}, fluency ${Math.round(pron.fluency)}, prosody ${pron.prosody === null ? "-" : Math.round(pron.prosody)} (${dto.mode})`,
      });
    }

    return {
      transcript,
      overall: roundBand(mean(criteria.map((c) => c.band))),
      criteria,
      pronunciation: pron,
      feedback: best.feedback,
      ...(pron ? {} : { warning: t("errors.ai.pronunciationFailed") }),
    };
  }

  /**
   * Unscripted: reference = transcript của chính đoạn đó. Lỗi riêng phần phát âm thì trả null
   * (vẫn chấm 3 tiêu chí còn lại), không làm hỏng cả bài.
   */
  private async assessPronunciationSafe(
    chunks: readonly Buffer[],
    texts: readonly string[],
    sampleRate: number,
  ): Promise<PronAssessment | null> {
    try {
      const parts = await Promise.all(
        chunks.flatMap((c, i) =>
          texts[i]
            ? [this.speech.assessPronunciation(c, sampleRate, texts[i])]
            : [],
        ),
      );
      return mergePron(parts);
    } catch (e: unknown) {
      this.logger.warn(
        `Chấm phát âm lỗi: ${e instanceof Error ? e.message : "unknown"}`,
      );
      return null;
    }
  }
}
