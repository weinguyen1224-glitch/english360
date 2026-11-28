import { CurrentAccount } from "@common/decorators/account.decorator";
import { t } from "@common/i18n/t";
import {
  ChatMessageDto,
  ConversationDto,
  CreateConversationDto,
  SendMessageDto,
} from "@modules/chat/dto/chat.dto";
import { ChatService } from "@modules/chat/services/chat.service";
import type { UserEntity } from "@modules/user/entities/user.entity";
import {
  Body,
  Controller,
  Get,
  Logger,
  Param,
  ParseUUIDPipe,
  Post,
  Res,
} from "@nestjs/common";
import {
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiProduces,
  ApiTags,
  ApiTooManyRequestsResponse,
} from "@nestjs/swagger";
import { Throttle } from "@nestjs/throttler";
import type { Response } from "express";

/** 30 tin nhắn / giờ / người. */
const MESSAGE_THROTTLE = { long: { ttl: 3_600_000, limit: 30 } };

/** AI tutor chat (O5a, O6a). Cần JWT; hội thoại của người khác trả 404. */
@ApiTags("chat")
@Controller("chat")
export class ChatController {
  private readonly logger = new Logger(ChatController.name);

  constructor(private readonly chatService: ChatService) {}

  @Post("conversations")
  @ApiOperation({ summary: "Tạo hội thoại" })
  create(
    @CurrentAccount() account: UserEntity,
    @Body() dto: CreateConversationDto,
  ): Promise<ConversationDto> {
    return this.chatService.create(account.id, dto.title);
  }

  @Get("conversations")
  @ApiOperation({ summary: "Danh sách hội thoại, mới nhất trước" })
  list(@CurrentAccount() account: UserEntity): Promise<ConversationDto[]> {
    return this.chatService.list(account.id);
  }

  @Get("conversations/:id/messages")
  @ApiOperation({ summary: "Tin nhắn của hội thoại, cũ nhất trước" })
  @ApiNotFoundResponse()
  messages(
    @CurrentAccount() account: UserEntity,
    @Param("id", ParseUUIDPipe) id: string,
  ): Promise<ChatMessageDto[]> {
    return this.chatService.history(account.id, id);
  }

  @Post("conversations/:id/messages")
  @Throttle(MESSAGE_THROTTLE)
  @ApiOperation({
    summary: "Gửi tin nhắn, nhận câu trả lời dạng SSE",
    description: [
      "Response `text/event-stream`, KHÔNG bọc `{ data }`.",
      'Lặp `data: {"delta":"..."}`, cuối cùng `data: {"done":true,"messageId":"...","suggestions":["..","..",".."],"quiz":{"topic":"...","count":10}}` (`quiz` chỉ có khi người dùng yêu cầu tạo quiz).',
      'Lỗi giữa chừng: `data: {"error":"..."}` rồi đóng. 404 (JSON) nếu hội thoại không phải của mình. Giới hạn 30 tin/giờ.',
    ].join("\n\n"),
  })
  @ApiProduces("text/event-stream")
  @ApiOkResponse({ description: "SSE stream" })
  @ApiNotFoundResponse()
  @ApiTooManyRequestsResponse()
  async send(
    @CurrentAccount() account: UserEntity,
    @Param("id", ParseUUIDPipe) id: string,
    @Body() dto: SendMessageDto,
    @Res() res: Response,
  ): Promise<void> {
    // Kiểm tra quyền trước khi mở stream để 404 vẫn là JSON thường.
    const conv = await this.chatService.findOwned(account.id, id);
    res.status(200);
    res.setHeader("Content-Type", "text/event-stream; charset=utf-8");
    res.setHeader("Cache-Control", "no-cache");
    res.setHeader("Connection", "keep-alive");
    res.setHeader("X-Accel-Buffering", "no");
    res.flushHeaders();
    // Client ngắt kết nối: break => generator.return() dừng stream LLM.
    let closed = false;
    res.on("close", () => (closed = true));
    const write = (event: object) =>
      res.write(`data: ${JSON.stringify(event)}\n\n`);
    try {
      for await (const event of this.chatService.send(conv, dto)) {
        if (closed) break;
        write(event);
      }
    } catch (e) {
      this.logger.error(`Chat SSE lỗi: ${(e as Error).message}`);
      if (!closed) write({ error: t("errors.chat.streamFailed") });
    } finally {
      res.end();
    }
  }
}
