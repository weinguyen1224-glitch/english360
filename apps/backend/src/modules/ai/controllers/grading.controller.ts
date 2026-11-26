import { t } from "@common/i18n/t";
import {
  BadRequestException,
  Body,
  Controller,
  HttpCode,
  HttpStatus,
  Post,
  UploadedFile,
  UseInterceptors,
} from "@nestjs/common";
import { FileInterceptor } from "@nestjs/platform-express";
import { ApiBody, ApiConsumes, ApiTags } from "@nestjs/swagger";
import { Throttle } from "@nestjs/throttler";
import { memoryStorage } from "multer";
import {
  GradeSpeakingDto,
  SpeakingGradeResponseDto,
} from "../dto/grade-speaking.dto";
import {
  GradeWritingDto,
  WritingGradeResponseDto,
} from "../dto/grade-writing.dto";
import { AiGradingService } from "../services/ai-grading.service";

const AUDIO_MIME = /^audio\/(wav|x-wav|wave|vnd\.wave)$/;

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

  /** Không dùng UploadFile() vì decorator đó upload lên R2; audio chỉ xử lý trong RAM. */
  @Post("speaking")
  @HttpCode(HttpStatus.OK)
  @ApiConsumes("multipart/form-data")
  @ApiBody({
    schema: {
      type: "object",
      required: ["file", "questionText", "mode", "explainLang"],
      properties: {
        file: { type: "string", format: "binary" },
        questionText: { type: "string" },
        mode: { type: "string", enum: ["strict", "casual"] },
        explainLang: { type: "string", enum: ["vi", "en"] },
      },
    },
  })
  @UseInterceptors(
    FileInterceptor("file", {
      storage: memoryStorage(),
      limits: { fileSize: 10 * 1024 * 1024, files: 1 },
    }),
  )
  gradeSpeaking(
    @UploadedFile() file: Express.Multer.File | undefined,
    @Body() dto: GradeSpeakingDto,
  ): Promise<SpeakingGradeResponseDto> {
    // Mobile có thể gửi octet-stream; nội dung WAV được parseWav kiểm tra thật.
    if (
      !file ||
      !(
        AUDIO_MIME.test(file.mimetype) ||
        file.mimetype === "application/octet-stream"
      )
    )
      throw new BadRequestException(t("errors.ai.audioInvalid"));
    return this.grading.gradeSpeaking(file.buffer, dto);
  }
}
