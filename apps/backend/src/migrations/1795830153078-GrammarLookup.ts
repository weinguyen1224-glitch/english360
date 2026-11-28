import { MigrationInterface, QueryRunner } from "typeorm";

export class GrammarLookup1795830153078 implements MigrationInterface {
    name = 'GrammarLookup1795830153078'

    public async up(queryRunner: QueryRunner): Promise<void> {
        // Tìm không dấu (GET /grammar?q=) dùng unaccent; có sẵn trong Postgres contrib (cả Render).
        await queryRunner.query(`CREATE EXTENSION IF NOT EXISTS unaccent`);
        // Bảng grammar của scaffold chưa có cột nội dung: dòng cũ (nếu có) vô nghĩa, xoá để thêm cột NOT NULL.
        await queryRunner.query(`DELETE FROM "grammar"`);
        await queryRunner.query(`ALTER TABLE "grammar" ADD "slug" character varying(100) NOT NULL`);
        await queryRunner.query(`ALTER TABLE "grammar" ADD "title" character varying(255) NOT NULL`);
        await queryRunner.query(`ALTER TABLE "grammar" ADD "group" character varying(100) NOT NULL`);
        await queryRunner.query(`ALTER TABLE "grammar" ADD "position" integer NOT NULL`);
        await queryRunner.query(`ALTER TABLE "grammar" ADD "formula" text NOT NULL`);
        await queryRunner.query(`ALTER TABLE "grammar" ADD "usage" text NOT NULL`);
        await queryRunner.query(`ALTER TABLE "grammar" ADD "examples" jsonb NOT NULL DEFAULT '[]'`);
        await queryRunner.query(`ALTER TABLE "grammar" ADD "commonMistakes" jsonb NOT NULL DEFAULT '[]'`);
        await queryRunner.query(`ALTER TABLE "grammar" ADD "suggestedQuestions" jsonb NOT NULL DEFAULT '[]'`);
        await queryRunner.query(`CREATE UNIQUE INDEX "IDX_9937e7f77a0f22b2302ba86b37" ON "grammar" ("slug") `);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`DROP INDEX "public"."IDX_9937e7f77a0f22b2302ba86b37"`);
        await queryRunner.query(`ALTER TABLE "grammar" DROP COLUMN "suggestedQuestions"`);
        await queryRunner.query(`ALTER TABLE "grammar" DROP COLUMN "commonMistakes"`);
        await queryRunner.query(`ALTER TABLE "grammar" DROP COLUMN "examples"`);
        await queryRunner.query(`ALTER TABLE "grammar" DROP COLUMN "usage"`);
        await queryRunner.query(`ALTER TABLE "grammar" DROP COLUMN "formula"`);
        await queryRunner.query(`ALTER TABLE "grammar" DROP COLUMN "position"`);
        await queryRunner.query(`ALTER TABLE "grammar" DROP COLUMN "group"`);
        await queryRunner.query(`ALTER TABLE "grammar" DROP COLUMN "title"`);
        await queryRunner.query(`ALTER TABLE "grammar" DROP COLUMN "slug"`);
        // Giữ extension unaccent: có thể đã có từ trước hoặc phần khác dùng.
    }

}
