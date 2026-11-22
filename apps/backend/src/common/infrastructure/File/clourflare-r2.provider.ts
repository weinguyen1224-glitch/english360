import { t } from "@common/i18n/t";
import { Injectable, BadRequestException } from "@nestjs/common";
import {
  S3Client,
  PutObjectCommand,
  DeleteObjectCommand,
  GetObjectCommand,
} from "@aws-sdk/client-s3";
import { ConfigService } from "@nestjs/config";
import { Readable } from "stream";
import { NodeHttpHandler } from "@smithy/node-http-handler";
import type { Response } from "express";

@Injectable()
export class CloudflareR2Provider {
  private readonly s3: S3Client;
  private readonly bucket: string;
  private readonly publicBaseUrl: string;

  constructor(private configService: ConfigService) {
    this.bucket = this.configService.get("CLOUDFLARE_S3_BUCKET");
    this.publicBaseUrl = this.configService.get("CLOUDFLARE_S3_PUBLIC_URL");

    this.s3 = new S3Client({
      region: "auto",
      endpoint: this.configService.get("CLOUDFLARE_S3_API_ENDPOINT"),
      requestHandler: new NodeHttpHandler(),
      credentials: {
        accessKeyId: this.configService.get("CLOUDFLARE_S3_ACCESS_KEY"),
        secretAccessKey: this.configService.get("CLOUDFLARE_S3_SECRET_KEY"),
      },

      forcePathStyle: true,
    });
  }

  async upload(buffer: Buffer, filename: string) {
    const key = `${Date.now()}-${filename}`;

    try {
      await this.s3.send(
        new PutObjectCommand({
          Bucket: this.bucket,
          Key: key,
          Body: buffer,
          ContentType: this.getMime(filename),
          ContentDisposition: "inline",
        }),
      );
    } catch (err) {
      throw new BadRequestException(t("errors.file.uploadFailed", { error: err.message }));
    }

    return {
      filename: key,
      path: key,
      size: buffer.length,
      metaData: {
        width: null,
        height: null,
        thumbnail: null,
        displayUrl: `${this.publicBaseUrl}/${key}`,
        deleteUrl: null,
      },
    };
  }

  async delete(key: string) {
    try {
      await this.s3.send(
        new DeleteObjectCommand({
          Bucket: this.bucket,
          Key: key,
        }),
      );
    } catch (err) {
      throw new BadRequestException(t("errors.file.deleteFailed", { error: err.message }));
    }
  }

  async getFileStream(key: string, res: Response): Promise<void> {
    const stream = await this.s3.send(
      new GetObjectCommand({
        Bucket: this.bucket,
        Key: key,
      }),
    );

    res.set({
      "Content-Type": stream.ContentType || "application/octet-stream",
      "Access-Control-Allow-Origin": "*",
    });

    const nodeStream = Readable.from(stream.Body as Readable);
    nodeStream.pipe(res);
  }

  private getMime(name: string): string {
    const ext = name.split(".").pop()?.toLowerCase();
    const map = {
      pdf: "application/pdf",
      jpg: "image/jpeg",
      jpeg: "image/jpeg",
      png: "image/png",
      webp: "image/webp",
    };
    return map[ext] || "application/octet-stream";
  }
}
