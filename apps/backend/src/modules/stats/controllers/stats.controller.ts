import { CurrentAccount } from "@common/decorators/account.decorator";
import { StatsMeDto } from "@modules/stats/dto/stats.dto";
import { StatsService } from "@modules/stats/services/stats.service";
import type { UserEntity } from "@modules/user/entities/user.entity";
import { Controller, Get } from "@nestjs/common";
import { ApiOperation, ApiTags } from "@nestjs/swagger";

/** Thống kê của chính người gọi (H6). Cần JWT. */
@ApiTags("stats")
@Controller("stats")
export class StatsController {
  constructor(private readonly statsService: StatsService) {}

  @Get("me")
  @ApiOperation({
    summary: "Band theo kỹ năng, lịch sử band và điểm yếu của tôi",
    description:
      "Tính từ các bài đã nộp. Chưa làm bài nào thì bandBySkill toàn null, history và weakTags rỗng (không trả 404).",
  })
  getMe(@CurrentAccount() account: UserEntity): Promise<StatsMeDto> {
    return this.statsService.getMe(account.id);
  }
}
