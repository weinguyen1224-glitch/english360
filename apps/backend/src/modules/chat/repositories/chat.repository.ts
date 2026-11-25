import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, DataSource } from 'typeorm';
import { BaseRepository } from '@common/repositories/base-repository';
import { ChatEntity } from '@modules/chat/entities/chat.entity';

@Injectable()
export class ChatRepository extends BaseRepository<ChatEntity> {
  constructor(
    @InjectRepository(ChatEntity)
    protected chatRepository: Repository<ChatEntity>,
    protected dataSource: DataSource,
  ) {
    super(chatRepository, dataSource);
  }
}
