import { t } from "@common/i18n/t";
import { BadRequestException, Injectable } from "@nestjs/common";
import { DataSource } from "typeorm";
import { isSafeSql } from "../util/sql-guard.util";

@Injectable()
export class AiRepository {
  constructor(private readonly dataSource: DataSource) {}

  /** Chạy SQL do AI sinh trong transaction READ ONLY, timeout 5s, giới hạn 1000 dòng. */
  async runReadOnly(sql: string): Promise<Record<string, unknown>[]> {
    // Không thể tham số hoá một câu SELECT làm subquery; chặn tại đây thay vì tin caller.
    if (!isSafeSql(sql)) throw new BadRequestException(t("errors.ai.unsafeSql"));
    const qr = this.dataSource.createQueryRunner();
    await qr.connect();
    try {
      await qr.startTransaction();
      await qr.query("SET TRANSACTION READ ONLY");
      await qr.query("SET LOCAL statement_timeout = 5000");
      // nosemgrep: no-raw-sql-interpolation -- sql đã qua isSafeSql() ngay phía trên
      return await qr.query(`SELECT * FROM (${sql}) AS q LIMIT 1000`);
    } finally {
      await qr.rollbackTransaction().catch(() => undefined);
      await qr.release();
    }
  }
}
