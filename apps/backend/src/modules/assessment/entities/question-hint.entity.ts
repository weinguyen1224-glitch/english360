import { BaseEntity } from "@config/entity/base-entity";
import { Column, Entity, Unique } from "typeorm";

/**
 * Cache gợi ý AI (H5) theo (câu, mức, ngôn ngữ). `questionId` là câu đề thi (test_question) hoặc
 * câu luyện (practice_question) nên không có FK. `ma` = "<questionId>:<level>:<lang>".
 * `sourceHash` băm nội dung câu: câu bị sửa thì cache tự cũ. Gợi ý chung dự phòng không được cache.
 */
@Entity("question_hint")
@Unique(["questionId", "level", "lang"])
export class QuestionHintEntity extends BaseEntity {
  @Column({ type: "uuid" })
  questionId: string;

  @Column({ type: "smallint" })
  level: number;

  @Column({ type: "varchar", length: 2 })
  lang: string;

  @Column({ type: "text" })
  hint: string;

  @Column({ type: "varchar", length: 64 })
  sourceHash: string;
}
