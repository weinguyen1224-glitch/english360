import type { GrammarDetailDto } from "@modules/grammar/dto/grammar.dto";
import { GrammarEntity } from "@modules/grammar/entities/grammar.entity";
import { type INestApplicationContext, Logger } from "@nestjs/common";
import * as fs from "fs";
import * as path from "path";
import { DataSource } from "typeorm";

const TEXT_FIELDS = ["slug", "title", "group", "formula", "usage"] as const;
const LIST_FIELDS = [
  "examples",
  "commonMistakes",
  "suggestedQuestions",
] as const;

function assertItems(
  raw: unknown,
  source: string,
): asserts raw is GrammarDetailDto[] {
  if (!Array.isArray(raw)) throw new Error(`${source}: phải là mảng`);
  for (const g of raw as Record<string, unknown>[]) {
    const bad = [
      ...TEXT_FIELDS.filter((f) => typeof g[f] !== "string" || !g[f]),
      ...LIST_FIELDS.filter((f) => !Array.isArray(g[f])),
    ];
    if (bad.length > 0) {
      throw new Error(
        `${source}: ${JSON.stringify(g.slug)} thiếu/sai ${bad.join(", ")}`,
      );
    }
  }
}

/**
 * Chạy bởi src/seed.ts: nạp seed/grammar/*.json, upsert theo slug. Một transaction.
 * ponytail: cấu trúc bị xoá khỏi file vẫn còn trong DB; thêm soft-delete khi cần.
 */
export default async function seed(
  app: INestApplicationContext,
  dataDir: string,
): Promise<void> {
  const logger = new Logger("GrammarSeed");
  const dir = path.join(dataDir, "grammar");
  const files = fs.existsSync(dir)
    ? fs
        .readdirSync(dir)
        .filter((f) => f.endsWith(".json"))
        .sort()
    : [];
  const items = files.flatMap((f) => {
    const raw: unknown = JSON.parse(fs.readFileSync(path.join(dir, f), "utf8"));
    assertItems(raw, `seed/grammar/${f}`);
    return raw;
  });
  if (items.length === 0) {
    logger.warn("Không có seed/grammar/*.json, bỏ qua");
    return;
  }
  await app.get(DataSource).transaction((m) =>
    m.upsert(
      GrammarEntity,
      items.map((g) => ({
        ma: `seed:${g.slug}`,
        slug: g.slug,
        title: g.title,
        group: g.group,
        formula: g.formula,
        usage: g.usage,
        examples: g.examples,
        commonMistakes: g.commonMistakes,
        suggestedQuestions: g.suggestedQuestions,
        updatedAt: new Date(),
        deletedAt: null,
      })),
      ["slug"],
    ),
  );
  logger.log(`Đã nạp ${items.length} cấu trúc ngữ pháp`);
}
