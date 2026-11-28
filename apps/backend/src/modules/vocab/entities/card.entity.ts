import { BaseEntity } from "@config/entity/base-entity";
import type { Cefr } from "@modules/vocab/common/constant";
import { DeckEntity } from "@modules/vocab/entities/deck.entity";
import { Column, Entity, Index, JoinColumn, ManyToOne } from "typeorm";

/** Một thẻ từ. `ma` = "<ma của deck>:<word viết thường>" nên trong một bộ không trùng từ. */
@Entity("vocab_card")
@Index(["deckId"])
export class CardEntity extends BaseEntity {
  @Column({ type: "uuid" })
  deckId: string;

  @ManyToOne(() => DeckEntity, { onDelete: "CASCADE" })
  @JoinColumn({ name: "deckId" })
  deck: DeckEntity;

  @Column({ type: "varchar", length: 60 })
  word: string;

  @Column({ type: "varchar", length: 80 })
  ipa: string;

  @Column({ type: "varchar", length: 20 })
  pos: string;

  @Column({ type: "varchar", length: 200 })
  meaningVi: string;

  @Column({ type: "text" })
  example: string;

  @Column({ type: "varchar", length: 2 })
  cefr: Cefr;
}
