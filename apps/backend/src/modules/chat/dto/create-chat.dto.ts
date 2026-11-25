import { OmitType } from '@nestjs/swagger';
import { ChatEntity } from '@modules/chat/entities/chat.entity';

export class CreateChatDto extends OmitType(
  ChatEntity,
  ['id', 'createdAt', 'updatedAt', 'deletedAt','stt','ma'] as const
) {}
