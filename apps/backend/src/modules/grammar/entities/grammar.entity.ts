import { BaseEntity } from "@config/entity/base-entity";
import { Column, Entity } from "typeorm";

/** Cấu trúc ngữ pháp, nạp từ seed/grammar/*.json. `ma` = "seed:<slug>". */
@Entity("grammar")
export class GrammarEntity extends BaseEntity {
  @Column({ type: "varchar", length: 80, unique: true })
  slug: string;

  @Column({ type: "varchar", length: 200 })
  title: string;

  @Column({ type: "varchar", length: 100 })
  group: string;

  @Column({ type: "text" })
  formula: string;

  @Column({ type: "text" })
  usage: string;

  @Column({ type: "jsonb", default: () => "'[]'" })
  examples: string[];

  @Column({ type: "jsonb", default: () => "'[]'" })
  commonMistakes: string[];

  @Column({ type: "jsonb", default: () => "'[]'" })
  suggestedQuestions: string[];
}
