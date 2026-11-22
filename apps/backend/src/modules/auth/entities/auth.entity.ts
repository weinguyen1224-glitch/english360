import { AutoGenerateCode } from "@common/decorators/auto-generate-code.decorator";
import { NullAble } from "@common/decorators/custom.decorator";
import { BaseEntity } from "@config/entity/base-entity";
import { UserEntity } from "@modules/user/entities/user.entity";
import { IsNumber, IsObject, IsOptional, IsString } from "class-validator";
import { Column, Entity, JoinColumn, ManyToOne } from "typeorm";
import { UAParser } from "ua-parser-js";

type UAResult = ReturnType<UAParser["getResult"]>;

@Entity("auth")
@AutoGenerateCode("AUTH")
export class AuthEntity extends BaseEntity {
  @Column()
  @IsString()
  ip: string;

  @Column({ type: "json" })
  @IsObject()
  userAgent: UAResult;
  @Column()
  @IsString()
  userId: string;

  @Column({ nullable: true })
  @NullAble()
  @IsString()
  @IsOptional()
  origin: string;

  @Column({ nullable: true })
  @NullAble()
  @IsOptional()
  @IsString()
  jti?: string;

  @Column({ nullable: true })
  @NullAble()
  @IsOptional()
  @IsNumber()
  exp?: number;

  @ManyToOne(() => UserEntity, { nullable: false, onDelete: "CASCADE" })
  @JoinColumn({ name: "userId" })
  user: UserEntity;
}
