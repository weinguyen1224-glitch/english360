import { MigrationInterface, QueryRunner } from "typeorm";

/** D7: bỏ bảng scaffold rỗng "millionaire", thêm "millionaire_game" (câu hỏi đọc từ seed JSON). */
export class Millionaire1795900000003 implements MigrationInterface {
  name = "Millionaire1795900000003";

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE IF EXISTS "millionaire"`);
    await queryRunner.query(
      `CREATE TABLE "millionaire_game" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "ma" character varying(255) NOT NULL, "stt" integer, "createdAt" TIMESTAMP NOT NULL DEFAULT now(), "updatedAt" TIMESTAMP NOT NULL DEFAULT now(), "deletedAt" TIMESTAMP, "userId" uuid NOT NULL, "questionIds" jsonb NOT NULL, "index" integer NOT NULL DEFAULT 0, "status" character varying(10) NOT NULL DEFAULT 'playing', "lifelinesUsed" jsonb NOT NULL DEFAULT '[]', "removed" jsonb NOT NULL DEFAULT '[]', "prize" integer NOT NULL DEFAULT 0, CONSTRAINT "UQ_millionaire_game_ma" UNIQUE ("ma"), CONSTRAINT "PK_millionaire_game" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_millionaire_game_user_created" ON "millionaire_game" ("userId", "createdAt") `,
    );
    await queryRunner.query(
      `ALTER TABLE "millionaire_game" ADD CONSTRAINT "FK_millionaire_game_user" FOREIGN KEY ("userId") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE "millionaire_game"`);
    await queryRunner.query(
      `CREATE TABLE "millionaire" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "ma" character varying(255) NOT NULL, "stt" integer, "createdAt" TIMESTAMP NOT NULL DEFAULT now(), "updatedAt" TIMESTAMP NOT NULL DEFAULT now(), "deletedAt" TIMESTAMP, CONSTRAINT "UQ_647e24084a740cc9dafac851f9b" UNIQUE ("ma"), CONSTRAINT "PK_98093bc426bfc5dc9ff313b0e3c" PRIMARY KEY ("id"))`,
    );
  }
}
