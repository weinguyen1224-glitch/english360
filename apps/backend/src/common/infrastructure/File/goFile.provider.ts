import { t } from "@common/i18n/t";
import { BadRequestException, Injectable } from "@nestjs/common";
import FormData from "form-data";
import { FileEntity } from "src/modules/file/entities/file.entity";

@Injectable()
export class GoFileProvider {
  private readonly baseUrl = "https://api.gofile.io";

  async upload(buffer: Buffer, filename: string): Promise<Partial<FileEntity>> {
    const form = new FormData();

    form.append("file", buffer, filename);
    const uploadUrl = `https://upload.gofile.io/uploadFile`;
    const response = await fetch(uploadUrl, {
      method: "POST",
      body: form as unknown as BodyInit,
    });
    const result = await response.json();

    if (result.status !== "ok") {
      throw new BadRequestException(t("errors.file.goFileUpload"));
    }

    const file = result.data;

    return {
      originalName: filename,
      filename: file.fileName,
      path: file.directLink,
      url: file.downloadPage,
      mimetype: file.mimeType,
      size: file.fileSize,
      extension: file.type,
      type: null,
      uploadedById: null,
      module: null,
      metadata: {
        directLink: file.directLink,
        downloadPage: file.downloadPage,
        deleteToken: file.deleteToken,
      },
    };
  }
  async delete(fileId: string, deleteToken: string): Promise<void> {
    const deleteUrl = `${this.baseUrl}/deleteContent?contentId=${fileId}&token=${deleteToken}`;

    const response = await fetch(deleteUrl, { method: "DELETE" });
    const json = await response.json();

    if (json.status !== "ok") {
      throw new BadRequestException(
        t("errors.file.goFileDelete", { fileId: String(fileId) }),
      );
    }
  }
}
