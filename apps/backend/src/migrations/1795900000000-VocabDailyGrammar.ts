import { MigrationInterface, QueryRunner } from "typeorm";

/** O1a flashcard, O3a bài học hằng ngày, O4a ngữ pháp. Bảng scaffold vocab/daily/grammar cũ rỗng, xoá đi. */
export class VocabDailyGrammar1795900000000 implements MigrationInterface {
  name = "VocabDailyGrammar1795900000000";

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE IF EXISTS "vocab"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "daily"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "grammar"`);

    await queryRunner.query(
      `CREATE TABLE "vocab_deck" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "ma" character varying(255) NOT NULL, "stt" integer, "createdAt" TIMESTAMP NOT NULL DEFAULT now(), "updatedAt" TIMESTAMP NOT NULL DEFAULT now(), "deletedAt" TIMESTAMP, "slug" character varying(120) NOT NULL, "title" character varying(120) NOT NULL, "topic" character varying(60) NOT NULL, "description" text, "ownerId" uuid, CONSTRAINT "UQ_e8df8f782b84c2ae0107c8cafce" UNIQUE ("ma"), CONSTRAINT "UQ_aa4ff3856d8c3ecc966ee3817ac" UNIQUE ("slug"), CONSTRAINT "PK_9876332c102b933f6df91a0bd11" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_620f32548e547dc3499f566a2d" ON "vocab_deck" ("ownerId") `,
    );
    await queryRunner.query(
      `CREATE TABLE "vocab_card" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "ma" character varying(255) NOT NULL, "stt" integer, "createdAt" TIMESTAMP NOT NULL DEFAULT now(), "updatedAt" TIMESTAMP NOT NULL DEFAULT now(), "deletedAt" TIMESTAMP, "deckId" uuid NOT NULL, "word" character varying(60) NOT NULL, "ipa" character varying(80) NOT NULL, "pos" character varying(20) NOT NULL, "meaningVi" character varying(200) NOT NULL, "example" text NOT NULL, "cefr" character varying(2) NOT NULL, CONSTRAINT "UQ_a0978335251f80b4f021f55097f" UNIQUE ("ma"), CONSTRAINT "PK_ba25fe40ddb14c71526a608a12b" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_459c2da7030e7b212888a1722f" ON "vocab_card" ("deckId") `,
    );
    await queryRunner.query(
      `CREATE TABLE "vocab_card_review" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "ma" character varying(255) NOT NULL, "stt" integer, "createdAt" TIMESTAMP NOT NULL DEFAULT now(), "updatedAt" TIMESTAMP NOT NULL DEFAULT now(), "deletedAt" TIMESTAMP, "userId" uuid NOT NULL, "cardId" uuid NOT NULL, "repetitions" integer NOT NULL DEFAULT 0, "interval" integer NOT NULL DEFAULT 0, "easiness" real NOT NULL DEFAULT 2.5, "nextReviewAt" TIMESTAMP WITH TIME ZONE NOT NULL, CONSTRAINT "UQ_03c93e3d3faf63c5a93a079125f" UNIQUE ("ma"), CONSTRAINT "UQ_1fc6d4c4ce94cdc34f8d72a1355" UNIQUE ("userId", "cardId"), CONSTRAINT "PK_4934f49a5fef3964725a8a2c0de" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_cf2fd6f00623b8cbb2562b7e98" ON "vocab_card_review" ("userId", "nextReviewAt") `,
    );
    await queryRunner.query(
      `CREATE TABLE "daily_lesson" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "ma" character varying(255) NOT NULL, "stt" integer, "createdAt" TIMESTAMP NOT NULL DEFAULT now(), "updatedAt" TIMESTAMP NOT NULL DEFAULT now(), "deletedAt" TIMESTAMP, "userId" uuid NOT NULL, "date" date NOT NULL, "words" jsonb NOT NULL, "questions" jsonb NOT NULL, "done" boolean NOT NULL DEFAULT false, "streak" integer NOT NULL DEFAULT 0, CONSTRAINT "UQ_a250474577f13f990f3a5d1e2d7" UNIQUE ("ma"), CONSTRAINT "UQ_a163d153b03c6ca6de649ae7e64" UNIQUE ("userId", "date"), CONSTRAINT "PK_0b6c96b896bb8b0fe561ab8f432" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE TABLE "grammar" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "ma" character varying(255) NOT NULL, "stt" integer, "createdAt" TIMESTAMP NOT NULL DEFAULT now(), "updatedAt" TIMESTAMP NOT NULL DEFAULT now(), "deletedAt" TIMESTAMP, "slug" character varying(80) NOT NULL, "title" character varying(200) NOT NULL, "group" character varying(100) NOT NULL, "formula" text NOT NULL, "usage" text NOT NULL, "examples" jsonb NOT NULL DEFAULT '[]', "commonMistakes" jsonb NOT NULL DEFAULT '[]', "suggestedQuestions" jsonb NOT NULL DEFAULT '[]', CONSTRAINT "UQ_d293999e9a38a3ba14c0d41f3d7" UNIQUE ("ma"), CONSTRAINT "UQ_9937e7f77a0f22b2302ba86b37c" UNIQUE ("slug"), CONSTRAINT "PK_b50f592dae837add9d21805db3f" PRIMARY KEY ("id"))`,
    );

    await queryRunner.query(
      `ALTER TABLE "vocab_deck" ADD CONSTRAINT "FK_620f32548e547dc3499f566a2dd" FOREIGN KEY ("ownerId") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "vocab_card" ADD CONSTRAINT "FK_459c2da7030e7b212888a1722f7" FOREIGN KEY ("deckId") REFERENCES "vocab_deck"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "vocab_card_review" ADD CONSTRAINT "FK_8096651d5405cdfb500932fd977" FOREIGN KEY ("userId") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "vocab_card_review" ADD CONSTRAINT "FK_a32fa89707e182b19c90661792b" FOREIGN KEY ("cardId") REFERENCES "vocab_card"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "daily_lesson" ADD CONSTRAINT "FK_56aa564cd466d5550f083aec969" FOREIGN KEY ("userId") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE "daily_lesson"`);
    await queryRunner.query(`DROP TABLE "vocab_card_review"`);
    await queryRunner.query(`DROP TABLE "vocab_card"`);
    await queryRunner.query(`DROP TABLE "vocab_deck"`);
    await queryRunner.query(`DROP TABLE "grammar"`);
    // Khôi phục bảng scaffold để migration Init revert được.
    await queryRunner.query(
      `CREATE TABLE "vocab" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "ma" character varying(255) NOT NULL, "stt" integer, "createdAt" TIMESTAMP NOT NULL DEFAULT now(), "updatedAt" TIMESTAMP NOT NULL DEFAULT now(), "deletedAt" TIMESTAMP, CONSTRAINT "UQ_b29cba4e05e7ca7c52cff04a436" UNIQUE ("ma"), CONSTRAINT "PK_d1197630794f83a321d18352e43" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE TABLE "grammar" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "ma" character varying(255) NOT NULL, "stt" integer, "createdAt" TIMESTAMP NOT NULL DEFAULT now(), "updatedAt" TIMESTAMP NOT NULL DEFAULT now(), "deletedAt" TIMESTAMP, CONSTRAINT "UQ_d293999e9a38a3ba14c0d41f3d7" UNIQUE ("ma"), CONSTRAINT "PK_b50f592dae837add9d21805db3f" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE TABLE "daily" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "ma" character varying(255) NOT NULL, "stt" integer, "createdAt" TIMESTAMP NOT NULL DEFAULT now(), "updatedAt" TIMESTAMP NOT NULL DEFAULT now(), "deletedAt" TIMESTAMP, CONSTRAINT "UQ_56236e5638581b7d61fc99e4ad0" UNIQUE ("ma"), CONSTRAINT "PK_2f5e6c9d57ae96fad69b6f97bd5" PRIMARY KEY ("id"))`,
    );
  }
}
