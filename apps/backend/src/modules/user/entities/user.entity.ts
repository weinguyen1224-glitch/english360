import { NullAble } from "@common/decorators/custom.decorator";
import { BaseEntity } from "@config/entity/base-entity";
import { OauthEntity } from "@modules/oauth/entities/oauth.entity";
import { Exclude, Type } from "class-transformer";
import {
  IsBoolean,
  IsDate,
  IsEnum,
  IsInt,
  IsOptional,
  IsString,
} from "class-validator";
import { Column, Entity, OneToMany } from "typeorm";
import { Tier, VaiTro } from "../common/constant";

@Entity("user")
export class UserEntity extends BaseEntity {
  @IsString()
  @IsOptional()
  @Column({ type: "varchar", length: 255, nullable: true, unique: true })
  @NullAble()
  username: string;
  @IsString()
  @IsOptional()
  @Exclude({ toPlainOnly: true })
  @Column({ type: "varchar", length: 255, nullable: true })
  @NullAble()
  password: string;
  @IsString()
  @Column({ type: "varchar", length: 255 })
  hoTen: string;
  @IsString()
  @Column({ type: "varchar", length: 255, nullable: true })
  @NullAble()
  @IsOptional()
  soDienThoai?: string;
  @IsDate()
  @Column({ type: "date", nullable: true })
  @NullAble()
  @Type(() => Date)
  @IsOptional()
  ngaySinh?: Date;
  @IsEnum(VaiTro)
  @Column({ type: "enum", enum: VaiTro })
  vaiTro: VaiTro;
  @IsString()
  @IsOptional()
  @Column({ type: "varchar", length: 255, nullable: true })
  @NullAble()
  avatarUrl?: string;
  @IsString()
  @IsOptional()
  @Column({ type: "varchar", length: 255, nullable: true })
  @NullAble()
  diaChi?: string;
  @IsString()
  @IsOptional()
  @Column({ type: "varchar", length: 255, nullable: true, unique: true })
  @NullAble()
  email?: string;
  @IsBoolean()
  @Column({ type: "boolean", default: true })
  active?: boolean;

  @IsString()
  @IsOptional()
  @Column({ type: "text", nullable: true })
  @NullAble()
  bio?: string;

  @IsEnum(Tier)
  @Column({
    type: "enum",
    enum: Tier,
    default: Tier.AI_BEGINNER,
  })
  tier: Tier;

  @IsInt()
  @Column({ type: "int", default: 0 })
  soNgayLienTuc: number;

  @IsDate()
  @IsOptional()
  @Column({ type: "timestamptz", nullable: true })
  @NullAble()
  @Type(() => Date)
  ngayHoatDongCuoi?: Date;

  @OneToMany(() => OauthEntity, (oauth) => oauth.user)
  oauths: OauthEntity[];
}

