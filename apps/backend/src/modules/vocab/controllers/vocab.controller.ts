import { CurrentAccount } from "@common/decorators/account.decorator";
import type { UserEntity } from "@modules/user/entities/user.entity";
import {
  DeckDetailDto,
  DeckSummaryDto,
  DueCardsDto,
  DueQueryDto,
  GenerateDeckDto,
  ReviewCardDto,
  ReviewResultDto,
} from "@modules/vocab/dto/vocab.dto";
import { VocabService } from "@modules/vocab/services/vocab.service";
import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
} from "@nestjs/common";
import {
  ApiBadGatewayResponse,
  ApiNotFoundResponse,
  ApiOperation,
  ApiTags,
} from "@nestjs/swagger";
import { Throttle } from "@nestjs/throttler";

type Account = Pick<UserEntity, "id">;

/** Sinh bộ thẻ gọi LLM: giới hạn chặt hơn mặc định. */
const GENERATE_THROTTLE = { long: { ttl: 60_000, limit: 10 } };

/**
 * Flashcard + ôn tập SM-2 (O1a). Cần JWT. Người dùng thấy bộ hệ thống (seed) và bộ AI sinh của
 * chính mình; bộ/thẻ của người khác trả 404.
 */
@ApiTags("vocab")
@Controller("vocab")
export class VocabController {
  constructor(private readonly vocabService: VocabService) {}

  @Get("decks")
  @ApiOperation({
    summary: "Danh sách bộ thẻ",
    description:
      "Bộ hệ thống trước, rồi bộ của người dùng (mới nhất trước). dueCount = thẻ mới + thẻ đến hạn.",
  })
  listDecks(@CurrentAccount() account: Account): Promise<DeckSummaryDto[]> {
    return this.vocabService.listDecks(account.id);
  }

  @Get("decks/:id")
  @ApiOperation({ summary: "Chi tiết bộ thẻ kèm trạng thái ôn từng thẻ" })
  @ApiNotFoundResponse({ description: "Không có bộ này" })
  getDeck(
    @CurrentAccount() account: Account,
    @Param("id", ParseUUIDPipe) id: string,
  ): Promise<DeckDetailDto> {
    return this.vocabService.getDeck(account.id, id);
  }

  @Post("decks/generate")
  @Throttle(GENERATE_THROTTLE)
  @ApiOperation({
    summary: "AI sinh bộ thẻ mới",
    description:
      "Không truyền topic thì chọn ngẫu nhiên. Không trùng từ đã có trong các bộ người dùng thấy được; có thể ít hơn count. Mất vài giây đến vài chục giây.",
  })
  @ApiBadGatewayResponse({ description: "AI không sinh được thẻ hợp lệ" })
  generate(
    @CurrentAccount() account: Account,
    @Body() dto: GenerateDeckDto,
  ): Promise<DeckDetailDto> {
    return this.vocabService.generateDeck(account.id, dto);
  }

  @Get("due")
  @ApiOperation({
    summary: "Thẻ cần ôn",
    description:
      "Thẻ đến hạn trước (hạn sớm nhất trước), rồi thẻ mới. limit mặc định 20.",
  })
  due(
    @CurrentAccount() account: Account,
    @Query() query: DueQueryDto,
  ): Promise<DueCardsDto> {
    return this.vocabService.due(account.id, query);
  }

  @Post("cards/:id/review")
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: "Chấm một lần ôn (SM-2)",
    description: "Trả lịch ôn kế tiếp.",
  })
  @ApiNotFoundResponse({ description: "Không có thẻ này" })
  review(
    @CurrentAccount() account: Account,
    @Param("id", ParseUUIDPipe) id: string,
    @Body() dto: ReviewCardDto,
  ): Promise<ReviewResultDto> {
    return this.vocabService.review(account.id, id, dto.grade);
  }
}
