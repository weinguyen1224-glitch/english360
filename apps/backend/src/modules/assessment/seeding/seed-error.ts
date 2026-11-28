import { InternalServerErrorException } from "@nestjs/common";

/**
 * Lỗi dữ liệu seed (file JSON sai, thiếu thư mục...). Chạy ngoài request nên không dịch i18n:
 * thông báo dành cho người chạy `bun run seed`, liệt kê đúng file/chỗ sai.
 */
export const seedError = (message: string): InternalServerErrorException =>
  new InternalServerErrorException(message);
