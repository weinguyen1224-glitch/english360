import { Type } from "class-transformer";
import {
  ArrayMaxSize,
  ArrayMinSize,
  ArrayUnique,
  IsArray,
  IsIn,
  IsNumber,
  IsString,
  Max,
  MaxLength,
  Min,
  ValidateNested,
} from "class-validator";
import type { ExplainLang } from "../common/prompt";
import {
  SPEAKING_LLM_CRITERIA,
  type SpeakingLlmCriterion,
} from "../common/rubric/ielts-speaking";
import type { SpeakingMode } from "../common/rubric/pronunciation-map";

/** Field text của multipart; file audio ở field `file` (WAV PCM 16 kHz mono, ≤ 10 MB, ≤ 130 giây). */
export class GradeSpeakingDto {
  @IsString()
  @MaxLength(1000)
  questionText: string;

  @IsIn(["strict", "casual"])
  mode: SpeakingMode;

  @IsIn(["vi", "en"])
  explainLang: ExplainLang;
}

export class SpeakingCriterionDto {
  @IsIn(SPEAKING_LLM_CRITERIA)
  name: SpeakingLlmCriterion;

  @IsNumber()
  @Min(0)
  @Max(9)
  band: number;

  @IsString()
  comment: string;
}

/** Schema output của LLM. */
export class LlmSpeakingGradeDto {
  @IsArray()
  @ArrayMinSize(3)
  @ArrayMaxSize(3)
  @ArrayUnique((c: SpeakingCriterionDto) => c.name)
  @ValidateNested({ each: true })
  @Type(() => SpeakingCriterionDto)
  criteria: SpeakingCriterionDto[];

  @IsString()
  feedback: string;
}

export class PronWordDto {
  word: string;
  score: number;
  errorType: string;
}

export class PronunciationDto {
  accuracy: number;
  fluency: number;
  completeness: number;
  prosody: number | null;
  words: PronWordDto[];
}

export class SpeakingResultCriterionDto {
  /** FC | LR | GRA | P */
  name: string;
  band: number;
  comment: string;
}

export class SpeakingGradeResponseDto {
  transcript: string;
  overall: number;
  /** FC, LR, GRA và P (P vắng mặt khi chấm phát âm lỗi). */
  criteria: SpeakingResultCriterionDto[];
  pronunciation: PronunciationDto | null;
  feedback: string;
  warning?: string;
}
