import {
  type AttemptExplainLang,
  EXPLAIN_LANGS,
} from "@modules/assessment/dto/attempt.dto";
import { ApiProperty, ApiPropertyOptional } from "@nestjs/swagger";
import {
  IsIn,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUUID,
  MaxLength,
} from "class-validator";

export const HINT_LEVELS = [1, 2] as const;
export type HintLevel = (typeof HINT_LEVELS)[number];

class HintBaseDto {
  /** 1: chiến lược chung; 2: chỉ ra câu/đoạn văn liên quan. */
  @ApiProperty({ enum: HINT_LEVELS })
  @IsIn(HINT_LEVELS)
  level: HintLevel;

  /** Ngôn ngữ gợi ý, mặc định "vi". */
  @ApiPropertyOptional({ enum: EXPLAIN_LANGS })
  @IsOptional()
  @IsIn(EXPLAIN_LANGS)
  explainLang?: AttemptExplainLang;
}

/** POST /questions/:id/hint */
export class HintQuestionDto extends HintBaseDto {
  /** Bài đang làm: có thì ghi `hintLevel` vào câu trả lời của bài này. */
  @ApiPropertyOptional({ format: "uuid" })
  @IsOptional()
  @IsUUID()
  attemptId?: string;
}

/** POST /practice/sessions/:id/hint */
export class PracticeHintDto extends HintBaseDto {
  @IsUUID()
  questionId: string;
}

export class HintDto {
  hint: string;
  @ApiProperty({ enum: HINT_LEVELS })
  level: HintLevel;
}

/** Output LLM. */
export class HintResult {
  @IsString()
  @IsNotEmpty()
  @MaxLength(1000)
  hint: string;
}
