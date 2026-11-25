import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ChatEntity } from '@modules/chat/entities/chat.entity';
import { ChatRepository } from '@modules/chat/repositories/chat.repository';
import { ChatService } from '@modules/chat/services/chat.service';
import { ChatController } from '@modules/chat/controllers/chat.controller';

@Module({
  imports: [TypeOrmModule.forFeature([ChatEntity])],
  controllers: [ChatController],
  providers: [ChatService, ChatRepository],
  exports: [ChatService, ChatRepository],
})
export class ChatModule {}
