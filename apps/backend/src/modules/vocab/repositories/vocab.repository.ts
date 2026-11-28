import { BaseRepository } from "@common/repositories/base-repository";
import type { CleanCard } from "@modules/vocab/common/generation";
import type { Sm2State } from "@modules/vocab/common/sm2";
import { CardReviewEntity } from "@modules/vocab/entities/card-review.entity";
import { CardEntity } from "@modules/vocab/entities/card.entity";
import { DeckEntity } from "@modules/vocab/entities/deck.entity";
import { Injectable } from "@nestjs/common";
import { InjectRepository } from "@nestjs/typeorm";
import { randomUUID } from "crypto";
import { DataSource, Repository } from "typeorm";

export interface DeckRow {
  id: string;
  slug: string;
  title: string;
  topic: string;
  description: string | null;
  cardCount: number;
  dueCount: number;
  newCount: number;
}

export type CardRow = Pick<
  CardEntity,
  "id" | "word" | "ipa" | "pos" | "meaningVi" | "example" | "cefr"
>;

const CARD_COLS = `c.id, c.word, c.ipa, c.pos, c."meaningVi", c.example, c.cefr`;
/** Bộ người dùng thấy được: bộ dùng chung + bộ của chính họ. $1 = userId. */
const VISIBLE_DECK = `d."deletedAt" IS NULL AND (d."ownerId" IS NULL OR d."ownerId" = $1)`;

/** Truy vấn thô cho các phép đếm/lọc theo trạng thái SRS của từng người dùng. */
@Injectable()
export class VocabRepository extends BaseRepository<DeckEntity> {
  constructor(
    @InjectRepository(DeckEntity)
    protected readonly deckRepository: Repository<DeckEntity>,
    protected readonly dataSource: DataSource,
  ) {
    super(deckRepository, dataSource);
  }

  /** Bộ dùng chung trước (theo tiêu đề), rồi bộ của người dùng (mới nhất trước). `deckId` = chỉ một bộ. */
  async findDecks(
    userId: string,
    deckId: string | null = null,
  ): Promise<DeckRow[]> {
    const rows: DeckRow[] = await this.dataSource.query(
      `SELECT d.id, d.slug, d.title, d.topic, d.description,
              COUNT(c.id)::int AS "cardCount",
              COUNT(c.id) FILTER (WHERE r."nextReviewAt" <= now())::int AS "dueCount",
              COUNT(c.id) FILTER (WHERE r.id IS NULL)::int AS "newCount"
         FROM vocab_deck d
         LEFT JOIN vocab_card c ON c."deckId" = d.id AND c."deletedAt" IS NULL
         LEFT JOIN vocab_card_review r ON r."cardId" = c.id AND r."userId" = $1
        WHERE ${VISIBLE_DECK} AND ($2::uuid IS NULL OR d.id = $2)
        GROUP BY d.id
        ORDER BY d."ownerId" NULLS FIRST, CASE WHEN d."ownerId" IS NULL THEN d.title END, d."createdAt" DESC`,
      [userId, deckId],
    );
    return rows;
  }

  findDeckCards(deckId: string): Promise<CardRow[]> {
    return this.dataSource.query(
      `SELECT ${CARD_COLS} FROM vocab_card c
        WHERE c."deckId" = $1 AND c."deletedAt" IS NULL
        ORDER BY c.stt, c.word`,
      [deckId],
    );
  }

  /** Thẻ đến hạn (hạn sớm nhất trước) rồi thẻ mới, trong các bộ người dùng thấy được. */
  async findDue(
    userId: string,
    deckId: string | null,
    limit: number,
  ): Promise<{ total: number; cards: CardRow[] }> {
    const from = `FROM vocab_card c
         JOIN vocab_deck d ON d.id = c."deckId"
         LEFT JOIN vocab_card_review r ON r."cardId" = c.id AND r."userId" = $1
        WHERE ${VISIBLE_DECK} AND c."deletedAt" IS NULL
          AND ($2::uuid IS NULL OR d.id = $2)
          AND (r.id IS NULL OR r."nextReviewAt" <= now())`;
    const [cards, [{ total }]]: [CardRow[], { total: number }[]] =
      await Promise.all([
        this.dataSource.query(
          `SELECT ${CARD_COLS} ${from}
          ORDER BY r."nextReviewAt" ASC NULLS LAST, d.title, c.stt, c.word
          LIMIT $3`,
          [userId, deckId, limit],
        ),
        this.dataSource.query(`SELECT COUNT(*)::int AS total ${from}`, [
          userId,
          deckId,
        ]),
      ]);
    return { total: Number(total), cards };
  }

