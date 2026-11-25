import { PartialType } from '@nestjs/swagger';
import { ChatEntity } from '@modules/chat/entities/chat.entity';

export class ChatConditionDto extends PartialType(ChatEntity) {}
