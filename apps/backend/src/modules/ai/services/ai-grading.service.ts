import { t } from "@common/i18n/t";
import { Configuration } from "@config/configuration";
import { BadRequestException, Injectable } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { writingGradePrompt } from "../common/prompt";
import {
  WRITING_CRITERIA,
  type WritingCriterion,
} from "../common/rubric/ielts-writing";
import {
  GradeWritingDto,
  LlmWritingGradeDto,
  WritingErrorDto,
  WritingGradeResponseDto,
} from "../dto/grade-writing.dto";
import { LlmService } from "./llm.service";

const MIN_WORDS = 50;
const MAX_WORDS = 1000;

export const countWords = (s: string): number =>
  s.split(/\s+/).filter(Boolean).length;

/** Làm tròn về 0.5 theo kiểu IELTS: .25 lên .5, .75 lên số nguyên (6.125 → 6, 6.25 → 6.5, 6.75 → 7). */
export const roundBand = (x: number): number => Math.floor(x * 2 + 0.5) / 2;

export const median = (xs: number[]): number => {
  const s = [...xs].sort((a, b) => a - b);
  const m = s.length >> 1;
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
};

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

@Injectable()
export class AiGradingService {
  constructor(
    private readonly llm: LlmService,
    private readonly config: ConfigService<Configuration>,
  ) {}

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

    const n = this.config.get("gradingSamples", { infer: true }) ?? 3;
    const samples = await Promise.all(
      Array.from({ length: n }, () =>
        this.llm.generateJson({
          system: writingGradePrompt(dto.taskType, dto.explainLang),
          user: `TASK PROMPT:\n${dto.prompt}\n\nCANDIDATE ESSAY:\n${dto.essay}`,
          schema: LlmWritingGradeDto,
          fixture: "writing-grade",
          temperature: 0.2,
        }),
      ),
    );

    const bandOf = (s: LlmWritingGradeDto, name: WritingCriterion) =>
      s.criteria.find((c) => c.name === name).band;
    const bands = Object.fromEntries(
      WRITING_CRITERIA.map((name) => [
        name,
        roundBand(median(samples.map((s) => bandOf(s, name)))),
      ]),
    ) as Record<WritingCriterion, number>;

    // Lấy comment/errors/improvedVersion từ mẫu gần trung vị nhất để lời nhận xét khớp điểm.
    const dist = (s: LlmWritingGradeDto) =>
      WRITING_CRITERIA.reduce(
        (d, name) => d + Math.abs(bandOf(s, name) - bands[name]),
        0,
      );
    const best = samples.reduce((a, b) => (dist(b) < dist(a) ? b : a));

    const errors: WritingErrorDto[] = best.errors.flatMap((e) => {
      const pos = locateQuote(dto.essay, e.quote);
      return pos
        ? [{ ...e, quote: dto.essay.slice(pos.start, pos.end), ...pos }]
        : [];
    });

    return {
      overall: roundBand(
        WRITING_CRITERIA.reduce((sum, name) => sum + bands[name], 0) / 4,
      ),
      criteria: WRITING_CRITERIA.map((name) => ({
        name,
        band: bands[name],
        comment: best.criteria.find((c) => c.name === name).comment,
      })),
      errors,
      improvedVersion: best.improvedVersion,
    };
  }
}
