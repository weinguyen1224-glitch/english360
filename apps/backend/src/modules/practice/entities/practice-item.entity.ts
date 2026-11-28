import { BaseEntity } from "@config/entity/base-entity";
import { Column, Entity, JoinColumn, ManyToOne, Unique } from "typeorm";
import { PracticeQuestionEntity } from "./practice-question.entity";
import { PracticeSessionEntity } from "./practice-session.entity";

/** Một câu trong phiên luyện. `ma` = "<sessionId>:<position>". */
@Entity("practice_item")
@Unique(["sessionId", "position"])
@Unique(["sessionId", "questionId"])
export class PracticeItemEntity extends BaseEntity {
  @Column({ type: "uuid" })
  sessionId: string;

  @ManyToOne(() => PracticeSessionEntity, (s) => s.items, {
    nullable: false,
    onDelete: "CASCADE",
  })
  @JoinColumn({ name: "sessionId" })
  session: PracticeSessionEntity;

  @Column({ type: "uuid" })
  questionId: string;

  @ManyToOne(() => PracticeQuestionEntity, {
    nullable: false,
    onDelete: "CASCADE",
  })
  @JoinColumn({ name: "questionId" })
  question: PracticeQuestionEntity;

  /** Thứ tự trong phiên, bắt đầu từ 1. */
  @Column({ type: "int" })
  position: number;

  @Column({ type: "text", nullable: true })
  value: string | null;

  /** null = chưa trả lời. */
  @Column({ type: "boolean", nullable: true })
  correct: boolean | null;

  /** Trả lời sau khi hết giờ, hoặc bị bỏ qua khi đã hết giờ: tính sai. */
  @Column({ type: "boolean", default: false })
  timedOut: boolean;

  @Column({ type: "timestamptz", nullable: true })
  answeredAt: Date | null;

  /** Mức gợi ý cao nhất đã dùng cho câu này (H5): 1 | 2; null = chưa dùng. */
  @Column({ type: "smallint", nullable: true })
  hintLevel: number | null;
}
