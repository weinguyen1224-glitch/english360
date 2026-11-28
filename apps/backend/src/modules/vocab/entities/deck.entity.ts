import { BaseEntity } from "@config/entity/base-entity";
import { UserEntity } from "@modules/user/entities/user.entity";
import { Column, Entity, Index, JoinColumn, ManyToOne } from "typeorm";

/**
 * Bộ thẻ. ownerId null = bộ dùng chung (seed, `ma` = "seed:<slug>"); có ownerId = bộ AI sinh cho
 * người đó (`ma` = "user:<uuid>").
 */
@Entity("vocab_deck")
@Index(["ownerId"])
export class DeckEntity extends BaseEntity {
  @Column({ type: "varchar", length: 120, unique: true })
  slug: string;

  @Column({ type: "varchar", length: 120 })
  title: string;

  @Column({ type: "varchar", length: 60 })
  topic: string;

  @Column({ type: "text", nullable: true })
  description: string | null;

  @Column({ type: "uuid", nullable: true })
  ownerId: string | null;

  @ManyToOne(() => UserEntity, { nullable: true, onDelete: "CASCADE" })
  @JoinColumn({ name: "ownerId" })
  owner: UserEntity | null;
}
