import { PartialType } from '@nestjs/swagger';
import { CreateChatDto } from '@modules/chat/dto/create-chat.dto';

export class UpdateChatDto extends PartialType(CreateChatDto) {}
