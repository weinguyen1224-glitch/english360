import { MigrationInterface, QueryRunner } from "typeorm";

export class AssessmentTestBank1795707460633 implements MigrationInterface {
  name = "AssessmentTestBank1795707460633";

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `CREATE TYPE "public"."question_type_enum" AS ENUM('mcq', 'fill', 'tfng', 'matching', 'essay', 'speaking')`,
    );
    await queryRunner.query(
      `CREATE TABLE "test_question" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "ma" character varying(255) NOT NULL, "stt" integer, "createdAt" TIMESTAMP NOT NULL DEFAULT now(), "updatedAt" TIMESTAMP NOT NULL DEFAULT now(), "deletedAt" TIMESTAMP, "sectionId" uuid NOT NULL, "position" integer NOT NULL, "type" "public"."question_type_enum" NOT NULL, "prompt" text NOT NULL, "options" jsonb, "answer" jsonb, "tags" jsonb NOT NULL DEFAULT '[]'::jsonb, "taskType" character varying(10), "part" smallint, "prepSec" integer, "speakSec" integer, CONSTRAINT "UQ_5eb712e32e2ec727342df528782" UNIQUE ("ma"), CONSTRAINT "UQ_3a8ee825b778738ceaa1d603eaf" UNIQUE ("sectionId", "position"), CONSTRAINT "PK_6f63d6e0b0730f3bd1d04f1da1d" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE TABLE "test_section" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "ma" character varying(255) NOT NULL, "stt" integer, "createdAt" TIMESTAMP NOT NULL DEFAULT now(), "updatedAt" TIMESTAMP NOT NULL DEFAULT now(), "deletedAt" TIMESTAMP, "testId" uuid NOT NULL, "position" integer NOT NULL, "title" character varying(255), "passage" text, "audioUrl" character varying(1000), CONSTRAINT "UQ_be4b74ef88a54dbd2e5cf14a6ae" UNIQUE ("ma"), CONSTRAINT "UQ_64491605a3df340cd264459c4c3" UNIQUE ("testId", "position"), CONSTRAINT "PK_17429d99a57e8d47ed145f3efd6" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE TYPE "public"."test_skill_enum" AS ENUM('reading', 'listening', 'writing', 'speaking')`,
    );
    await queryRunner.query(
      `CREATE TYPE "public"."cefr_level_enum" AS ENUM('A1', 'A2', 'B1', 'B2', 'C1', 'C2')`,
    );
    await queryRunner.query(
      `CREATE TABLE "test" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "ma" character varying(255) NOT NULL, "stt" integer, "createdAt" TIMESTAMP NOT NULL DEFAULT now(), "updatedAt" TIMESTAMP NOT NULL DEFAULT now(), "deletedAt" TIMESTAMP, "slug" character varying(100) NOT NULL, "title" character varying(255) NOT NULL, "skill" "public"."test_skill_enum" NOT NULL, "level" "public"."cefr_level_enum" NOT NULL, "durationMin" integer NOT NULL, CONSTRAINT "UQ_993883c5abdf568116abdf4ef80" UNIQUE ("ma"), CONSTRAINT "PK_5417af0062cf987495b611b59c7" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE UNIQUE INDEX "IDX_3865898b180d1418e3a96e2c00" ON "test" ("slug") `,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_0c320f9556cad87135db8651e9" ON "test" ("skill") `,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_1e1dee2a3589530c057efd0798" ON "test" ("level") `,
    );
    await queryRunner.query(
      `ALTER TABLE "test_question" ADD CONSTRAINT "FK_c5ace3ef8563a505ebb83f50027" FOREIGN KEY ("sectionId") REFERENCES "test_section"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "test_section" ADD CONSTRAINT "FK_4ecfe8e806700a7728e289c6d66" FOREIGN KEY ("testId") REFERENCES "test"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
    // Bảng khung "assessment" (entity rỗng do generate:module) được thay bằng test/test_section/test_question.
    await queryRunner.query(`DROP TABLE IF EXISTS "assessment"`);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `CREATE TABLE "assessment" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "ma" character varying(255) NOT NULL, "stt" integer, "createdAt" TIMESTAMP NOT NULL DEFAULT now(), "updatedAt" TIMESTAMP NOT NULL DEFAULT now(), "deletedAt" TIMESTAMP, CONSTRAINT "UQ_ddfe1fb68c99101cac4ba10d1c1" UNIQUE ("ma"), CONSTRAINT "PK_c511a7dc128256876b6b1719401" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `ALTER TABLE "test_section" DROP CONSTRAINT "FK_4ecfe8e806700a7728e289c6d66"`,
    );
    await queryRunner.query(
      `ALTER TABLE "test_question" DROP CONSTRAINT "FK_c5ace3ef8563a505ebb83f50027"`,
    );
    await queryRunner.query(
      `DROP INDEX "public"."IDX_1e1dee2a3589530c057efd0798"`,
    );
    await queryRunner.query(
      `DROP INDEX "public"."IDX_0c320f9556cad87135db8651e9"`,
    );
    await queryRunner.query(
      `DROP INDEX "public"."IDX_3865898b180d1418e3a96e2c00"`,
    );
    await queryRunner.query(`DROP TABLE "test"`);
    await queryRunner.query(`DROP TYPE "public"."cefr_level_enum"`);
    await queryRunner.query(`DROP TYPE "public"."test_skill_enum"`);
    await queryRunner.query(`DROP TABLE "test_section"`);
    await queryRunner.query(`DROP TABLE "test_question"`);
    await queryRunner.query(`DROP TYPE "public"."question_type_enum"`);
  }
}
