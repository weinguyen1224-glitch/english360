import { CurrentAccount } from "@common/decorators/account.decorator";
import {
  DailyCompleteDto,
  DailyQueryDto,
  DailyTodayDto,
} from "@modules/daily/dto/daily.dto";
import { DailyService } from "@modules/daily/services/daily.service";
import type { UserEntity } from "@modules/user/entities/user.entity";
import {
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Post,
  Query,
} from "@nestjs/common";
import { ApiOperation, ApiTags } from "@nestjs/swagger";

type Account = Pick<UserEntity, "id">;

/**
 * Bài học hằng ngày (O3a). Cần JWT (guard global), dữ liệu theo từng người dùng.
 * Không kế thừa BaseController: không mở CRUD cho user.
 */
@ApiTags("daily")
@Controller("daily")
export class DailyController {
  constructor(private readonly dailyService: DailyService) {}

  @Get("today")
  @ApiOperation({
    summary: "Bài học hôm nay",
    description:
      "Gọi lại trong cùng ngày (giờ VN) trả đúng bộ cũ. words/questions là số tối đa, có thể trả ít hơn. Câu hỏi kèm đáp án vì đây là bài luyện.",
  })
  getToday(
    @CurrentAccount() account: Account,
    @Query() query: DailyQueryDto,
  ): Promise<DailyTodayDto> {
    return this.dailyService.getToday(account.id, query);
  }

  @Post("today/complete")
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: "Đánh dấu hoàn thành bài hôm nay",
    description:
      "Tăng streak; gọi lần 2 trong ngày trả lại streak cũ, không tăng thêm.",
  })
  complete(@CurrentAccount() account: Account): Promise<DailyCompleteDto> {
    return this.dailyService.complete(account.id);
  }
}
