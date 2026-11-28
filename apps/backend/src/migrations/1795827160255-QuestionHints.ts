import { MigrationInterface, QueryRunner } from "typeorm";

export class QuestionHints1795827160255 implements MigrationInterface {
    name = 'QuestionHints1795827160255'

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`CREATE TABLE "question_hint" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "ma" character varying(255) NOT NULL, "stt" integer, "createdAt" TIMESTAMP NOT NULL DEFAULT now(), "updatedAt" TIMESTAMP NOT NULL DEFAULT now(), "deletedAt" TIMESTAMP, "kind" character varying(10) NOT NULL, "questionId" uuid NOT NULL, "level" smallint NOT NULL, "lang" character varying(2) NOT NULL, "hint" text NOT NULL, "fallback" boolean NOT NULL DEFAULT false, "sourceHash" character varying(64) NOT NULL, CONSTRAINT "UQ_1ae41410026bf0050045a217d11" UNIQUE ("ma"), CONSTRAINT "UQ_e6871a5ec50f0328ab8a4ca19f3" UNIQUE ("kind", "questionId", "level", "lang"), CONSTRAINT "PK_9d7653d5bb81cc066eaa660578e" PRIMARY KEY ("id"))`);
        await queryRunner.query(`ALTER TABLE "practice_item" ADD "hintLevel" smallint`);
        await queryRunner.query(`ALTER TABLE "attempt_answer" ADD "hintLevel" smallint`);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE "attempt_answer" DROP COLUMN "hintLevel"`);
        await queryRunner.query(`ALTER TABLE "practice_item" DROP COLUMN "hintLevel"`);
        await queryRunner.query(`DROP TABLE "question_hint"`);
    }

}
