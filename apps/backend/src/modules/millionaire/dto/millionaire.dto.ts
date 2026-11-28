import {
  GAME_STATUSES,
  type GameStatus,
  LIFELINES,
  type Lifeline,
} from "@modules/millionaire/common/game";
import { ApiProperty, ApiPropertyOptional } from "@nestjs/swagger";
import { IsIn, IsNotEmpty, IsString, MaxLength } from "class-validator";

/** POST /millionaire/games/:id/answer */
export class MillionaireAnswerDto {
  /** Id câu đang chơi (chống gửi trùng/nhầm câu). */
  @IsString()
  @IsNotEmpty()
  @MaxLength(20)
  questionId: string;

  /** Nội dung phương án đã chọn. */
  @IsString()
  @MaxLength(500)
  value: string;
}

/** POST /millionaire/games/:id/lifeline */
export class MillionaireLifelineDto {
  @ApiProperty({ enum: LIFELINES })
  @IsIn(LIFELINES)
  type: Lifeline;
}

/** Câu gửi xuống: KHÔNG có đáp án. */
export class MillionaireQuestionDto {
  id: string;
  prompt: string;
  @ApiProperty({ type: [String], minItems: 4, maxItems: 4 })
  options: string[];
}

export class MillionaireLifelinesDto {
  /** true = còn dùng được. */
  fifty: boolean;
  audience: boolean;
  ai: boolean;
}

export class MillionaireGameDto {
  id: string;
  @ApiProperty({ enum: GAME_STATUSES })
  status: GameStatus;
  /** Câu đang chơi (0..14); khi kết thúc là câu cuối đã chơi. */
  index: number;
  /** null khi status khác "playing". */
  @ApiProperty({ type: MillionaireQuestionDto, nullable: true })
  question: MillionaireQuestionDto | null;
  /** Tiền đang có / tiền nhận khi kết thúc. */
  prize: number;
  /** 15 mức thưởng. */
  @ApiProperty({ type: [Number] })
  ladder: number[];
  /** Mốc an toàn: [4, 9]. */
  @ApiProperty({ type: [Number] })
  safeIndexes: number[];
  lifelines: MillionaireLifelinesDto;
}

export class MillionaireAnswerResultDto {
  correct: boolean;
  /** Nội dung đáp án đúng. */
  answer: string;
  game: MillionaireGameDto;
}

/** fifty: `remove`; audience: `percents`; ai: `hint`. */
export class MillionaireLifelineResultDto {
  /** 2 phương án sai bị bỏ (nội dung). */
  @ApiPropertyOptional({ type: [String] })
  remove?: string[];
  /** % theo nội dung phương án, tổng 100. */
  @ApiPropertyOptional({
    type: "object",
    additionalProperties: { type: "number" },
  })
  percents?: Record<string, number>;
  @ApiPropertyOptional()
  hint?: string;
}

/** Output LLM cho trợ giúp "hỏi AI". */
export class MillionaireHintResult {
  @IsString()
  @IsNotEmpty()
  @MaxLength(500)
  hint: string;
}
