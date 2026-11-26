import { type INestApplicationContext, Logger } from "@nestjs/common";
import * as path from "path";
import { DataSource } from "typeorm";
import { loadTestFiles } from "./seeding/load-test-files";
import { retireMissingTests, upsertTest } from "./seeding/upsert-test";

/**
 * Chạy bởi src/seed.ts (`bun run seed`): nạp seed/tests/*.json. Chạy lại nhiều lần không nhân đôi.
 * Thư mục seed/tests là nguồn duy nhất: đề không còn file (xoá file, đổi slug) bị xoá mềm.
 * Toàn bộ chạy trong 1 transaction: lỗi ở đề nào thì không ghi gì.
 */
export default async function seed(
  app: INestApplicationContext,
  dataDir: string,
): Promise<void> {
  const logger = new Logger("AssessmentSeed");
  const tests = loadTestFiles(path.join(dataDir, "tests"));
  if (tests.length === 0) {
    logger.warn(
      "seed/tests không có file .json nào, bỏ qua (không xoá đề nào)",
    );
    return;
  }

  const { questions, retired } = await app
    .get(DataSource)
    .transaction(async (m) => {
      let count = 0;
      for (const test of tests) {
        count += (await upsertTest(m, test)).questions;
      }
      const gone = await retireMissingTests(
        m,
        tests.map((t) => t.slug),
      );
      return { questions: count, retired: gone };
    });

  if (retired.length > 0) {
    logger.warn(
      `Xoá mềm ${retired.length} đề không còn file: ${retired.join(", ")}`,
    );
  }
  logger.log(`Đã nạp ${tests.length} đề, ${questions} câu hỏi`);
}
