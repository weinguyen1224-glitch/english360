import { CurrentAccount } from "@common/decorators/account.decorator";
import { t } from "@common/i18n/t";
import {
  AttemptDto,
  AttemptPageDto,
  AttemptQueryDto,
  CreateAttemptDto,
  EXPLAIN_LANGS,
  SaveAnswerDto,
  SavedAnswerDto,
  SPEAKING_MODES,
  SpeakingAnswerDto,
  SubmitAttemptDto,
} from "@modules/assessment/dto/attempt.dto";
import { AttemptService } from "@modules/assessment/services/attempt.service";
import { SpeakingGradeResponseDto } from "@modules/ai/dto/grade-speaking.dto";
import type { UserEntity } from "@modules/user/entities/user.entity";
import {
  BadRequestException,
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Post,
  Put,
  Query,
  UploadedFile,
  UseInterceptors,
} from "@nestjs/common";
import { FileInterceptor } from "@nestjs/platform-express";
import {
  ApiBody,
  ApiConflictResponse,
  ApiConsumes,
  ApiNotFoundResponse,
  ApiOperation,
  ApiTags,
} from "@nestjs/swagger";
import { Throttle } from "@nestjs/throttler";
import { memoryStorage } from "multer";

const AUDIO_MIME = /^audio\/(wav|x-wav|wave|vnd\.wave)$/;
/** Nộp Writing và chấm Speaking gọi LLM nhiều lượt: giới hạn như /ai/grade. */
const AI_THROTTLE = { long: { ttl: 60_000, limit: 5 } };

/** Làm bài (H2). Cần JWT; mỗi người chỉ thấy bài của mình (của người khác trả 404). */
@ApiTags("attempts")
@Controller("attempts")
export class AttemptController {
  constructor(private readonly attemptService: AttemptService) {}

  @Post()
  @ApiOperation({
    summary: "Bắt đầu làm một đề",
    description:
      "Tạo bài làm với hạn nộp = lúc bắt đầu + durationMin. Nếu đang có bài dở còn hạn với đề này thì trả lại bài đó (kèm các câu đã lưu) để làm tiếp.",
  })
  @ApiNotFoundResponse({ description: "Không có đề với testId này" })
  start(
    @CurrentAccount() account: UserEntity,
    @Body() dto: CreateAttemptDto,
  ): Promise<AttemptDto> {
    return this.attemptService.start(account.id, dto.testId);
  }

  @Get()
  @ApiOperation({
    summary: "Lịch sử làm bài của tôi",
    description:
      "Mới nhất trước, phân trang (mặc định 20, tối đa 50). Bài Reading/Listening quá hạn chưa nộp sẽ được tự nộp trước khi trả danh sách.",
  })
  list(
    @CurrentAccount() account: UserEntity,
    @Query() query: AttemptQueryDto,
  ): Promise<AttemptPageDto> {
    return this.attemptService.list(account.id, query);
  }

  @Get(":id")
  @ApiOperation({
    summary: "Xem bài làm",
    description:
      "Đang làm: các câu đã lưu, không có đáp án. Đã nộp: điểm, band, CEFR và từng câu kèm đáp án đúng.",
  })
  @ApiNotFoundResponse({ description: "Không có bài làm này" })
  get(
    @CurrentAccount() account: UserEntity,
    @Param("id", ParseUUIDPipe) id: string,
  ): Promise<AttemptDto> {
    return this.attemptService.get(account.id, id);
  }

  @Put(":id/answers")
  @ApiOperation({
    summary: "Lưu một câu trả lời",
    description:
      "Ghi đè câu trả lời trước đó của cùng câu hỏi; value rỗng là xoá. Câu speaking phải gửi audio qua route /audio.",
  })
  @ApiConflictResponse({ description: "Bài đã nộp hoặc đã quá hạn" })
  saveAnswer(
    @CurrentAccount() account: UserEntity,
    @Param("id", ParseUUIDPipe) id: string,
    @Body() dto: SaveAnswerDto,
  ): Promise<SavedAnswerDto> {
    return this.attemptService.saveAnswer(account.id, id, dto);
  }

  /** Không dùng UploadFile() vì decorator đó upload lên R2; audio chỉ xử lý trong RAM. */
  @Post(":id/answers/:questionId/audio")
  @HttpCode(HttpStatus.OK)
  @Throttle(AI_THROTTLE)
  @ApiOperation({
    summary: "Gửi bài nói cho một câu speaking",
    description:
      "File WAV (mobile ghi 16 kHz mono, tối đa 2 phút). Chấm ngay bằng chấm Speaking của Duy, lưu transcript và kết quả; gửi lại thì ghi đè.",
  })
  @ApiConsumes("multipart/form-data")
  @ApiBody({
    schema: {
      type: "object",
      required: ["file", "mode", "explainLang"],
      properties: {
        file: { type: "string", format: "binary" },
        mode: { type: "string", enum: [...SPEAKING_MODES] },
        explainLang: { type: "string", enum: [...EXPLAIN_LANGS] },
      },
    },
  })
  @ApiConflictResponse({ description: "Bài đã nộp hoặc đã quá hạn" })
  @UseInterceptors(
    FileInterceptor("file", {
      storage: memoryStorage(),
      limits: { fileSize: 10 * 1024 * 1024, files: 1 },
    }),
  )
  saveSpeaking(
    @CurrentAccount() account: UserEntity,
    @Param("id", ParseUUIDPipe) id: string,
    @Param("questionId", ParseUUIDPipe) questionId: string,
    @UploadedFile() file: Express.Multer.File | undefined,
    @Body() dto: SpeakingAnswerDto,
  ): Promise<SpeakingGradeResponseDto> {
    // Mobile có thể gửi octet-stream; nội dung WAV được parseWav kiểm tra thật.
    if (
      !file ||
      !(
        AUDIO_MIME.test(file.mimetype) ||
        file.mimetype === "application/octet-stream"
      )
    ) {
      throw new BadRequestException(t("errors.ai.audioInvalid"));
    }
    return this.attemptService.saveSpeaking(
      account.id,
      id,
      questionId,
      file.buffer,
      dto,
    );
  }

  @Post(":id/submit")
  @HttpCode(HttpStatus.OK)
  @Throttle(AI_THROTTLE)
  @ApiOperation({
    summary: "Nộp bài và chấm",
    description:
      "Reading/Listening: so đáp án (không phân biệt hoa thường, bỏ khoảng trắng thừa), quy đổi band theo bảng IELTS rồi sang CEFR. Writing: chấm từng bài viết bằng AI, Task 2 nặng gấp đôi Task 1. Speaking: trung bình band các câu đã chấm, câu chưa ghi âm tính 0. Nộp lại bài đã nộp thì trả kết quả cũ.",
  })
  @ApiNotFoundResponse({ description: "Không có bài làm này" })
  submit(
    @CurrentAccount() account: UserEntity,
    @Param("id", ParseUUIDPipe) id: string,
    @Body() dto: SubmitAttemptDto,
  ): Promise<AttemptDto> {
    return this.attemptService.submit(account.id, id, dto.explainLang);
  }
}
