import { t } from "@common/i18n/t";
import {
  BadRequestException,
  Injectable,
  InternalServerErrorException,
} from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { FileEntity } from "src/modules/file/entities/file.entity";
import { ImgBBUploadResponse } from "./common/constant";

@Injectable()
export class ImgBbProvider {
  private readonly apiKey: string;
  private readonly uploadUrl = "https://api.imgbb.com/1/upload";

  constructor(private readonly configService: ConfigService) {
    this.apiKey = this.configService.get<string>("IMGBB_API_KEY");
    if (!this.apiKey) {
      throw new InternalServerErrorException(t("errors.file.imgbbKey"));
    }
  }

  async upload(buffer: Buffer, filename: string): Promise<Partial<FileEntity>> {
    const formData = new FormData();
    formData.append("image", buffer.toString("base64"));
    formData.append("name", filename);
    formData.append("key", this.apiKey);
    const response = await fetch(`${this.uploadUrl}`, {
      method: "POST",
      body: formData,
    });

    const result: ImgBBUploadResponse = await response.json();

    if (!result.success) {
      throw new BadRequestException(t("errors.file.imgbbUpload"));
    }

    return {
      originalName: filename,
      filename: result.data.image.filename,
      path: result.data.url,
      url: result.data.url,
      mimetype: result.data.image.mime,
      size: result.data.size,
      type: null,
      extension: result.data.image.extension,
      uploadedById: null,
      module: null,
      metadata: {
        width: result.data.width,
        height: result.data.height,
        thumbnail: result.data.thumb?.url,
        displayUrl: result.data.display_url,
        deleteUrl: result.data.delete_url,
      },
    };
  }
  async delete(fileId: string, deleteUrl: string): Promise<void> {
    const response = await fetch(deleteUrl, { method: "GET" });
    if (!response.ok) {
      throw new BadRequestException(
        t("errors.file.imgbbDelete", { fileId: String(fileId) }),
      );
    }
  }
}
