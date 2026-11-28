import { MigrationInterface, QueryRunner } from "typeorm";

const BASE = `"id" uuid NOT NULL DEFAULT uuid_generate_v4(), "ma" character varying(255) NOT NULL, "stt" integer, "createdAt" TIMESTAMP NOT NULL DEFAULT now(), "updatedAt" TIMESTAMP NOT NULL DEFAULT now(), "deletedAt" TIMESTAMP`;

/** O5a chat; bỏ bảng scaffold rỗng "chat". (Hint: 1795900000002, millionaire: 1795900000003.) */
export class ChatHintMillionaire1795900100000 implements MigrationInterface {
  name = "ChatHintMillionaire1795900100000";

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE IF EXISTS "chat"`);

    await queryRunner.query(
      `CREATE TABLE "chat_conversation" (${BASE}, "userId" uuid NOT NULL, "title" character varying(60), CONSTRAINT "UQ_chat_conversation_ma" UNIQUE ("ma"), CONSTRAINT "PK_chat_conversation" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_chat_conversation_user_updated" ON "chat_conversation" ("userId", "updatedAt")`,
    );
    await queryRunner.query(
      `ALTER TABLE "chat_conversation" ADD CONSTRAINT "FK_chat_conversation_user" FOREIGN KEY ("userId") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );

    await queryRunner.query(
      `CREATE TABLE "chat_message" (${BASE}, "conversationId" uuid NOT NULL, "role" character varying(10) NOT NULL, "content" text NOT NULL, CONSTRAINT "UQ_chat_message_ma" UNIQUE ("ma"), CONSTRAINT "PK_chat_message" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_chat_message_conv_created" ON "chat_message" ("conversationId", "createdAt")`,
    );
    await queryRunner.query(
      `ALTER TABLE "chat_message" ADD CONSTRAINT "FK_chat_message_conversation" FOREIGN KEY ("conversationId") REFERENCES "chat_conversation"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE "chat_message"`);
    await queryRunner.query(`DROP TABLE "chat_conversation"`);
    await queryRunner.query(
      `CREATE TABLE "chat" (${BASE}, CONSTRAINT "UQ_54be28609ac47ec3fb08b6fcdd2" UNIQUE ("ma"), CONSTRAINT "PK_9d0b2ba74336710fd31154738a5" PRIMARY KEY ("id"))`,
    );
  }
}
