import { CurrentAccount } from "@common/decorators/account.decorator";
import { UploadFile } from "@common/decorators/file.decorator";
import { Public } from "@common/decorators/public.decorator";
import { BaseControllerFactory } from "@config/controller/base-controller";
import {
  Body,
  Controller,
  Get,
  Param,
  Post,
  Res,
  UploadedFile,
} from "@nestjs/common";
import { ApiBody, ApiConsumes, ApiParam, ApiTags } from "@nestjs/swagger";
import type { Response as ExpressResponse } from "express";
import { UserEntity } from "src/modules/user/entities/user.entity";
import { CreateFileDto } from "../dto/create-file.dto";
import { UpdateFileDto } from "../dto/update-file.dto";
import { FileEntity } from "../entities/file.entity";
import { FileUploadTransform } from "../pipe/file-upload-transform.pipe";
import { FileService } from "../services/file.service";

// eslint-disable-next-line @typescript-eslint/no-unused-vars
const BaseController = BaseControllerFactory<
  FileEntity,
  CreateFileDto,
  UpdateFileDto
>(FileEntity, CreateFileDto, UpdateFileDto);

@ApiTags("file")
@Controller("file")
export class FileController {
  constructor(private readonly fileService: FileService) {}
  @Post("upload")
  @ApiConsumes("multipart/form-data")
  @UploadFile()
  @ApiBody({ type: CreateFileDto })
  async uploadFile(
    @Body(FileUploadTransform) dto: CreateFileDto,
    @UploadedFile() file: Express.Multer.File,
    @CurrentAccount() user: UserEntity,
  ) {
    return this.fileService.createFile(user, dto, file);
  }
  @Public()
  @Get("file-info/:id")
  @ApiParam({ name: "id", type: "string", description: "File ID" })
  async getFileInfo(
    @Param("id") id: number | string,
    @Res() res: ExpressResponse,
  ): Promise<void> {
    return this.fileService.getFileInfo(id, res);
  }
}
