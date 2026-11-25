import { Injectable } from '@nestjs/common';
import { BaseService } from '@config/service/base-service';
import { ChatEntity } from '@modules/chat/entities/chat.entity';
import { ChatRepository } from '@modules/chat/repositories/chat.repository';
import { CreateChatDto } from '@modules/chat/dto/create-chat.dto';
import { UpdateChatDto } from '@modules/chat/dto/update-chat.dto';

@Injectable()
export class ChatService extends BaseService<
  ChatEntity,
  CreateChatDto,
  UpdateChatDto
> {
  constructor(
    private readonly chatRepository: ChatRepository
  ) {
    super(chatRepository);
  }
}
