import { CEFR_LEVELS, type Cefr } from "@modules/vocab/common/constant";
import { CardEntity } from "@modules/vocab/entities/card.entity";
import { DeckEntity } from "@modules/vocab/entities/deck.entity";
import { type INestApplicationContext, Logger } from "@nestjs/common";
import * as fs from "fs";
import * as path from "path";
import { DataSource } from "typeorm";

interface DeckSeed {
  slug: string;
  title: string;
  topic: string;
  description?: string;
  cards: {
    word: string;
    ipa: string;
    pos: string;
    meaningVi: string;
    example: string;
    cefr: Cefr;
  }[];
}

function assertDecks(raw: unknown): asserts raw is DeckSeed[] {
  if (!Array.isArray(raw)) throw new Error("vocab-decks.json phải là mảng");
  for (const d of raw as DeckSeed[]) {
    if (!d.slug || !d.title || !d.topic || !Array.isArray(d.cards)) {
      throw new Error(
        `Bộ thẻ thiếu slug/title/topic/cards: ${JSON.stringify(d).slice(0, 80)}`,
      );
    }
    for (const c of d.cards) {
      if (!c.word || !c.meaningVi || !CEFR_LEVELS.includes(c.cefr)) {
        throw new Error(
          `${d.slug}: thẻ "${c.word}" thiếu word/meaningVi hoặc cefr sai`,
        );
      }
    }
  }
}

/**
 * Chạy bởi src/seed.ts: nạp seed/vocab/vocab-decks.json vào bộ dùng chung (ownerId null).
 * Upsert theo ma: bộ "seed:<slug>", thẻ "seed:<slug>:<word thường>". Một transaction.
 * ponytail: thẻ/bộ đã xoá khỏi file vẫn còn trong DB; thêm soft-delete khi file bắt đầu bị cắt bớt.
 */
export default async function seed(
  app: INestApplicationContext,
  dataDir: string,
): Promise<void> {
  const logger = new Logger("VocabSeed");
  const file = path.join(dataDir, "vocab", "vocab-decks.json");
  if (!fs.existsSync(file)) {
    logger.warn("Không có seed/vocab/vocab-decks.json, bỏ qua");
    return;
  }
  const decks: unknown = JSON.parse(fs.readFileSync(file, "utf8"));
  assertDecks(decks);

  const cardCount = await app.get(DataSource).transaction(async (m) => {
    let n = 0;
    for (const d of decks) {
      const ma = `seed:${d.slug}`;
      await m.upsert(
        DeckEntity,
        {
          ma,
          slug: d.slug,
          title: d.title,
          topic: d.topic,
          description: d.description ?? null,
          ownerId: null,
          updatedAt: new Date(),
          deletedAt: null,
        },
        ["ma"],
      );
      const deck = await m.findOneByOrFail(DeckEntity, { ma });
      const byWord = new Map(
        d.cards.map((c) => [c.word.trim().toLowerCase(), c]),
      );
      await m.upsert(
        CardEntity,
        [...byWord].map(([key, c], i) => ({
          ma: `${ma}:${key}`,
          stt: i,
          deckId: deck.id,
          word: c.word.trim(),
          ipa: c.ipa,
          pos: c.pos,
          meaningVi: c.meaningVi,
          example: c.example,
          cefr: c.cefr,
          updatedAt: new Date(),
          deletedAt: null,
        })),
        ["ma"],
      );
      n += byWord.size;
    }
    return n;
  });
  logger.log(`Đã nạp ${decks.length} bộ thẻ, ${cardCount} thẻ`);
}
