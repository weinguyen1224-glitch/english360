import { Controller, Get, Param, Query } from "@nestjs/common";
import { ApiNotFoundResponse, ApiOperation, ApiTags } from "@nestjs/swagger";
import {
  GrammarDetailDto,
  GrammarQueryDto,
  GrammarSummaryDto,
} from "@modules/grammar/dto/grammar.dto";
import { GrammarService } from "@modules/grammar/services/grammar.service";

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
      "Tìm không dấu, không phân biệt hoa thường, cả tiếng Việt lẫn tiếng Anh, theo tiêu đề/slug/nhóm/cách dùng (Postgres unaccent + ILIKE). Không phân trang (khoảng 40 cấu trúc). Không có q: trả hết theo thứ tự nhóm; có q: khớp tiêu đề xếp trước.",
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
