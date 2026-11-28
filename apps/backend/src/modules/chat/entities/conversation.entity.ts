import { BaseEntity } from "@config/entity/base-entity";
import { UserEntity } from "@modules/user/entities/user.entity";
import { Column, Entity, Index, JoinColumn, ManyToOne } from "typeorm";

/** Hội thoại với AI tutor (O5a). `ma` = "CONV:<uuid>". */
@Entity("chat_conversation")
@Index(["userId", "updatedAt"])
export class ConversationEntity extends BaseEntity {
  @Column({ type: "uuid" })
  userId: string;

  @ManyToOne(() => UserEntity, { nullable: false, onDelete: "CASCADE" })
  @JoinColumn({ name: "userId" })
  user: UserEntity;

  /** null cho tới khi có tin nhắn đầu (lấy 60 ký tự đầu). */
  @Column({ type: "varchar", length: 60, nullable: true })
  title: string | null;
}
