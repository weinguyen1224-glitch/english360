import { BaseRepository } from "@common/repositories/base-repository";
import { Injectable } from "@nestjs/common";
import { InjectRepository } from "@nestjs/typeorm";
import { Repository } from "typeorm";
import { FileEntity } from "../entities/file.entity";

@Injectable()
export class FileRepository extends BaseRepository<FileEntity> {
  constructor(
    @InjectRepository(FileEntity)
    private fileRepository: Repository<FileEntity>,
  ) {
    super(fileRepository);
  }
}