  /** Thẻ ngẫu nhiên trong bộ người dùng thấy được; `onlyNew` = chỉ thẻ chưa ôn lần nào. */
  async pickRandom(
    userId: string,
    count: number,
    onlyNew: boolean,
  ): Promise<CardRow[]> {
    if (count <= 0) return [];
    return this.dataSource.query(
      `SELECT ${CARD_COLS}
         FROM vocab_card c
         JOIN vocab_deck d ON d.id = c."deckId"
        WHERE ${VISIBLE_DECK} AND c."deletedAt" IS NULL
          AND (NOT $3::boolean OR NOT EXISTS (SELECT 1 FROM vocab_card_review r WHERE r."cardId" = c.id AND r."userId" = $1))
        ORDER BY random()
        LIMIT $2`,
      [userId, count, onlyNew],
    );
  }

  /** Mọi từ (chữ thường) trong các bộ người dùng thấy được, để AI không sinh trùng. */
  async knownWords(userId: string): Promise<string[]> {
    const rows: { w: string }[] = await this.dataSource.query(
      `SELECT DISTINCT lower(c.word) AS w
         FROM vocab_card c JOIN vocab_deck d ON d.id = c."deckId"
        WHERE ${VISIBLE_DECK} AND c."deletedAt" IS NULL`,
      [userId],
    );
    return rows.map((r) => r.w);
  }

  /** Thẻ trong bộ người dùng thấy được; không thấy => null. */
  async findVisibleCardId(
    userId: string,
    cardId: string,
  ): Promise<string | null> {
    const rows: { id: string }[] = await this.dataSource.query(
      `SELECT c.id FROM vocab_card c JOIN vocab_deck d ON d.id = c."deckId"
        WHERE c.id = $2 AND c."deletedAt" IS NULL AND ${VISIBLE_DECK}`,
      [userId, cardId],
    );
    return rows[0]?.id ?? null;
  }

  findReview(userId: string, cardId: string): Promise<CardReviewEntity | null> {
    return this.dataSource
      .getRepository(CardReviewEntity)
      .findOneBy({ userId, cardId });
  }

  async saveReview(
    userId: string,
    cardId: string,
    state: Sm2State & { nextReviewAt: Date },
  ): Promise<void> {
    await this.dataSource.getRepository(CardReviewEntity).upsert(
      {
        ma: `${userId}:${cardId}`,
        userId,
        cardId,
        repetitions: state.repetitions,
        interval: state.interval,
        easiness: state.easiness,
        nextReviewAt: state.nextReviewAt,
        updatedAt: new Date(),
      },
      ["userId", "cardId"],
    );
  }

  /** Tạo bộ của người dùng kèm thẻ, một transaction. Trả id bộ. slug = ma để luôn duy nhất. */
  async createUserDeck(
    userId: string,
    title: string,
    topic: string,
    cards: readonly CleanCard[],
  ): Promise<string> {
    return this.dataSource.transaction(async (m) => {
      const ma = `user:${randomUUID()}`;
      const deck = await m.save(
        m.create(DeckEntity, {
          ma,
          slug: ma,
          title,
          topic,
          description: null,
          ownerId: userId,
        }),
      );
      await m.insert(
        CardEntity,
        cards.map((c, i) => ({
          ...c,
          ma: `${ma}:${c.word.toLowerCase()}`,
          stt: i,
          deckId: deck.id,
        })),
      );
      return deck.id;
    });
  }
}
