// Chạy: bun run seed  (build rồi chạy dist/seed.js bằng node; bun lỗi với import vòng của TypeORM entity)
// Module nào có dữ liệu seed thì tạo src/modules/<module>/seed.ts:
//   export default async function seed(app: INestApplicationContext, dataDir: string) { ... }
// Seeder phải idempotent (upsert theo slug): chạy lại không nhân đôi dữ liệu.
import { Logger } from "@nestjs/common";
import { NestFactory } from "@nestjs/core";
import * as fs from "fs";
import * as path from "path";
import { AppModule } from "./app.module";

const logger = new Logger("Seed");

async function main() {
  // Lúc khởi tạo chỉ in warn/error (bỏ log nạp module); sau đó bật log để thấy tiến trình seed.
  const app = await NestFactory.createApplicationContext(AppModule, {
    logger: ["error", "warn"],
  });
  app.useLogger(["log", "warn", "error"]);
  const dataDir = path.join(__dirname, "..", "seed");
  const modulesDir = path.join(__dirname, "modules");
  try {
    for (const mod of fs.readdirSync(modulesDir).sort()) {
      const file = path.join(modulesDir, mod, "seed.js");
      if (!fs.existsSync(file)) continue;
      const { default: seed } = await import(file);
      logger.log(`seed: ${mod}`);
      await seed(app, dataDir);
    }
    logger.log("seed: done");
  } finally {
    await app.close();
  }
}

main().catch((err: unknown) => {
  logger.error(
    err instanceof Error ? (err.stack ?? err.message) : JSON.stringify(err),
  );
  process.exit(1);
});
