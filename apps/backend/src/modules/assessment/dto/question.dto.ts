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
  MaxLength,
} from "class-validator";

/** Độ dài tối đa câu trả lời gửi kèm khi xin giải thích (chỉ câu khách quan). */
export const EXPLAIN_USER_ANSWER_MAX = 500;

/** POST /questions/:id/explain */
export class ExplainQuestionDto {
  @ApiProperty({ enum: EXPLAIN_LANGS })
  @IsIn(EXPLAIN_LANGS)
  explainLang: AttemptExplainLang;

  /** Câu người dùng đã chọn. Chỉ dùng để trả `userCorrect`; lời giải thích dùng chung cho mọi người nên được cache. */
  @IsOptional()
  @IsString()
  @MaxLength(EXPLAIN_USER_ANSWER_MAX)
  userAnswer?: string;
}

export class QuestionExplanationDto {
  explanation: string;
  /** true = câu chưa có đáp án chính thức, AI tự giải; không dùng để tính điểm. */
  aiGenerated: boolean;
  /** Chỉ có khi aiGenerated = true. */
  @ApiPropertyOptional()
  warning?: string;
  /** userAnswer có đúng với đáp án chính thức không; null nếu không gửi userAnswer hoặc câu chưa có đáp án. */
  @ApiProperty({ type: Boolean, nullable: true })
  userCorrect: boolean | null;
}

/** Kết quả LLM trả về; khớp fixture ai/fixtures/explain.json. */
export class ExplanationResult {
  @IsString()
  @IsNotEmpty()
  explanation!: string;
}
