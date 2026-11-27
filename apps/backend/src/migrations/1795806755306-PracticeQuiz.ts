import { MigrationInterface, QueryRunner } from "typeorm";

export class PracticeQuiz1795806755306 implements MigrationInterface {
    name = 'PracticeQuiz1795806755306'

    public async up(queryRunner: QueryRunner): Promise<void> {
        // Bảng CRUD scaffold cũ, chưa dùng và không có dữ liệu.
        await queryRunner.query(`DROP TABLE IF EXISTS "practice"`);
        await queryRunner.query(`CREATE TYPE "public"."practice_question_origin_enum" AS ENUM('bank', 'ai')`);
        await queryRunner.query(`CREATE TABLE "practice_question" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "ma" character varying(255) NOT NULL, "stt" integer, "createdAt" TIMESTAMP NOT NULL DEFAULT now(), "updatedAt" TIMESTAMP NOT NULL DEFAULT now(), "deletedAt" TIMESTAMP, "origin" "public"."practice_question_origin_enum" NOT NULL, "type" character varying(10) NOT NULL, "prompt" text NOT NULL, "options" jsonb, "answer" jsonb NOT NULL, "tags" jsonb NOT NULL DEFAULT '[]', "explanations" jsonb NOT NULL DEFAULT '{}', "contentHash" character varying(64), "topic" character varying(60), "createdById" uuid, CONSTRAINT "UQ_d6421fd03ef0daefd9fdadaecbc" UNIQUE ("ma"), CONSTRAINT "PK_eeca02a27b041e559b7699b765a" PRIMARY KEY ("id"))`);
        await queryRunner.query(`CREATE INDEX "IDX_c6b5bf03ff5ab6b3ad0423e973" ON "practice_question" ("origin") `);
        await queryRunner.query(`CREATE TABLE "practice_item" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "ma" character varying(255) NOT NULL, "stt" integer, "createdAt" TIMESTAMP NOT NULL DEFAULT now(), "updatedAt" TIMESTAMP NOT NULL DEFAULT now(), "deletedAt" TIMESTAMP, "sessionId" uuid NOT NULL, "questionId" uuid NOT NULL, "position" integer NOT NULL, "value" text, "correct" boolean, "timedOut" boolean NOT NULL DEFAULT false, "answeredAt" TIMESTAMP WITH TIME ZONE, CONSTRAINT "UQ_333886d49bc6f06851d7d5e47c6" UNIQUE ("ma"), CONSTRAINT "UQ_69b597919225d4d4e60f416a2d9" UNIQUE ("sessionId", "questionId"), CONSTRAINT "UQ_c732d43e095425cd78b8a93d006" UNIQUE ("sessionId", "position"), CONSTRAINT "PK_51d8b4ec8c4b2d0badacba8e768" PRIMARY KEY ("id"))`);
        await queryRunner.query(`CREATE TYPE "public"."practice_session_source_enum" AS ENUM('bank', 'weak', 'ai')`);
        await queryRunner.query(`CREATE TABLE "practice_session" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "ma" character varying(255) NOT NULL, "stt" integer, "createdAt" TIMESTAMP NOT NULL DEFAULT now(), "updatedAt" TIMESTAMP NOT NULL DEFAULT now(), "deletedAt" TIMESTAMP, "userId" uuid NOT NULL, "source" "public"."practice_session_source_enum" NOT NULL, "topic" character varying(60), "secondsPerQuestion" integer, "explainLang" character varying(2) NOT NULL, "focusTags" jsonb NOT NULL DEFAULT '[]', "retryOfId" uuid, "startedAt" TIMESTAMP WITH TIME ZONE NOT NULL, "finishedAt" TIMESTAMP WITH TIME ZONE, CONSTRAINT "UQ_29db2bd795ddaa2150ebb4d70de" UNIQUE ("ma"), CONSTRAINT "PK_93fd9aa06e035e43c413a713ba4" PRIMARY KEY ("id"))`);
        await queryRunner.query(`CREATE INDEX "IDX_0105390be1b1eeb0bb10cc398b" ON "practice_session" ("userId", "startedAt") `);
        await queryRunner.query(`ALTER TABLE "practice_question" ADD CONSTRAINT "FK_35cbdea8630c0778d700b6510fe" FOREIGN KEY ("createdById") REFERENCES "user"("id") ON DELETE SET NULL ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE "practice_item" ADD CONSTRAINT "FK_6ecea46aad689378b5b87a51875" FOREIGN KEY ("sessionId") REFERENCES "practice_session"("id") ON DELETE CASCADE ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE "practice_item" ADD CONSTRAINT "FK_d0a59228215ca7208b0d57dae92" FOREIGN KEY ("questionId") REFERENCES "practice_question"("id") ON DELETE CASCADE ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE "practice_session" ADD CONSTRAINT "FK_5567ce29b8b2998e284f833bfeb" FOREIGN KEY ("userId") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE NO ACTION`);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE "practice_session" DROP CONSTRAINT "FK_5567ce29b8b2998e284f833bfeb"`);
        await queryRunner.query(`ALTER TABLE "practice_item" DROP CONSTRAINT "FK_d0a59228215ca7208b0d57dae92"`);
        await queryRunner.query(`ALTER TABLE "practice_item" DROP CONSTRAINT "FK_6ecea46aad689378b5b87a51875"`);
        await queryRunner.query(`ALTER TABLE "practice_question" DROP CONSTRAINT "FK_35cbdea8630c0778d700b6510fe"`);
        await queryRunner.query(`DROP INDEX "public"."IDX_0105390be1b1eeb0bb10cc398b"`);
        await queryRunner.query(`DROP TABLE "practice_session"`);
        await queryRunner.query(`DROP TYPE "public"."practice_session_source_enum"`);
        await queryRunner.query(`DROP TABLE "practice_item"`);
        await queryRunner.query(`DROP INDEX "public"."IDX_c6b5bf03ff5ab6b3ad0423e973"`);
        await queryRunner.query(`DROP TABLE "practice_question"`);
        await queryRunner.query(`DROP TYPE "public"."practice_question_origin_enum"`);
        await queryRunner.query(
            `CREATE TABLE "practice" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "ma" character varying(255) NOT NULL, "stt" integer, "createdAt" TIMESTAMP NOT NULL DEFAULT now(), "updatedAt" TIMESTAMP NOT NULL DEFAULT now(), "deletedAt" TIMESTAMP, CONSTRAINT "UQ_80ad2045759fac52123aff72e94" UNIQUE ("ma"), CONSTRAINT "PK_4d094a10eae690da34cc5b8ea32" PRIMARY KEY ("id"))`,
        );
    }

}
