import { CurrentAccount } from "@common/decorators/account.decorator";
import {
  MillionaireAnswerDto,
  MillionaireAnswerResultDto,
  MillionaireGameDto,
  MillionaireLifelineDto,
  MillionaireLifelineResultDto,
} from "@modules/millionaire/dto/millionaire.dto";
import { MillionaireService } from "@modules/millionaire/services/millionaire.service";
import type { UserEntity } from "@modules/user/entities/user.entity";
import {
  Body,
  Controller,
  Get,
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

/** Trợ giúp "hỏi AI" gọi LLM. */
const LIFELINE_THROTTLE = { long: { ttl: 60_000, limit: 20 } };

/** Ai là triệu phú (D7). Cần JWT; lượt chơi của người khác trả 404, lượt đã kết thúc trả 409. */
@ApiTags("millionaire")
@Controller("millionaire/games")
export class MillionaireController {
  constructor(private readonly millionaireService: MillionaireService) {}

  @Post()
  @ApiOperation({
    summary: "Bắt đầu lượt chơi",
    description:
      "15 câu, độ khó tăng dần. Câu gửi xuống không có đáp án. Body rỗng `{}`.",
  })
  start(@CurrentAccount() account: UserEntity): Promise<MillionaireGameDto> {
    return this.millionaireService.start(account.id);
  }

  @Get(":id")
  @ApiOperation({ summary: "Xem lượt chơi" })
  @ApiNotFoundResponse()
  get(
    @CurrentAccount() account: UserEntity,
    @Param("id", ParseUUIDPipe) id: string,
  ): Promise<MillionaireGameDto> {
    return this.millionaireService.get(account.id, id);
  }

  @Post(":id/answer")
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: "Trả lời câu hiện tại",
    description:
      "value = nội dung phương án. Sai: status = lost, prize = mốc an toàn đã qua. Đúng câu 15: won. Trả đáp án đúng sau khi trả lời.",
  })
  @ApiBadRequestResponse({ description: "questionId không phải câu đang chơi" })
  @ApiNotFoundResponse()
  @ApiConflictResponse({ description: "Lượt đã kết thúc" })
  answer(
    @CurrentAccount() account: UserEntity,
    @Param("id", ParseUUIDPipe) id: string,
    @Body() dto: MillionaireAnswerDto,
  ): Promise<MillionaireAnswerResultDto> {
    return this.millionaireService.answer(account.id, id, dto);
  }

  @Post(":id/lifeline")
  @HttpCode(HttpStatus.OK)
  @Throttle(LIFELINE_THROTTLE)
  @ApiOperation({
    summary: "Dùng quyền trợ giúp",
    description:
      "fifty → { remove: [2 phương án sai] }; audience → { percents: { [phương án]: % } }; ai → { hint } (client đếm 20 giây). Mỗi loại một lần (409).",
  })
  @ApiNotFoundResponse()
  @ApiConflictResponse()
  lifeline(
    @CurrentAccount() account: UserEntity,
    @Param("id", ParseUUIDPipe) id: string,
    @Body() dto: MillionaireLifelineDto,
  ): Promise<MillionaireLifelineResultDto> {
    return this.millionaireService.lifeline(account.id, id, dto.type);
  }

  @Post(":id/walk-away")
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: "Dừng cuộc chơi, giữ tiền câu đã trả lời đúng gần nhất",
  })
  @ApiNotFoundResponse()
  @ApiConflictResponse()
  walkAway(
    @CurrentAccount() account: UserEntity,
    @Param("id", ParseUUIDPipe) id: string,
  ): Promise<MillionaireGameDto> {
    return this.millionaireService.walkAway(account.id, id);
  }
}
