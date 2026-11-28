import { seedError } from "@modules/assessment/seeding/seed-error";
import { GrammarEntity } from "@modules/grammar/entities/grammar.entity";
import { type INestApplicationContext, Logger } from "@nestjs/common";
import * as fs from "fs";
import * as path from "path";
import { DataSource, In, IsNull, Not } from "typeorm";
import {
  type GrammarSeed,
  parseGrammarFile,
} from "./seeding/parse-grammar-file";

function loadGrammarFiles(dir: string): GrammarSeed[] {
  if (!fs.existsSync(dir)) return [];
  const seen = new Map<string, string>();
  const errors: string[] = [];
  const out: GrammarSeed[] = [];
  for (const file of fs
    .readdirSync(dir)
    .filter((f) => f.endsWith(".json"))
    .sort()) {
    const source = `seed/grammar/${file}`;
    try {
      const raw: unknown = JSON.parse(
        fs.readFileSync(path.join(dir, file), "utf8"),
      );
      out.push(...parseGrammarFile(raw, source, seen));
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
      `Seed ngữ pháp thất bại, chưa ghi gì vào DB:\n${errors.join("\n")}`,
    );
  }
  return out;
}

/**
 * Chạy bởi src/seed.ts: nạp seed/grammar/*.json vào bảng grammar. Upsert theo slug; cấu trúc
 * không còn trong file bị xoá mềm. Một transaction.
 */
export default async function seed(
  app: INestApplicationContext,
  dataDir: string,
): Promise<void> {
  const logger = new Logger("GrammarSeed");
  const items = loadGrammarFiles(path.join(dataDir, "grammar"));
  if (items.length === 0) {
    logger.warn("seed/grammar không có file .json nào, bỏ qua");
    return;
  }
  const retired = await app.get(DataSource).transaction(async (m) => {
    const now = new Date();
    await m.upsert(
      GrammarEntity,
      items.map((g, i) => ({
        ma: `GRAMMAR:${g.slug}`,
        ...g,
        position: i + 1,
        updatedAt: now,
        deletedAt: null,
      })),
      ["slug"],
    );
    const gone = await m.softDelete(GrammarEntity, {
      slug: Not(In(items.map((g) => g.slug))),
      deletedAt: IsNull(),
    });
    return gone.affected ?? 0;
  });
  logger.log(`Đã nạp ${items.length} cấu trúc ngữ pháp (xoá mềm ${retired})`);
}
