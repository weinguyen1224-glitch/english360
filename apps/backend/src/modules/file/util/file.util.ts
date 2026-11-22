import * as FileTypePackage from "file-type";
import sharp from "sharp";
import { FileType } from "../common/constant";

export const compressFile = async (buffer: Buffer) => {
  const fileType = await FileTypePackage.fromBuffer(buffer);
  const quality = Math.min(
    100,
    Math.max(Math.floor(((512 * 1024) / buffer.byteLength) * 100), 16),
  );
  if (quality < 100) {
    switch (fileType?.mime) {
      case "image/png":
      case "image/jpeg": {
        buffer = await sharp(buffer)
          .toFormat("jpeg")
          .jpeg({ quality })
          .toBuffer();
        break;
      }
      case "image/webp": {
        buffer = await sharp(buffer)
          .toFormat("webp")
          .webp({ quality, alphaQuality: 80 })
          .toBuffer();
        break;
      }
    }
  }
  return { buffer, fileType };
};

export const detectFileType = (mimetype: string): FileType => {
  if (mimetype.startsWith("image/")) return FileType.IMAGE;
  if (mimetype.startsWith("video/")) return FileType.VIDEO;
  if (mimetype.startsWith("audio/")) return FileType.AUDIO;
  if (
    mimetype === "application/pdf" ||
    mimetype.includes("document") ||
    mimetype.includes("word")
  ) {
    return FileType.DOCUMENT;
  }
  return FileType.OTHER;
};
