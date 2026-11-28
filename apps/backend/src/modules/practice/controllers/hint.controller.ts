import { CurrentAccount } from "@common/decorators/account.decorator";
import {
  QuestionHintDto,
  QuestionHintRequestDto,
} from "@modules/practice/dto/hint.dto";
import { HintService } from "@modules/practice/services/hint.service";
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
  ApiNotFoundResponse,
  ApiOperation,
  ApiTags,
} from "@nestjs/swagger";
import { Throttle } from "@nestjs/throttler";

/** Gợi ý lần đầu mỗi câu gọi LLM, sau đó đọc cache. */
const HINT_THROTTLE = { long: { ttl: 60_000, limit: 30 } };

/** Gợi ý khi bị kẹt (H5). Nằm ở module practice vì dùng chung cho luyện quiz và bài thi. */
@ApiTags("questions")
@Controller("questions")
export class HintController {
  constructor(private readonly hintService: HintService) {}

  @Post(":id/hint")
  @HttpCode(HttpStatus.OK)
  @Throttle(HINT_THROTTLE)
  @ApiOperation({
    summary: "Gợi ý cho câu đang làm",
    description: [
      "Gửi đúng một trong attemptId (bài thi đang làm, :id là id câu trong đề) hoặc sessionId (phiên luyện quiz, :id là questionId trong phiên).",
      "level 1: gợi ý chung. level 2: chỉ ra đoạn liên quan trong bài; câu không có bài đọc thì nêu quy tắc cần dùng.",
      "Gợi ý không bao giờ chứa đáp án. Câu đã dùng gợi ý có hintLevel trong kết quả (GET /attempts/:id, GET /practice/sessions/:id).",
      "Chế độ thi thật nên ẩn nút này ở app; server chỉ ghi nhận.",
    ].join("\n\n"),
  })
  @ApiBadRequestResponse({
    description:
      "Thiếu/thừa attemptId và sessionId, câu không thuộc bài, hoặc câu essay/speaking",
  })
  @ApiConflictResponse({
    description: "Bài đã nộp/hết giờ, hoặc câu đã được trả lời",
  })
  @ApiNotFoundResponse({ description: "Không có bài làm/phiên này" })
  hint(
    @CurrentAccount() account: UserEntity,
    @Param("id", ParseUUIDPipe) id: string,
    @Body() dto: QuestionHintRequestDto,
  ): Promise<QuestionHintDto> {
    return this.hintService.hint(account.id, id, dto);
  }
}
