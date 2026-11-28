import { MigrationInterface, QueryRunner } from "typeorm";

/** H5: cache gợi ý AI + mức gợi ý đã xin trên câu trả lời bài thi / câu luyện. */
export class Hints1795900000002 implements MigrationInterface {
  name = "Hints1795900000002";

  public async up(queryRunner: QueryRunner): Promise<void> {
    // DB từng chạy QuestionHints1795827160255 (nhánh main) đã có bảng này với schema khác (cột kind).
    // Bảng chỉ là cache AI nên drop + tạo lại an toàn.
    await queryRunner.query(`DROP TABLE IF EXISTS "question_hint"`);
    await queryRunner.query(
      `CREATE TABLE "question_hint" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "ma" character varying(255) NOT NULL, "stt" integer, "createdAt" TIMESTAMP NOT NULL DEFAULT now(), "updatedAt" TIMESTAMP NOT NULL DEFAULT now(), "deletedAt" TIMESTAMP, "questionId" uuid NOT NULL, "level" smallint NOT NULL, "lang" character varying(2) NOT NULL, "hint" text NOT NULL, "sourceHash" character varying(64) NOT NULL, CONSTRAINT "UQ_question_hint_ma" UNIQUE ("ma"), CONSTRAINT "UQ_question_hint_question_level_lang" UNIQUE ("questionId", "level", "lang"), CONSTRAINT "PK_question_hint" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `ALTER TABLE "attempt_answer" ADD COLUMN IF NOT EXISTS "hintLevel" smallint`,
    );
    await queryRunner.query(`ALTER TABLE "practice_item" ADD COLUMN IF NOT EXISTS "hintLevel" smallint`);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`ALTER TABLE "practice_item" DROP COLUMN "hintLevel"`);
    await queryRunner.query(
      `ALTER TABLE "attempt_answer" DROP COLUMN "hintLevel"`,
    );
    await queryRunner.query(`DROP TABLE "question_hint"`);
  }
}
