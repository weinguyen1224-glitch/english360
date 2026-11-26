// Chạy: bun run seed  (build rồi chạy dist/seed.js bằng node; bun lỗi với import vòng của TypeORM entity)
// Module nào có dữ liệu seed thì tạo src/modules/<module>/seed.ts:
//   export default async function seed(app: INestApplicationContext, dataDir: string) { ... }
// Seeder phải idempotent (upsert theo slug): chạy lại không nhân đôi dữ liệu.
import { NestFactory } from "@nestjs/core";
import * as fs from "fs";
import * as path from "path";
import { AppModule } from "./app.module";

async function main() {
  const app = await NestFactory.createApplicationContext(AppModule, {
    logger: ["error", "warn"],
  });
  const dataDir = path.join(__dirname, "..", "seed");
  const modulesDir = path.join(__dirname, "modules");
  try {
    for (const mod of fs.readdirSync(modulesDir).sort()) {
      const file = path.join(modulesDir, mod, "seed.js");
      if (!fs.existsSync(file)) continue;
      const { default: seed } = await import(file);
      console.log(`seed: ${mod}`);
      await seed(app, dataDir);
    }
    console.log("seed: done");
  } finally {
    await app.close();
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
