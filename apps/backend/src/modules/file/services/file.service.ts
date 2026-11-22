import { t } from "@common/i18n/t";
import { CloudflareR2Provider } from "@common/infrastructure/File/clourflare-r2.provider";
import { DeleteResult } from "@common/interfaces/repository.interface";
import { BaseService } from "@config/service/base-service";
import { BadRequestException, Injectable } from "@nestjs/common";
import type { Response as ExpressResponse } from "express";
import * as path from "path";
import { UserEntity } from "src/modules/user/entities/user.entity";
import { CreateFileDto } from "../dto/create-file.dto";
import { UpdateFileDto } from "../dto/update-file.dto";
import { FileEntity } from "../entities/file.entity";
import { FileRepository } from "../repositories/file.repository";
import { detectFileType } from "../util/file.util";

@Injectable()
export class FileService extends BaseService<
  FileEntity,
  CreateFileDto,
  UpdateFileDto
> {
  constructor(
    private readonly fileRepository: FileRepository,
    private readonly cloudflareR2Provider: CloudflareR2Provider,
  ) {
    super(fileRepository);
  }

  async createFile(
    user: UserEntity,
    data: CreateFileDto,
    file: Express.Multer.File,
  ): Promise<FileEntity> {
    if (!file) {
      throw new BadRequestException(t("errors.file.required"));
    }
    const providerUploadResponse = await this.cloudflareR2Provider.upload(
      file.buffer,
      file.originalname,
    );
    const extension = path.extname(file.originalname).substring(1);
    const fileType = detectFileType(file.mimetype);
    const fileRecord = await this.fileRepository.create({
      originalName: file.originalname,
      filename: providerUploadResponse.filename,
      path: providerUploadResponse.path,
      mimetype: file.mimetype,
      size: file.size,
      type: fileType,
      extension: extension,
      uploadedById: user.id,
      module: data.module,
      metadata: {
        width: providerUploadResponse.metaData.width,
        height: providerUploadResponse.metaData.height,
        thumbnail: providerUploadResponse.metaData.thumbnail,
        displayUrl: providerUploadResponse.metaData.displayUrl,
        deleteUrl: providerUploadResponse.metaData.deleteUrl,
      },
    });
    const url = `/file/file-info/${fileRecord.id}`;
    return await this.fileRepository.updateById(fileRecord.id, { url });
  }
  async delete(id: number | string): Promise<DeleteResult> {
    await this.cloudflareR2Provider.delete(id.toString());
    return this.fileRepository.deleteById(id);
  }
  async getFileInfo(id: number | string, res: ExpressResponse): Promise<void> {
    const file = await this.fileRepository.getById(id);
    return this.cloudflareR2Provider.getFileStream(file.path, res);
  }
}
