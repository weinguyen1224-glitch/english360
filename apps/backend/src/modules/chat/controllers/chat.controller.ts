import { Controller } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { BaseControllerFactory } from '@config/controller/base-controller';
import { ChatEntity } from '@modules/chat/entities/chat.entity';
import { ChatService } from '@modules/chat/services/chat.service';
import { CreateChatDto } from '@modules/chat/dto/create-chat.dto';
import { UpdateChatDto } from '@modules/chat/dto/update-chat.dto';

const BaseController = BaseControllerFactory<
  ChatEntity,
  CreateChatDto,
  UpdateChatDto
>(ChatEntity, CreateChatDto, UpdateChatDto);

@ApiTags('chat')
@Controller('chat')
export class ChatController extends BaseController {
  constructor(
    private readonly chatService: ChatService
  ) {
    super(chatService);
  }
}
