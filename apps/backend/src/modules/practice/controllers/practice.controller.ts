import { CurrentAccount } from "@common/decorators/account.decorator";
import { HintDto, PracticeHintDto } from "@modules/assessment/dto/hint.dto";
import {
  CreatePracticeSessionDto,
  PracticeAnswerDto,
  PracticeAnswerResultDto,
  PracticeSessionDto,
  PracticeTopicDto,
} from "@modules/practice/dto/practice.dto";
import { PracticeHintService } from "@modules/practice/services/practice-hint.service";
import { PracticeService } from "@modules/practice/services/practice.service";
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
  ApiBadGatewayResponse,
  ApiBadRequestResponse,
  ApiConflictResponse,
  ApiNotFoundResponse,
  ApiOperation,
  ApiTags,
} from "@nestjs/swagger";
import { Throttle } from "@nestjs/throttler";

/** Tạo phiên có thể gọi LLM (nguồn ai): giới hạn chặt hơn mặc định. */
const CREATE_THROTTLE = { long: { ttl: 60_000, limit: 10 } };

/** Luyện quiz (H4). Cần JWT; mỗi người chỉ thấy phiên của mình (của người khác trả 404). */
@ApiTags("practice")
@Controller("practice")
export class PracticeController {
  constructor(
    private readonly practiceService: PracticeService,
    private readonly hintService: PracticeHintService,
  ) {}

  @Get("topics")
  @ApiOperation({
    summary: "Chủ đề của ngân hàng câu",
    description:
      "Các tag dùng làm `topic` cho nguồn bank, kèm số câu. Dùng cho màn cấu hình.",
  })
  topics(): Promise<PracticeTopicDto[]> {
    return this.practiceService.topics();
  }

  @Post("sessions")
  @Throttle(CREATE_THROTTLE)
  @ApiOperation({
    summary: "Tạo phiên luyện",
    description: [
      "bank: câu ngẫu nhiên trong ngân hàng (topic = một tag ở /practice/topics), ưu tiên câu ít gặp.",
      "weak: câu thuộc các tag hay sai (như weakTags của /stats/me, tính cả bài thi lẫn các phiên luyện); chưa đủ dữ liệu thì lấy ngẫu nhiên, xem focusTags.",
      "ai: AI sinh câu mới theo topic tự do, tối đa 15 câu (mất vài giây đến vài chục giây). Mỗi người một lượt sinh một lúc (409 nếu đang sinh).",
      "Câu trả về không kèm đáp án. Có thể ít hơn `count` nếu ngân hàng không đủ câu.",
      "secondsPerQuestion: đồng hồ tính ở server; câu i bắt đầu khi câu trước được trả lời.",
    ].join("\n\n"),
  })
  @ApiBadRequestResponse({ description: "Không có câu nào cho topic này" })
  @ApiBadGatewayResponse({ description: "AI sinh câu không hợp lệ" })
  create(
    @CurrentAccount() account: UserEntity,
    @Body() dto: CreatePracticeSessionDto,
  ): Promise<PracticeSessionDto> {
    return this.practiceService.create(account.id, dto);
  }

  @Get("sessions/:id")
  @ApiOperation({
    summary: "Xem một phiên (tổng kết)",
    description:
      "Câu đã trả lời có kèm value/correct/answer; câu chưa trả lời thì các trường đó là null.",
  })
  @ApiNotFoundResponse({ description: "Không có phiên này" })
  get(
    @CurrentAccount() account: UserEntity,
    @Param("id", ParseUUIDPipe) id: string,
  ): Promise<PracticeSessionDto> {
    return this.practiceService.get(account.id, id);
  }

  @Post("sessions/:id/answer")
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: "Trả lời một câu",
    description:
      "Trả { correct, answer, explanation }. Phải trả lời theo thứ tự (câu chưa trả lời đầu tiên), nếu không trả 409. Hết giờ thì gửi value rỗng; trả lời sau khi hết giờ cũng tính sai (timedOut = true). Giờ của câu sau tính từ lúc nhận kết quả câu này. Lần đầu một câu chưa có lời giải thích có thể mất vài giây (tối đa ~15 giây, quá thì explanation = null).",
  })
  @ApiBadRequestResponse({ description: "Câu không thuộc phiên" })
  @ApiConflictResponse({ description: "Câu đã được trả lời" })
  @ApiNotFoundResponse({ description: "Không có phiên này" })
  answer(
    @CurrentAccount() account: UserEntity,
    @Param("id", ParseUUIDPipe) id: string,
    @Body() dto: PracticeAnswerDto,
  ): Promise<PracticeAnswerResultDto> {
    return this.practiceService.answer(account.id, id, dto);
  }

  @Post("sessions/:id/hint")
  @HttpCode(HttpStatus.OK)
  @Throttle({ long: { ttl: 60_000, limit: 20 } })
  @ApiOperation({
    summary: "Gợi ý khi bị kẹt (H5)",
    description:
      'level 1: chiến lược chung; level 2: chỉ ra phần liên quan. Không chứa đáp án. explainLang mặc định "vi". Ghi `hintLevel` (mức cao nhất) vào item.',
  })
  @ApiBadRequestResponse({ description: "Câu không thuộc phiên" })
  @ApiNotFoundResponse({ description: "Không có phiên này" })
  hint(
    @CurrentAccount() account: UserEntity,
    @Param("id", ParseUUIDPipe) id: string,
    @Body() dto: PracticeHintDto,
  ): Promise<HintDto> {
    return this.hintService.hint(account.id, id, dto);
  }

  @Post("sessions/:id/retry")
  @Throttle(CREATE_THROTTLE)
  @ApiOperation({
    summary: "Luyện lại câu sai",
    description:
      "Tạo phiên mới gồm các câu đã trả lời sai hoặc hết giờ của phiên này, cùng cấu hình.",
  })
  @ApiBadRequestResponse({ description: "Phiên không có câu sai" })
  @ApiNotFoundResponse({ description: "Không có phiên này" })
  retry(
    @CurrentAccount() account: UserEntity,
    @Param("id", ParseUUIDPipe) id: string,
  ): Promise<PracticeSessionDto> {
    return this.practiceService.retry(account.id, id);
  }
}
