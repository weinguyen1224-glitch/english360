import { BaseEntity } from "@config/entity/base-entity";
import { UserEntity } from "@modules/user/entities/user.entity";
import { CardEntity } from "@modules/vocab/entities/card.entity";
import { Column, Entity, Index, JoinColumn, ManyToOne, Unique } from "typeorm";

/** Trạng thái SM-2 của một thẻ với một người dùng. Chưa có dòng = thẻ mới. `ma` = "<userId>:<cardId>". */
@Entity("vocab_card_review")
@Unique(["userId", "cardId"])
@Index(["userId", "nextReviewAt"])
export class CardReviewEntity extends BaseEntity {
  @Column({ type: "uuid" })
  userId: string;

  @ManyToOne(() => UserEntity, { onDelete: "CASCADE" })
  @JoinColumn({ name: "userId" })
  user: UserEntity;

  @Column({ type: "uuid" })
  cardId: string;

  @ManyToOne(() => CardEntity, { onDelete: "CASCADE" })
  @JoinColumn({ name: "cardId" })
  card: CardEntity;

  @Column({ type: "int", default: 0 })
  repetitions: number;

  /** Số ngày tới lần ôn kế tiếp. */
  @Column({ type: "int", default: 0 })
  interval: number;

  @Column({ type: "real", default: 2.5 })
  easiness: number;

  @Column({ type: "timestamptz" })
  nextReviewAt: Date;
}
