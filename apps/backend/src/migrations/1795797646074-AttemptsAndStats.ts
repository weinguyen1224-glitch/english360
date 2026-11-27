import { MigrationInterface, QueryRunner } from "typeorm";

export class AttemptsAndStats1795797646074 implements MigrationInterface {
    name = 'AttemptsAndStats1795797646074'

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`CREATE TABLE "attempt_answer" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "ma" character varying(255) NOT NULL, "stt" integer, "createdAt" TIMESTAMP NOT NULL DEFAULT now(), "updatedAt" TIMESTAMP NOT NULL DEFAULT now(), "deletedAt" TIMESTAMP, "attemptId" uuid NOT NULL, "questionId" uuid NOT NULL, "value" text, "correct" boolean, "grading" jsonb, CONSTRAINT "UQ_629240ffdb443f75440af4a0401" UNIQUE ("ma"), CONSTRAINT "UQ_83f2b302e5d6115e6690cd54985" UNIQUE ("attemptId", "questionId"), CONSTRAINT "PK_5169f8782bc023ecac4629fdf1c" PRIMARY KEY ("id"))`);
        await queryRunner.query(`CREATE TYPE "public"."attempt_status_enum" AS ENUM('in_progress', 'grading', 'submitted')`);
        await queryRunner.query(`CREATE TABLE "attempt" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "ma" character varying(255) NOT NULL, "stt" integer, "createdAt" TIMESTAMP NOT NULL DEFAULT now(), "updatedAt" TIMESTAMP NOT NULL DEFAULT now(), "deletedAt" TIMESTAMP, "userId" uuid NOT NULL, "testId" uuid NOT NULL, "status" "public"."attempt_status_enum" NOT NULL DEFAULT 'in_progress', "startedAt" TIMESTAMP WITH TIME ZONE NOT NULL, "deadlineAt" TIMESTAMP WITH TIME ZONE NOT NULL, "submittedAt" TIMESTAMP WITH TIME ZONE, "raw" integer, "total" integer, "band" real, "cefr" "public"."cefr_level_enum", CONSTRAINT "UQ_9f6ad1276a619fe7188c978b2d2" UNIQUE ("ma"), CONSTRAINT "PK_5f822b29b3128d1c65d3d6c193d" PRIMARY KEY ("id"))`);
        await queryRunner.query(`CREATE UNIQUE INDEX "IDX_3ad8fb9ae0b399e3d30f99357b" ON "attempt" ("userId", "testId") WHERE "status" = 'in_progress' AND "deletedAt" IS NULL`);
        await queryRunner.query(`CREATE INDEX "IDX_88a811742a7e797cfcff3783ca" ON "attempt" ("userId", "status") `);
        await queryRunner.query(`ALTER TABLE "attempt_answer" ADD CONSTRAINT "FK_0cb353f22181d50e9ec57025139" FOREIGN KEY ("attemptId") REFERENCES "attempt"("id") ON DELETE CASCADE ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE "attempt_answer" ADD CONSTRAINT "FK_c878691d23851c989b40bb79c38" FOREIGN KEY ("questionId") REFERENCES "test_question"("id") ON DELETE CASCADE ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE "attempt" ADD CONSTRAINT "FK_dd8844876037b478f5bb859512e" FOREIGN KEY ("userId") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE "attempt" ADD CONSTRAINT "FK_1b56c39955b4b0295152179d2fc" FOREIGN KEY ("testId") REFERENCES "test"("id") ON DELETE CASCADE ON UPDATE NO ACTION`);
        // Bảng CRUD mẫu của module stats (rỗng, không dùng): /stats/me tính trực tiếp từ attempt.
        await queryRunner.query(`DROP TABLE IF EXISTS "stats"`);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`CREATE TABLE "stats" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "ma" character varying(255) NOT NULL, "stt" integer, "createdAt" TIMESTAMP NOT NULL DEFAULT now(), "updatedAt" TIMESTAMP NOT NULL DEFAULT now(), "deletedAt" TIMESTAMP, CONSTRAINT "UQ_a65dcd5b71cffd5604275f8ae40" UNIQUE ("ma"), CONSTRAINT "PK_c76e93dfef28ba9b6942f578ab1" PRIMARY KEY ("id"))`);
        await queryRunner.query(`ALTER TABLE "attempt" DROP CONSTRAINT "FK_1b56c39955b4b0295152179d2fc"`);
        await queryRunner.query(`ALTER TABLE "attempt" DROP CONSTRAINT "FK_dd8844876037b478f5bb859512e"`);
        await queryRunner.query(`ALTER TABLE "attempt_answer" DROP CONSTRAINT "FK_c878691d23851c989b40bb79c38"`);
        await queryRunner.query(`ALTER TABLE "attempt_answer" DROP CONSTRAINT "FK_0cb353f22181d50e9ec57025139"`);
        await queryRunner.query(`DROP INDEX "public"."IDX_88a811742a7e797cfcff3783ca"`);
        await queryRunner.query(`DROP INDEX "public"."IDX_3ad8fb9ae0b399e3d30f99357b"`);
        await queryRunner.query(`DROP TABLE "attempt"`);
        await queryRunner.query(`DROP TYPE "public"."attempt_status_enum"`);
        await queryRunner.query(`DROP TABLE "attempt_answer"`);
    }

}
