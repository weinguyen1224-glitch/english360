import { BaseEntity } from "@config/entity/base-entity";
import { Column, Entity, JoinColumn, ManyToOne, Unique } from "typeorm";
import { AttemptEntity } from "./attempt.entity";
import { QuestionEntity } from "./question.entity";

/** Kết quả chấm AI lưu kèm câu essay/speaking, hoặc lỗi nếu bài không chấm được. */
export type AnswerGrading = Record<string, unknown>;

/** Câu trả lời của một câu hỏi trong một attempt. `ma` = "<attemptId>:<questionId>". */
@Entity("attempt_answer")
@Unique(["attemptId", "questionId"])
export class AttemptAnswerEntity extends BaseEntity {
  @Column({ type: "uuid" })
  attemptId: string;

  @ManyToOne(() => AttemptEntity, (a) => a.answers, {
    nullable: false,
    onDelete: "CASCADE",
  })
  @JoinColumn({ name: "attemptId" })
  attempt: AttemptEntity;

  @Column({ type: "uuid" })
  questionId: string;

  @ManyToOne(() => QuestionEntity, { nullable: false, onDelete: "CASCADE" })
  @JoinColumn({ name: "questionId" })
  question: QuestionEntity;

  /** null = chưa trả lời (dòng được tạo lúc nộp bài để thống kê tính là sai). Speaking lưu transcript. */
  @Column({ type: "text", nullable: true })
  value: string | null;

  /** Chỉ có sau khi nộp, với câu khách quan đã có đáp án. */
  @Column({ type: "boolean", nullable: true })
  correct: boolean | null;

  @Column({ type: "jsonb", nullable: true })
  grading: AnswerGrading | null;

  /** Mức gợi ý cao nhất đã dùng cho câu này (H5): 1 | 2; null = chưa dùng. */
  @Column({ type: "smallint", nullable: true })
  hintLevel: number | null;
}
