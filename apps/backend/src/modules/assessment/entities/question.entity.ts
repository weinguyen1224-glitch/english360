import { BaseEntity } from "@config/entity/base-entity";
import {
  QUESTION_TYPES,
  type QuestionType,
  type WritingTaskType,
} from "@modules/assessment/common/constant";
import { Exclude } from "class-transformer";
import { Column, Entity, JoinColumn, ManyToOne, Unique } from "typeorm";
import { SectionEntity } from "./section.entity";

@Entity("test_question")
@Unique(["sectionId", "position"])
export class QuestionEntity extends BaseEntity {
  @Column({ type: "uuid" })
  sectionId: string;

  @ManyToOne(() => SectionEntity, (s) => s.questions, {
    nullable: false,
    onDelete: "CASCADE",
  })
  @JoinColumn({ name: "sectionId" })
  section: SectionEntity;

  /** Thứ tự trong section, bắt đầu từ 1. */
  @Column({ type: "int" })
  position: number;

  @Column({
    type: "enum",
    enum: QUESTION_TYPES,
    enumName: "question_type_enum",
  })
  type: QuestionType;

  @Column({ type: "text" })
  prompt: string;

  @Column({ type: "jsonb", nullable: true })
  options: string[] | null;

  /** Các đáp án được chấp nhận; null = chưa có đáp án. Không bao giờ trả ra API đề thi. */
  @Exclude({ toPlainOnly: true })
  @Column({ type: "jsonb", nullable: true })
  answer: string[] | null;

  @Column({ type: "jsonb", default: () => "'[]'" })
  tags: string[];

  @Column({ type: "varchar", length: 10, nullable: true })
  taskType: WritingTaskType | null;

  @Column({ type: "smallint", nullable: true })
  part: number | null;

  @Column({ type: "int", nullable: true })
  prepSec: number | null;

  @Column({ type: "int", nullable: true })
  speakSec: number | null;
}
