import { BaseEntity } from "@config/entity/base-entity";
import { Column, Entity, Index, JoinColumn, ManyToOne } from "typeorm";
import { ConversationEntity } from "./conversation.entity";

export const CHAT_ROLES = ["user", "assistant"] as const;
export type ChatRole = (typeof CHAT_ROLES)[number];

/** Một tin nhắn trong hội thoại. `ma` = "MSG:<uuid>". */
@Entity("chat_message")
@Index(["conversationId", "createdAt"])
export class ChatMessageEntity extends BaseEntity {
  @Column({ type: "uuid" })
  conversationId: string;

  @ManyToOne(() => ConversationEntity, { nullable: false, onDelete: "CASCADE" })
  @JoinColumn({ name: "conversationId" })
  conversation: ConversationEntity;

  @Column({ type: "varchar", length: 10 })
  role: ChatRole;

  @Column({ type: "text" })
  content: string;
}
