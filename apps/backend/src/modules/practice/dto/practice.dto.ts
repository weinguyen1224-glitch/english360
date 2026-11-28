import {
  type AttemptExplainLang,
  EXPLAIN_LANGS,
} from "@modules/assessment/dto/attempt.dto";
import {
  PRACTICE_COUNT_MAX,
  PRACTICE_QUESTION_TYPES,
  PRACTICE_SECONDS_MAX,
  PRACTICE_SECONDS_MIN,
  PRACTICE_SOURCES,
  PRACTICE_TOPIC_MAX,
  PRACTICE_TOPIC_PATTERN,
  PRACTICE_VALUE_MAX,
  type PracticeQuestionType,
  type PracticeSource,
} from "@modules/practice/common/constant";
import { ApiProperty, ApiPropertyOptional } from "@nestjs/swagger";
import { Transform } from "class-transformer";
import {
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  Max,
  MaxLength,
  Min,
} from "class-validator";

/** POST /practice/sessions */
export class CreatePracticeSessionDto {
  /** bank: ngân hàng câu; weak: câu thuộc dạng hay sai (theo /stats/me); ai: AI sinh câu mới theo chủ đề. */
  @ApiProperty({ enum: PRACTICE_SOURCES })
  @IsIn(PRACTICE_SOURCES)
  source: PracticeSource;

  /** bank: một tag trong GET /practice/topics. ai: chủ đề tự do. weak: bỏ qua. */
  @IsOptional()
  @Transform(({ value }: { value: unknown }) =>
    typeof value === "string" ? value.trim() || undefined : value,
  )
  @IsString()
  @MaxLength(PRACTICE_TOPIC_MAX)
  @Matches(PRACTICE_TOPIC_PATTERN, {
    message: "topic chỉ gồm chữ, số, khoảng trắng và dấu gạch ngang",
  })
  topic?: string;

  @IsInt()
  @Min(1)
  @Max(PRACTICE_COUNT_MAX)
  count: number;

  /** Bỏ trống = không giới hạn thời gian. */
  @IsOptional()
  @IsInt()
  @Min(PRACTICE_SECONDS_MIN)
  @Max(PRACTICE_SECONDS_MAX)
  secondsPerQuestion?: number;

  /** Ngôn ngữ lời giải thích sau mỗi câu, mặc định "vi". */
  @ApiPropertyOptional({ enum: EXPLAIN_LANGS })
  @IsOptional()
  @IsIn(EXPLAIN_LANGS)
  explainLang?: AttemptExplainLang;
}

/** POST /practice/sessions/:id/answer */
export class PracticeAnswerDto {
  @IsUUID()
  questionId: string;

  /** Đáp án đã chọn/điền. Hết giờ mà chưa chọn thì gửi chuỗi rỗng (tính sai). */
  @IsString()
  @MaxLength(PRACTICE_VALUE_MAX)
  value: string;
}

export class PracticeScoreDto {
  correct: number;
  answered: number;
  total: number;
}

export class PracticeItemDto {
  questionId: string;
  position: number;
  @ApiProperty({ enum: PRACTICE_QUESTION_TYPES })
  type: PracticeQuestionType;
  prompt: string;
  @ApiProperty({ type: [String], nullable: true })
  options: string[] | null;
  tags: string[];
  /** Các trường dưới chỉ có giá trị sau khi đã trả lời câu này. */
  @ApiProperty({ type: String, nullable: true })
  value: string | null;
  @ApiProperty({ type: Boolean, nullable: true })
  correct: boolean | null;
  timedOut: boolean;
  @ApiProperty({ type: [String], nullable: true })
  answer: string[] | null;
  @ApiProperty({ type: Date, nullable: true })
  answeredAt: Date | null;
  /** Mức gợi ý cao nhất đã xin (POST /practice/sessions/:id/hint); null = chưa xin. */
  @ApiProperty({ type: Number, nullable: true })
  hintLevel: number | null;
}

export class PracticeSessionDto {
  id: string;
  @ApiProperty({ enum: PRACTICE_SOURCES })
  source: PracticeSource;
  @ApiProperty({ type: String, nullable: true })
  topic: string | null;
  @ApiProperty({ type: Number, nullable: true })
  secondsPerQuestion: number | null;
  @ApiProperty({ enum: EXPLAIN_LANGS })
  explainLang: AttemptExplainLang;
  /** Nguồn weak: các tag yếu được nhắm tới; rỗng nếu chưa đủ dữ liệu (lúc đó lấy câu ngẫu nhiên). */
  focusTags: string[];
  @ApiProperty({ type: String, nullable: true })
  retryOfId: string | null;
  startedAt: Date;
  @ApiProperty({ type: Date, nullable: true })
  finishedAt: Date | null;
  score: PracticeScoreDto;
  items: PracticeItemDto[];
}

export class PracticeAnswerResultDto {
  questionId: string;
  correct: boolean;
  /** Trả lời sau khi hết giờ: tính sai. */
  timedOut: boolean;
  answer: string[];
  /** null nếu AI tạm thời không sinh được lời giải thích (câu trả lời vẫn đã được ghi). */
  @ApiProperty({ type: String, nullable: true })
  explanation: string | null;
  /** true khi đây là câu cuối. */
  finished: boolean;
  score: PracticeScoreDto;
}

export class PracticeTopicDto {
  tag: string;
  count: number;
}
