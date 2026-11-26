import { MigrationInterface, QueryRunner } from "typeorm";

export class Init1795670064471 implements MigrationInterface {
  name = "Init1795670064471";

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `CREATE TABLE "vocab" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "ma" character varying(255) NOT NULL, "stt" integer, "createdAt" TIMESTAMP NOT NULL DEFAULT now(), "updatedAt" TIMESTAMP NOT NULL DEFAULT now(), "deletedAt" TIMESTAMP, CONSTRAINT "UQ_b29cba4e05e7ca7c52cff04a436" UNIQUE ("ma"), CONSTRAINT "PK_d1197630794f83a321d18352e43" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE TYPE "public"."oauth_provider_enum" AS ENUM('Google', 'Facebook')`,
    );
    await queryRunner.query(
      `CREATE TABLE "oauth" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "ma" character varying(255) NOT NULL, "stt" integer, "createdAt" TIMESTAMP NOT NULL DEFAULT now(), "updatedAt" TIMESTAMP NOT NULL DEFAULT now(), "deletedAt" TIMESTAMP, "provider" "public"."oauth_provider_enum" NOT NULL, "email" character varying(255) NOT NULL, "accessToken" text, "profileData" jsonb, "expiresAt" TIMESTAMP WITH TIME ZONE, "userId" uuid NOT NULL, CONSTRAINT "UQ_9c42a956b4c04b27cfef4edeedc" UNIQUE ("ma"), CONSTRAINT "PK_a957b894e50eb16b969c0640a8d" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE TYPE "public"."user_vaitro_enum" AS ENUM('Quản trị viên', 'Người dùng')`,
    );
    await queryRunner.query(
      `CREATE TYPE "public"."user_tier_enum" AS ENUM('AI_BEGINNER', 'AI_PRACTITIONER', 'AI_SPECIALIST', 'AI_STRATEGIST', 'AI_ARCHITECT')`,
    );
    await queryRunner.query(
      `CREATE TABLE "user" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "ma" character varying(255) NOT NULL, "stt" integer, "createdAt" TIMESTAMP NOT NULL DEFAULT now(), "updatedAt" TIMESTAMP NOT NULL DEFAULT now(), "deletedAt" TIMESTAMP, "username" character varying(255), "password" character varying(255), "hoTen" character varying(255) NOT NULL, "soDienThoai" character varying(255), "ngaySinh" date, "vaiTro" "public"."user_vaitro_enum" NOT NULL, "avatarUrl" character varying(255), "diaChi" character varying(255), "email" character varying(255), "active" boolean NOT NULL DEFAULT true, "bio" text, "tier" "public"."user_tier_enum" NOT NULL DEFAULT 'AI_BEGINNER', "soNgayLienTuc" integer NOT NULL DEFAULT '0', "ngayHoatDongCuoi" TIMESTAMP WITH TIME ZONE, CONSTRAINT "UQ_f089aad813b348dbb6034c9601c" UNIQUE ("ma"), CONSTRAINT "UQ_78a916df40e02a9deb1c4b75edb" UNIQUE ("username"), CONSTRAINT "UQ_e12875dfb3b1d92d7d7c5377e22" UNIQUE ("email"), CONSTRAINT "PK_cace4a159ff9f2512dd42373760" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE TABLE "stats" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "ma" character varying(255) NOT NULL, "stt" integer, "createdAt" TIMESTAMP NOT NULL DEFAULT now(), "updatedAt" TIMESTAMP NOT NULL DEFAULT now(), "deletedAt" TIMESTAMP, CONSTRAINT "UQ_a65dcd5b71cffd5604275f8ae40" UNIQUE ("ma"), CONSTRAINT "PK_c76e93dfef28ba9b6942f578ab1" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE TABLE "practice" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "ma" character varying(255) NOT NULL, "stt" integer, "createdAt" TIMESTAMP NOT NULL DEFAULT now(), "updatedAt" TIMESTAMP NOT NULL DEFAULT now(), "deletedAt" TIMESTAMP, CONSTRAINT "UQ_80ad2045759fac52123aff72e94" UNIQUE ("ma"), CONSTRAINT "PK_4d094a10eae690da34cc5b8ea32" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE TABLE "millionaire" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "ma" character varying(255) NOT NULL, "stt" integer, "createdAt" TIMESTAMP NOT NULL DEFAULT now(), "updatedAt" TIMESTAMP NOT NULL DEFAULT now(), "deletedAt" TIMESTAMP, CONSTRAINT "UQ_647e24084a740cc9dafac851f9b" UNIQUE ("ma"), CONSTRAINT "PK_98093bc426bfc5dc9ff313b0e3c" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE TABLE "grammar" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "ma" character varying(255) NOT NULL, "stt" integer, "createdAt" TIMESTAMP NOT NULL DEFAULT now(), "updatedAt" TIMESTAMP NOT NULL DEFAULT now(), "deletedAt" TIMESTAMP, CONSTRAINT "UQ_d293999e9a38a3ba14c0d41f3d7" UNIQUE ("ma"), CONSTRAINT "PK_b50f592dae837add9d21805db3f" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE TYPE "public"."file_type_enum" AS ENUM('image', 'document', 'video', 'audio', 'other')`,
    );
    await queryRunner.query(
      `CREATE TABLE "file" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "ma" character varying(255) NOT NULL, "stt" integer, "createdAt" TIMESTAMP NOT NULL DEFAULT now(), "updatedAt" TIMESTAMP NOT NULL DEFAULT now(), "deletedAt" TIMESTAMP, "originalName" character varying(255) NOT NULL, "filename" character varying(255) NOT NULL, "path" character varying(500), "url" character varying(1000), "mimetype" character varying(100) NOT NULL, "size" bigint NOT NULL, "type" "public"."file_type_enum" NOT NULL, "extension" character varying(20), "uploadedById" uuid, "module" character varying(100), "metadata" json, CONSTRAINT "UQ_e2c8827a2f9ab75e567b5b9a6d8" UNIQUE ("ma"), CONSTRAINT "PK_36b46d232307066b3a2c9ea3a1d" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE TABLE "daily" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "ma" character varying(255) NOT NULL, "stt" integer, "createdAt" TIMESTAMP NOT NULL DEFAULT now(), "updatedAt" TIMESTAMP NOT NULL DEFAULT now(), "deletedAt" TIMESTAMP, CONSTRAINT "UQ_56236e5638581b7d61fc99e4ad0" UNIQUE ("ma"), CONSTRAINT "PK_2f5e6c9d57ae96fad69b6f97bd5" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE TABLE "chat" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "ma" character varying(255) NOT NULL, "stt" integer, "createdAt" TIMESTAMP NOT NULL DEFAULT now(), "updatedAt" TIMESTAMP NOT NULL DEFAULT now(), "deletedAt" TIMESTAMP, CONSTRAINT "UQ_54be28609ac47ec3fb08b6fcdd2" UNIQUE ("ma"), CONSTRAINT "PK_9d0b2ba74336710fd31154738a5" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE TABLE "auth" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "ma" character varying(255) NOT NULL, "stt" integer, "createdAt" TIMESTAMP NOT NULL DEFAULT now(), "updatedAt" TIMESTAMP NOT NULL DEFAULT now(), "deletedAt" TIMESTAMP, "ip" character varying NOT NULL, "userAgent" json NOT NULL, "userId" uuid NOT NULL, "origin" character varying, "jti" character varying, "exp" integer, CONSTRAINT "UQ_2bb771e75fefd86b79baebf71d6" UNIQUE ("ma"), CONSTRAINT "PK_7e416cf6172bc5aec04244f6459" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE TABLE "assessment" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "ma" character varying(255) NOT NULL, "stt" integer, "createdAt" TIMESTAMP NOT NULL DEFAULT now(), "updatedAt" TIMESTAMP NOT NULL DEFAULT now(), "deletedAt" TIMESTAMP, CONSTRAINT "UQ_ddfe1fb68c99101cac4ba10d1c1" UNIQUE ("ma"), CONSTRAINT "PK_c511a7dc128256876b6b1719401" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `ALTER TABLE "oauth" ADD CONSTRAINT "FK_639b5775145fb76279ffa6f0ee5" FOREIGN KEY ("userId") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "file" ADD CONSTRAINT "FK_6d2ab44c0a95eef23d952db9a79" FOREIGN KEY ("uploadedById") REFERENCES "user"("id") ON DELETE SET NULL ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "auth" ADD CONSTRAINT "FK_373ead146f110f04dad60848154" FOREIGN KEY ("userId") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "auth" DROP CONSTRAINT "FK_373ead146f110f04dad60848154"`,
    );
    await queryRunner.query(
      `ALTER TABLE "file" DROP CONSTRAINT "FK_6d2ab44c0a95eef23d952db9a79"`,
    );
    await queryRunner.query(
      `ALTER TABLE "oauth" DROP CONSTRAINT "FK_639b5775145fb76279ffa6f0ee5"`,
    );
    await queryRunner.query(`DROP TABLE "assessment"`);
    await queryRunner.query(`DROP TABLE "auth"`);
    await queryRunner.query(`DROP TABLE "chat"`);
    await queryRunner.query(`DROP TABLE "daily"`);
    await queryRunner.query(`DROP TABLE "file"`);
    await queryRunner.query(`DROP TYPE "public"."file_type_enum"`);
    await queryRunner.query(`DROP TABLE "grammar"`);
    await queryRunner.query(`DROP TABLE "millionaire"`);
    await queryRunner.query(`DROP TABLE "practice"`);
    await queryRunner.query(`DROP TABLE "stats"`);
    await queryRunner.query(`DROP TABLE "user"`);
    await queryRunner.query(`DROP TYPE "public"."user_tier_enum"`);
    await queryRunner.query(`DROP TYPE "public"."user_vaitro_enum"`);
    await queryRunner.query(`DROP TABLE "oauth"`);
    await queryRunner.query(`DROP TYPE "public"."oauth_provider_enum"`);
    await queryRunner.query(`DROP TABLE "vocab"`);
  }
}
