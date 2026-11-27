import { BaseEntity } from "@config/entity/base-entity";
import { Column, Entity, JoinColumn, ManyToOne, Unique } from "typeorm";
import { QuestionEntity } from "./question.entity";

/**
 * Cache giải thích AI của một câu hỏi theo ngôn ngữ (H3). `ma` = "<questionId>:<lang>".
 * `sourceHash` băm nội dung câu (đề bài, lựa chọn, đáp án, passage): seed sửa câu thì cache tự cũ.
 */
@Entity("question_explanation")
@Unique(["questionId", "lang"])
export class QuestionExplanationEntity extends BaseEntity {
  @Column({ type: "uuid" })
  questionId: string;

  @ManyToOne(() => QuestionEntity, { nullable: false, onDelete: "CASCADE" })
  @JoinColumn({ name: "questionId" })
  question: QuestionEntity;

  @Column({ type: "varchar", length: 2 })
  lang: string;

  @Column({ type: "text" })
  explanation: string;

  /** true = câu chưa có đáp án, AI tự giải. */
  @Column({ type: "boolean" })
  aiGenerated: boolean;

  @Column({ type: "varchar", length: 64 })
  sourceHash: string;
}
