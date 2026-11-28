import * as fs from "fs";
import * as path from "path";
import { parseTestFile, type TestSeed } from "./parse-test-file";
import { seedError } from "./seed-error";

/** Ngân hàng câu luyện quiz (vd quiz-bank.json của Thắng), không phải đề thi: để module practice (H4) nạp. */
export const isQuizBankFile = (file: string): boolean =>
  /^quiz-bank.*\.json$/.test(file);

/**
 * Đọc và kiểm tra mọi file *.json trong thư mục đề (trừ quiz-bank*.json). Có lỗi ở bất kỳ file nào thì ném một lỗi
 * liệt kê tất cả, để seed không ghi nửa chừng.
 */
export function loadTestFiles(dir: string): TestSeed[] {
  if (!fs.existsSync(dir)) {
    throw seedError(
      `Không thấy thư mục đề ${dir}. Chạy seed từ apps/backend (bun run seed), image Docker không chứa thư mục seed/.`,
    );
  }
  const files = fs
    .readdirSync(dir)
    .filter((f) => f.endsWith(".json") && !isQuizBankFile(f))
    .sort();

  const errors: string[] = [];
  const tests: TestSeed[] = [];
  const fileBySlug = new Map<string, string>();

  for (const file of files) {
    const source = `seed/tests/${file}`;
    try {
      const raw: unknown = JSON.parse(
        fs.readFileSync(path.join(dir, file), "utf8"),
      );
      const test = parseTestFile(raw, source);
      const other = fileBySlug.get(test.slug);
      if (other) {
        errors.push(`slug "${test.slug}" bị trùng ở ${other} và ${source}`);
        continue;
      }
      fileBySlug.set(test.slug, source);
      tests.push(test);
    } catch (e) {
      errors.push(
        e instanceof SyntaxError
          ? `${source}: JSON hỏng (${e.message})`
          : (e as Error).message,
      );
    }
  }

  if (errors.length > 0) {
    throw seedError(
      `Seed đề thi thất bại, chưa ghi gì vào DB:\n${errors.join("\n")}`,
    );
  }
  return tests;
}
