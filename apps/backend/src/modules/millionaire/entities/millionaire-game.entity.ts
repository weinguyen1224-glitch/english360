import { BaseEntity } from "@config/entity/base-entity";
import type { GameStatus, Lifeline } from "@modules/millionaire/common/game";
import { UserEntity } from "@modules/user/entities/user.entity";
import { Column, Entity, Index, JoinColumn, ManyToOne } from "typeorm";

/**
 * Một lượt "Ai là triệu phú" (D7). `questionIds` = id câu trong seed/millionaire/questions.json,
 * 15 câu theo độ khó 1..15. `index` = câu đang chơi (0-based). `ma` = "MG:<uuid>".
 */
@Entity("millionaire_game")
@Index(["userId", "createdAt"])
export class MillionaireGameEntity extends BaseEntity {
  @Column({ type: "uuid" })
  userId: string;

  @ManyToOne(() => UserEntity, { nullable: false, onDelete: "CASCADE" })
  @JoinColumn({ name: "userId" })
  user: UserEntity;

  @Column({ type: "jsonb" })
  questionIds: string[];

  @Column({ type: "int", default: 0 })
  index: number;

  @Column({ type: "varchar", length: 10, default: "playing" })
  status: GameStatus;

  @Column({ type: "jsonb", default: () => "'[]'" })
  lifelinesUsed: Lifeline[];

  /** Phương án bị 50:50 bỏ ở câu hiện tại (để "hỏi khán giả" sau đó cho 0%). */
  @Column({ type: "jsonb", default: () => "'[]'" })
  removed: number[];

  @Column({ type: "int", default: 0 })
  prize: number;
}
