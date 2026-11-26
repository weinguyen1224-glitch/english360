import { Body, Controller, HttpCode, HttpStatus, Post } from "@nestjs/common";
import { ApiTags } from "@nestjs/swagger";
import { Throttle } from "@nestjs/throttler";
import {
  GradeWritingDto,
  WritingGradeResponseDto,
} from "../dto/grade-writing.dto";
import { AiGradingService } from "../services/ai-grading.service";

/** Quyền USER (guard JWT global). Mỗi lần chấm tốn GRADING_SAMPLES lượt LLM => giới hạn 5/phút. */
@ApiTags("ai-grading")
@Controller("ai/grade")
@Throttle({ long: { ttl: 60_000, limit: 5 } })
export class GradingController {
  constructor(private readonly grading: AiGradingService) {}

  @Post("writing")
  @HttpCode(HttpStatus.OK)
  gradeWriting(@Body() dto: GradeWritingDto): Promise<WritingGradeResponseDto> {
    return this.grading.gradeWriting(dto);
  }
}
