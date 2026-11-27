import { MigrationInterface, QueryRunner } from "typeorm";

export class QuestionExplanation1795805518544 implements MigrationInterface {
    name = 'QuestionExplanation1795805518544'

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`CREATE TABLE "question_explanation" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "ma" character varying(255) NOT NULL, "stt" integer, "createdAt" TIMESTAMP NOT NULL DEFAULT now(), "updatedAt" TIMESTAMP NOT NULL DEFAULT now(), "deletedAt" TIMESTAMP, "questionId" uuid NOT NULL, "lang" character varying(2) NOT NULL, "explanation" text NOT NULL, "aiGenerated" boolean NOT NULL, "sourceHash" character varying(64) NOT NULL, CONSTRAINT "UQ_45ed26ece48c13f4b9e2d1aadf7" UNIQUE ("ma"), CONSTRAINT "UQ_6af8653507ef87b5a02f32c4db6" UNIQUE ("questionId", "lang"), CONSTRAINT "PK_81eebb6fab0e455caffedd0b2ed" PRIMARY KEY ("id"))`);
        await queryRunner.query(`ALTER TABLE "question_explanation" ADD CONSTRAINT "FK_e6ac7606742bafbfe4509157a35" FOREIGN KEY ("questionId") REFERENCES "test_question"("id") ON DELETE CASCADE ON UPDATE NO ACTION`);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE "question_explanation" DROP CONSTRAINT "FK_e6ac7606742bafbfe4509157a35"`);
        await queryRunner.query(`DROP TABLE "question_explanation"`);
    }

}
