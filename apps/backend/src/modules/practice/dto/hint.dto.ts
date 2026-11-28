import {
  type AttemptExplainLang,
  EXPLAIN_LANGS,
} from "@modules/assessment/dto/attempt.dto";
import { HINT_LEVELS, type HintLevel } from "@modules/practice/common/hint";
import { ApiProperty, ApiPropertyOptional } from "@nestjs/swagger";
import { IsIn, IsOptional, IsUUID } from "class-validator";

/** POST /questions/:id/hint. Gửi đúng một trong attemptId (đang làm bài thi) hoặc sessionId (đang luyện quiz). */
export class QuestionHintRequestDto {
  /** 1: gợi ý chung; 2: chỉ ra đoạn liên quan (câu không có bài đọc: nêu đúng quy tắc cần dùng). */
  @ApiProperty({ enum: HINT_LEVELS })
  @IsIn(HINT_LEVELS)
  level: HintLevel;

  /** Bài thi đang làm chứa câu này (:id là id câu trong đề). */
  @IsOptional()
  @IsUUID()
  attemptId?: string;

  /** Phiên luyện quiz chứa câu này (:id là questionId trong phiên). */
  @IsOptional()
  @IsUUID()
  sessionId?: string;

  /** Ngôn ngữ gợi ý; mặc định: theo phiên luyện, hoặc "vi" với bài thi. */
  @ApiPropertyOptional({ enum: EXPLAIN_LANGS })
  @IsOptional()
  @IsIn(EXPLAIN_LANGS)
  lang?: AttemptExplainLang;
}

export class QuestionHintDto {
  hint: string;
  @ApiProperty({ enum: HINT_LEVELS })
  level: HintLevel;
}
