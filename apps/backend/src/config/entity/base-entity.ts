import {
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  UpdateDateColumn,
  DeleteDateColumn,
} from "typeorm";
import { ApiProperty, ApiPropertyOptional } from "@nestjs/swagger";
import { IsOptional, IsString, IsDate, IsInt } from "class-validator";
import { BaseEntityInterface } from "@common/interfaces/base-entity.interface";

export abstract class BaseEntity implements BaseEntityInterface {
  @ApiProperty({ description: "ID", example: 1 })
  @PrimaryGeneratedColumn("uuid")
  id: string;
  @ApiProperty({ description: "Mã định danh", example: "MA001" })
  @IsString()
  @Column({ type: "varchar", length: 255, unique: true })
  ma: string;
  @ApiProperty({ description: "STT", example: 1 })
  @IsInt()
  @IsOptional()
  @Column({ type: "int", nullable: true })
  stt: number;
  @ApiPropertyOptional({ description: "Ngày tạo" })
  @IsOptional()
  @IsDate()
  @CreateDateColumn({ type: "timestamp" })
  createdAt: Date;
  @ApiPropertyOptional({ description: "Ngày cập nhật" })
  @IsOptional()
  @IsDate()
  @UpdateDateColumn({ type: "timestamp" })
  updatedAt: Date;
  @ApiPropertyOptional({ description: "ngày xoá" })
  @IsOptional()
  @DeleteDateColumn({ name: "deletedAt", nullable: true })
  deletedAt: Date;
}
