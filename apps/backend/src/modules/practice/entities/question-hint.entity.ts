import { BaseEntity } from "@config/entity/base-entity";
import { Column, Entity, Unique } from "typeorm";

/** Câu thuộc bảng nào: test_question (bài thi) hay practice_question (luyện quiz). */
export const HINT_KINDS = ["test", "practice"] as const;
export type HintKind = (typeof HINT_KINDS)[number];

/**
 * Cache gợi ý (H5) theo (loại câu, câu, mức, ngôn ngữ). `ma` = "<kind>:<questionId>:<level>:<lang>".
 * Không có khoá ngoại vì questionId trỏ tới một trong hai bảng; `sourceHash` đổi thì sinh lại.
 */
@Entity("question_hint")
@Unique(["kind", "questionId", "level", "lang"])
export class QuestionHintEntity extends BaseEntity {
  @Column({ type: "varchar", length: 10 })
  kind: HintKind;

  @Column({ type: "uuid" })
  questionId: string;

  @Column({ type: "smallint" })
  level: number;

  @Column({ type: "varchar", length: 2 })
  lang: string;

  @Column({ type: "text" })
  hint: string;

  /** true = gợi ý soạn sẵn (AI lỗi hoặc lộ đáp án). */
  @Column({ type: "boolean", default: false })
  fallback: boolean;

  @Column({ type: "varchar", length: 64 })
  sourceHash: string;
}
