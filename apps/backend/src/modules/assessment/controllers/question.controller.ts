import { CurrentAccount } from "@common/decorators/account.decorator";
import { HintDto, HintQuestionDto } from "@modules/assessment/dto/hint.dto";
import {
  ExplainQuestionDto,
  QuestionExplanationDto,
} from "@modules/assessment/dto/question.dto";
import { QuestionExplainService } from "@modules/assessment/services/question-explain.service";
import { QuestionHintService } from "@modules/assessment/services/question-hint.service";
import type { UserEntity } from "@modules/user/entities/user.entity";
import {
  Body,
  Controller,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Post,
} from "@nestjs/common";
import {
  ApiBadRequestResponse,
  ApiConflictResponse,
  ApiForbiddenResponse,
  ApiNotFoundResponse,
  ApiOperation,
  ApiTags,
} from "@nestjs/swagger";
import { Throttle } from "@nestjs/throttler";

/** Lần đầu mỗi câu gọi LLM, sau đó đọc cache: giới hạn nới hơn chấm bài. */
const EXPLAIN_THROTTLE = { long: { ttl: 60_000, limit: 20 } };

/** Câu hỏi trong ngân hàng đề (H3). Cần JWT. */
@ApiTags("questions")
@Controller("questions")
export class QuestionController {
  constructor(
    private readonly explainService: QuestionExplainService,
    private readonly hintService: QuestionHintService,
  ) {}

  @Post(":id/hint")
  @HttpCode(HttpStatus.OK)
  @Throttle(EXPLAIN_THROTTLE)
  @ApiOperation({
    summary: "Gợi ý khi bị kẹt (H5)",
    description:
      "level 1: chiến lược chung; level 2: chỉ ra câu/đoạn văn liên quan. Gợi ý không chứa đáp án (hậu kiểm; lộ thì sinh lại, vẫn lộ thì dùng gợi ý chung). Cache theo (câu, level, ngôn ngữ). Có attemptId (bài đang làm chứa câu này) thì ghi `hintLevel` (mức cao nhất) vào item của GET /attempts/:id.",
  })
  @ApiBadRequestResponse({
    description: "Câu essay/speaking, hoặc câu không thuộc đề của attempt",
  })
  @ApiConflictResponse({ description: "Bài đã nộp" })
  @ApiNotFoundResponse({ description: "Không có câu hỏi / attempt này" })
  hint(
    @CurrentAccount() account: UserEntity,
    @Param("id", ParseUUIDPipe) id: string,
    @Body() dto: HintQuestionDto,
  ): Promise<HintDto> {
    return this.hintService.hintForUser(account.id, id, dto);
  }

  @Post(":id/explain")
  @HttpCode(HttpStatus.OK)
  @Throttle(EXPLAIN_THROTTLE)
  @ApiOperation({
    summary: "AI giải thích câu hỏi Reading/Listening",
    description:
      "Chỉ gọi được sau khi đã nộp một bài của đề chứa câu này. Câu có đáp án: giải thích vì sao đúng. Câu chưa có đáp án: AI tự giải, aiGenerated = true kèm warning, không dùng để tính điểm. Kết quả được cache theo (câu, ngôn ngữ): lần đầu mất vài giây, các lần sau trả ngay.",
  })
  @ApiBadRequestResponse({
    description: "Câu essay/speaking không có giải thích",
  })
  @ApiForbiddenResponse({ description: "Chưa nộp bài của đề này" })
  @ApiNotFoundResponse({ description: "Không có câu hỏi với id này" })
  explain(
    @CurrentAccount() account: UserEntity,
    @Param("id", ParseUUIDPipe) id: string,
    @Body() dto: ExplainQuestionDto,
  ): Promise<QuestionExplanationDto> {
    return this.explainService.explainForUser(account.id, id, dto);
  }
}
