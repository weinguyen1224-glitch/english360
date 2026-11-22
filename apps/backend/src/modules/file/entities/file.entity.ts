import { AutoGenerateCode } from "@common/decorators/auto-generate-code.decorator";
import { NullAble } from "@common/decorators/custom.decorator";
import { BaseEntity } from "@config/entity/base-entity";
import { UserEntity } from "@modules/user/entities/user.entity";
import { ApiProperty, ApiPropertyOptional } from "@nestjs/swagger";
import {
  IsEnum,
  IsNumber,
  IsObject,
  IsOptional,
  IsString,
  IsUUID,
} from "class-validator";
import { Column, Entity, JoinColumn, ManyToOne } from "typeorm";
import type { MetaData } from "../common/constant";
import { FileType } from "../common/constant";

@Entity("file")
@AutoGenerateCode("FILE")
export class FileEntity extends BaseEntity {
  @IsString()
  @Column({ type: "varchar", length: 255 })
  originalName: string;

  @IsString()
  @Column({ type: "varchar", length: 255 })
  filename: string;
  @IsString()
  @IsOptional()
  @Column({ type: "varchar", length: 500, nullable: true })
  @NullAble()
  path?: string;
  @IsOptional()
  @IsString()
  @Column({ type: "varchar", length: 1000, nullable: true })
  @NullAble()
  url?: string;

  @IsString()
  @Column({ type: "varchar", length: 100 })
  mimetype: string;

  @IsNumber()
  @Column({ type: "bigint" })
  size: number;

  @ApiProperty({
    description: "Loại file",
    enum: FileType,
    example: FileType.DOCUMENT,
  })
  @IsEnum(FileType)
  @Column({ type: "enum", enum: FileType })
  type?: FileType;

  @IsOptional()
  @ApiPropertyOptional({ description: "Phần mở rộng", example: "pdf" })
  @IsString()
  @Column({ type: "varchar", length: 20, nullable: true })
  @NullAble()
  extension?: string;

  @ApiPropertyOptional({ description: "Mã định danh người upload" })
  @IsOptional()
  @IsUUID()
  @Column({ type: "uuid", nullable: true })
  @NullAble()
  uploadedById?: string;

  @ApiPropertyOptional({ description: "Module liên quan" })
  @IsOptional()
  @IsString()
  @Column({ type: "varchar", length: 100, nullable: true })
  @NullAble()
  module?: string;
  @IsOptional()
  @IsObject()
  @Column({ type: "json", nullable: true })
  @NullAble()
  metadata?: MetaData;

  @ManyToOne(() => UserEntity, { nullable: true, onDelete: "SET NULL" })
  @JoinColumn({ name: "uploadedById" })
  uploadedBy: UserEntity;
}
