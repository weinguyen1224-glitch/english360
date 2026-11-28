import {
  GrammarDetailDto,
  GrammarQueryDto,
  GrammarSummaryDto,
} from "@modules/grammar/dto/grammar.dto";
import { GrammarService } from "@modules/grammar/services/grammar.service";
import { Controller, Get, Param, Query } from "@nestjs/common";
import { ApiNotFoundResponse, ApiOperation, ApiTags } from "@nestjs/swagger";

/**
 * Tra cứu ngữ pháp (O4a). Chỉ đọc, cần JWT (guard global).
 * Không kế thừa BaseController: dữ liệu nạp bằng seed, không mở CRUD cho user.
 */
@ApiTags("grammar")
@Controller("grammar")
export class GrammarController {
  constructor(private readonly grammarService: GrammarService) {}

  @Get()
  @ApiOperation({
    summary: "Danh sách cấu trúc ngữ pháp",
    description:
      "Tìm không dấu, không phân biệt hoa thường theo tiêu đề/slug/nhóm. Không phân trang, sắp theo group rồi title.",
  })
  search(@Query() query: GrammarQueryDto): Promise<GrammarSummaryDto[]> {
    return this.grammarService.search(query);
  }

  @Get(":slug")
  @ApiOperation({ summary: "Chi tiết một cấu trúc ngữ pháp" })
  @ApiNotFoundResponse({ description: "Không có cấu trúc với slug này" })
  findBySlug(@Param("slug") slug: string): Promise<GrammarDetailDto> {
    return this.grammarService.findBySlug(slug);
  }
}
