import { BaseEntity } from "@config/entity/base-entity";
import {
  PRACTICE_SOURCES,
  type PracticeSource,
} from "@modules/practice/common/constant";
import { UserEntity } from "@modules/user/entities/user.entity";
import {
  Column,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  OneToMany,
} from "typeorm";
import { PracticeItemEntity } from "./practice-item.entity";

/** Một phiên luyện quiz. `ma` = "PS:<uuid>". */
@Entity("practice_session")
@Index(["userId", "startedAt"])
export class PracticeSessionEntity extends BaseEntity {
  @Column({ type: "uuid" })
  userId: string;

  @ManyToOne(() => UserEntity, { nullable: false, onDelete: "CASCADE" })
  @JoinColumn({ name: "userId" })
  user: UserEntity;

  @Column({ type: "enum", enum: PRACTICE_SOURCES })
  source: PracticeSource;

  @Column({ type: "varchar", length: 60, nullable: true })
  topic: string | null;

  /** null = không giới hạn thời gian. */
  @Column({ type: "int", nullable: true })
  secondsPerQuestion: number | null;

  @Column({ type: "varchar", length: 2 })
  explainLang: string;

  /** Các tag yếu được nhắm tới (nguồn weak). */
  @Column({ type: "jsonb", default: () => "'[]'" })
  focusTags: string[];

  /** Phiên gốc nếu đây là phiên "luyện lại câu sai". */
  @Column({ type: "uuid", nullable: true })
  retryOfId: string | null;

  @Column({ type: "timestamptz" })
  startedAt: Date;

  /** Lúc trả lời xong câu cuối cùng. */
  @Column({ type: "timestamptz", nullable: true })
  finishedAt: Date | null;

  @OneToMany(() => PracticeItemEntity, (i) => i.session)
  items: PracticeItemEntity[];
}
