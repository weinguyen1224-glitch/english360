import { BaseEntity } from "@config/entity/base-entity";
import { Column, Entity, Index } from "typeorm";

/** Một cấu trúc ngữ pháp, nạp từ seed/grammar/*.json (T2). `ma` = "GRAMMAR:<slug>". */
@Entity("grammar")
export class GrammarEntity extends BaseEntity {
  @Index({ unique: true })
  @Column({ type: "varchar", length: 100 })
  slug: string;

  @Column({ type: "varchar", length: 255 })
  title: string;

  /** Nhóm hiển thị, vd "Thì (Tenses)", "Câu điều kiện (Conditionals)". */
  @Column({ type: "varchar", length: 100 })
  group: string;

  /** Thứ tự trong file seed (đã xếp theo nhóm). */
  @Column({ type: "int" })
  position: number;

  @Column({ type: "text" })
  formula: string;

  @Column({ type: "text" })
  usage: string;

  @Column({ type: "jsonb", default: () => "'[]'" })
  examples: string[];

  @Column({ type: "jsonb", default: () => "'[]'" })
  commonMistakes: string[];

  /** 3 câu hỏi gợi ý cho nút "Hỏi AI về cấu trúc này" (chat O5). */
  @Column({ type: "jsonb", default: () => "'[]'" })
  suggestedQuestions: string[];
}
