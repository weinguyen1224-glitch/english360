import {
  TestDetailDto,
  TestPageDto,
  TestQueryDto,
} from "@modules/assessment/dto/test.dto";
import { TestService } from "@modules/assessment/services/test.service";
import { Controller, Get, Param, ParseUUIDPipe, Query } from "@nestjs/common";
import { ApiNotFoundResponse, ApiOperation, ApiTags } from "@nestjs/swagger";

/** Ngân hàng đề (H1). Chỉ đọc, cần JWT (guard global). Response không bao giờ có đáp án. */
@ApiTags("tests")
@Controller("tests")
export class TestController {
  constructor(private readonly testService: TestService) {}

  @Get()
  @ApiOperation({
    summary: "Danh sách đề thi",
    description:
      "Lọc theo skill và level, phân trang (mặc định 20, tối đa 50), sắp theo slug.",
  })
  list(@Query() query: TestQueryDto): Promise<TestPageDto> {
    return this.testService.list(query);
  }

  @Get(":id")
  @ApiOperation({
    summary: "Chi tiết đề thi để làm bài",
    description:
      "Gồm section (passage, audioUrl) và câu hỏi theo thứ tự. Không kèm đáp án.",
  })
  @ApiNotFoundResponse({ description: "Không có đề với id này" })
  findDetail(@Param("id", ParseUUIDPipe) id: string): Promise<TestDetailDto> {
    return this.testService.findDetail(id);
  }
}
