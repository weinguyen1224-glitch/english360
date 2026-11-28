import {
  ANSWER_MAX_LENGTH,
  ATTEMPT_STATUSES,
  ATTEMPTS_PAGE_SIZE_MAX,
  type AttemptStatus,
  CEFR_LEVELS,
  type CefrLevel,
  TEST_SKILLS,
  type TestSkill,
} from "@modules/assessment/common/constant";
import { ApiProperty, ApiPropertyOptional } from "@nestjs/swagger";
import {
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  Max,
  MaxLength,
  Min,
} from "class-validator";

export const EXPLAIN_LANGS = ["vi", "en"] as const;
export type AttemptExplainLang = (typeof EXPLAIN_LANGS)[number];
export const SPEAKING_MODES = ["strict", "casual"] as const;

/** POST /attempts */
export class CreateAttemptDto {
  @IsUUID()
  testId: string;
}

/** PUT /attempts/:id/answers. Gửi lại cùng questionId thì ghi đè. */
export class SaveAnswerDto {
  @IsUUID()
  questionId: string;

  /** Đáp án (mcq/matching: đúng chuỗi option; tfng: TRUE/FALSE/NOT GIVEN...; essay: cả bài viết). Chuỗi rỗng = xoá câu trả lời. */
  @IsString()
  @MaxLength(ANSWER_MAX_LENGTH)
  value: string;
}

/** POST /attempts/:id/submit */
export class SubmitAttemptDto {
  /** Ngôn ngữ nhận xét khi chấm Writing, mặc định "vi". */
  @ApiPropertyOptional({ enum: EXPLAIN_LANGS })
  @IsOptional()
  @IsIn(EXPLAIN_LANGS)
  explainLang?: AttemptExplainLang;
}

/** Các trường text đi kèm file audio ở POST /attempts/:id/answers/:questionId/audio */
export class SpeakingAnswerDto {
  @ApiProperty({ enum: SPEAKING_MODES })
  @IsIn(SPEAKING_MODES)
  mode: (typeof SPEAKING_MODES)[number];

  @ApiProperty({ enum: EXPLAIN_LANGS })
  @IsIn(EXPLAIN_LANGS)
  explainLang: AttemptExplainLang;
}

/** GET /attempts?mine=true&status=&page=&size= */
export class AttemptQueryDto {
  /** Luôn chỉ trả bài của chính người gọi; nhận `mine=true` cho khớp đặc tả. */
  @IsOptional()
  @IsIn(["true", "false"])
  mine?: string;

  @ApiPropertyOptional({ enum: ATTEMPT_STATUSES })
  @IsOptional()
  @IsIn(ATTEMPT_STATUSES)
  status?: AttemptStatus;

  @IsOptional()
  @IsInt()
  @Min(1)
  page?: number;

  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(ATTEMPTS_PAGE_SIZE_MAX)
  size?: number;
}

export class SavedAnswerDto {
  questionId: string;
  value: string | null;
}

export class AttemptItemDto {
  questionId: string;
  /** Câu trả lời đã lưu; null nếu bỏ trống. Speaking: transcript. */
  value: string | null;
  /** Chỉ có sau khi nộp, với câu khách quan đã có đáp án; còn lại null. */
  correct: boolean | null;
  /** Đáp án đúng, chỉ trả sau khi nộp. null nếu câu chưa có đáp án hoặc bài chưa nộp. */
  answer: string[] | null;
  /** Kết quả chấm AI (essay: WritingGradeResponse, speaking: SpeakingGradeResponse) hoặc { error }. */
  @ApiPropertyOptional({
    type: "object",
    additionalProperties: true,
    nullable: true,
  })
  grading: Record<string, unknown> | null;
  /** Mức gợi ý cao nhất đã xin (POST /questions/:id/hint kèm attemptId); null = chưa xin. */
  @ApiProperty({ type: Number, nullable: true })
  hintLevel: number | null;
}

/** Trạng thái một attempt. Khi `status = in_progress` các trường điểm đều null và items không có đáp án. */
export class AttemptDto {
  id: string;
  testId: string;
  title: string;
  @ApiProperty({ enum: TEST_SKILLS })
  skill: TestSkill;
  @ApiProperty({ enum: ATTEMPT_STATUSES })
  status: AttemptStatus;
  startedAt: Date;
  /** Hạn nộp. Quá hạn thì không lưu thêm câu trả lời; bài Reading/Listening tự nộp. */
  deadlineAt: Date;
  submittedAt: Date | null;
  /** Số câu đúng (Reading/Listening). */
  raw: number | null;
  /** Số câu được chấm (Reading/Listening), không tính câu chưa có đáp án. */
  total: number | null;
  band: number | null;
  @ApiPropertyOptional({ enum: CEFR_LEVELS, nullable: true })
  cefr: CefrLevel | null;
  /** Theo thứ tự section rồi câu hỏi trong đề. */
  items: AttemptItemDto[];
}

export class AttemptSummaryDto {
  id: string;
  testId: string;
  title: string;
  @ApiProperty({ enum: TEST_SKILLS })
  skill: TestSkill;
  @ApiProperty({ enum: ATTEMPT_STATUSES })
  status: AttemptStatus;
  startedAt: Date;
  submittedAt: Date | null;
  raw: number | null;
  total: number | null;
  band: number | null;
  @ApiPropertyOptional({ enum: CEFR_LEVELS, nullable: true })
  cefr: CefrLevel | null;
}

export class AttemptPageDto {
  items: AttemptSummaryDto[];
  total: number;
  page: number;
  size: number;
  totalPages: number;
}
