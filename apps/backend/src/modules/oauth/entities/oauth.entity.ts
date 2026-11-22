import { NullAble } from "@common/decorators/custom.decorator";
import { BaseEntity } from "@config/entity/base-entity";
import { UserEntity } from "@modules/user/entities/user.entity";
import { ApiProperty, ApiPropertyOptional } from "@nestjs/swagger";
import {
  IsDate,
  IsEnum,
  IsObject,
  IsOptional,
  IsString,
  IsUUID,
} from "class-validator";
import { Exclude, Type } from "class-transformer";
import { Column, Entity, JoinColumn, ManyToOne } from "typeorm";
import { OauthProvider } from "../common/constant";
import { AutoGenerateCode } from "@common/decorators/auto-generate-code.decorator";

@Entity("oauth")
@AutoGenerateCode("OAUTH")
export class OauthEntity extends BaseEntity {
  @ApiProperty({ enum: OauthProvider })
  @IsEnum(OauthProvider)
  @Column({ type: "enum", enum: OauthProvider })
  provider: OauthProvider;

  @ApiProperty()
  @IsString()
  @Column({ type: "varchar", length: 255 })
  email: string;

  @Exclude()
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @NullAble()
  @Column({ type: "text", nullable: true })
  accessToken?: string;

  @Exclude()
  @ApiPropertyOptional()
  @IsOptional()
  @IsObject()
  @NullAble()
  @Column({ type: "jsonb", nullable: true })
  profileData?: Record<string, unknown>;

  @ApiPropertyOptional()
  @IsOptional()
  @IsDate()
  @Type(() => Date)
  @NullAble()
  @Column({ type: "timestamptz", nullable: true })
  expiresAt?: Date;

  @ApiProperty()
  @IsUUID()
  @Column({ type: "uuid" })
  userId: string;

  @ManyToOne(() => UserEntity, { nullable: false, onDelete: "CASCADE" })
  @JoinColumn({ name: "userId" })
  user: UserEntity;
}
