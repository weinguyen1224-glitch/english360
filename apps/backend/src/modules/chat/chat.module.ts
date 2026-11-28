import { AiModule } from "@modules/ai/ai.module";
import { ChatController } from "@modules/chat/controllers/chat.controller";
import { ChatMessageEntity } from "@modules/chat/entities/chat-message.entity";
import { ConversationEntity } from "@modules/chat/entities/conversation.entity";
import { ChatService } from "@modules/chat/services/chat.service";
import { Module } from "@nestjs/common";
import { TypeOrmModule } from "@nestjs/typeorm";

@Module({
  imports: [
    TypeOrmModule.forFeature([ConversationEntity, ChatMessageEntity]),
    AiModule,
  ],
  controllers: [ChatController],
  providers: [ChatService],
})
export class ChatModule {}
