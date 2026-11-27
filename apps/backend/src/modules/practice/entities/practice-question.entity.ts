import { BaseEntity } from "@config/entity/base-entity";
import {
  PRACTICE_ORIGINS,
  type PracticeOrigin,
  type PracticeQuestionType,
} from "@modules/practice/common/constant";
import { UserEntity } from "@modules/user/entities/user.entity";
import { Column, Entity, Index, JoinColumn, ManyToOne } from "typeorm";

/** Lời giải thích đã sinh, theo ngôn ngữ ("vi" | "en"). */
export type PracticeExplanations = Partial<Record<string, string>>;

/**
 * Một câu luyện quiz tự đứng được (không passage). `ma`: "bank:<slug>:s<i>:q<j>" với câu seed,
 * "ai:<uuid>" với câu AI sinh. Đáp án không bao giờ trả ra trước khi người dùng trả lời.
 */
@Entity("practice_question")
@Index(["origin"])
export class PracticeQuestionEntity extends BaseEntity {
  @Column({ type: "enum", enum: PRACTICE_ORIGINS })
  origin: PracticeOrigin;

  @Column({ type: "varchar", length: 10 })
  type: PracticeQuestionType;

  @Column({ type: "text" })
  prompt: string;

  @Column({ type: "jsonb", nullable: true })
  options: string[] | null;

  /** Các đáp án được chấp nhận. */
  @Column({ type: "jsonb" })
  answer: string[];

  @Column({ type: "jsonb", default: () => "'[]'" })
  tags: string[];

  @Column({ type: "jsonb", default: () => "'{}'" })
  explanations: PracticeExplanations;

  /** Băm nội dung câu seed: đổi nội dung thì xoá lời giải thích cũ. */
  @Column({ type: "varchar", length: 64, nullable: true })
  contentHash: string | null;

  /** Chủ đề người dùng nhập khi sinh bằng AI. */
  @Column({ type: "varchar", length: 60, nullable: true })
  topic: string | null;

  @Column({ type: "uuid", nullable: true })
  createdById: string | null;

  @ManyToOne(() => UserEntity, { nullable: true, onDelete: "SET NULL" })
  @JoinColumn({ name: "createdById" })
  createdBy: UserEntity | null;
}
