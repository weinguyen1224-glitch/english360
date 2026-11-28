import {
    type AttemptExplainLang,
    EXPLAIN_LANGS,
} from "@modules/assessment/dto/attempt.dto";
import { CHAT_ROLES, type ChatRole } from "@modules/chat/entities/chat-message.entity";
import { ApiProperty, ApiPropertyOptional } from "@nestjs/swagger";
import { Type } from "class-transformer";
import {
    ArrayMaxSize,
    IsArray,
    IsIn,
    IsInt,
    IsNotEmpty,
    IsOptional,
    IsString,
    IsUUID,
    Max,
    MaxLength,
    Min,
    MinLength,
    ValidateNested,
} from "class-validator";

/** POST /chat/conversations */
export class CreateConversationDto {
  /** Bỏ trống: lấy từ tin nhắn đầu tiên. */
  @ApiPropertyOptional({ maxLength: 60 })
  @IsOptional()
  @IsString()
  @MaxLength(60)
  title?: string;
}

export class ConversationDto {
  id: string;
  title: string | null;
  createdAt: Date;
  updatedAt: Date;
}

export class ChatMessageDto {
  id: string;
  @ApiProperty({ enum: CHAT_ROLES })
  role: ChatRole;
  content: string;
  createdAt: Date;
}

export class ChatContextDto {
  /** Slug cấu trúc ngữ pháp đang xem; nội dung được đưa vào prompt. */
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(120)
  grammarSlug?: string;

  @ApiPropertyOptional({ format: "uuid" })
  @IsOptional()
  @IsUUID()
  questionId?: string;
}

/** POST /chat/conversations/:id/messages (trả về text/event-stream). */
export class SendMessageDto {
  @ApiProperty({ minLength: 1, maxLength: 2000 })
  @IsString()
  @MinLength(1)
  @MaxLength(2000)
  content: string;

  @ApiPropertyOptional({ type: ChatContextDto })
  @IsOptional()
  @ValidateNested()
  @Type(() => ChatContextDto)
  context?: ChatContextDto;

  @ApiProperty({ enum: EXPLAIN_LANGS })
  @IsIn(EXPLAIN_LANGS)
  explainLang: AttemptExplainLang;
}

export class QuizIntentDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(60)
  topic: string;

  @IsInt()
  @Min(1)
  @Max(15)
  count: number;
}

/** Output LLM sau mỗi câu trả lời. */
export class ChatFollowupResult {
  @IsArray()
  @ArrayMaxSize(5)
  @IsString({ each: true })
  @MaxLength(120, { each: true })
  suggestions: string[];

  @IsOptional()
  @ValidateNested()
  @Type(() => QuizIntentDto)
  quiz?: QuizIntentDto | null;
}
