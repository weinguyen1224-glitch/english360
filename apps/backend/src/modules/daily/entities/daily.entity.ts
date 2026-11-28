import { BaseEntity } from "@config/entity/base-entity";
import type {
  DailyCardDto,
  DailyQuestionDto,
} from "@modules/daily/dto/daily.dto";
import { UserEntity } from "@modules/user/entities/user.entity";
import { Column, Entity, JoinColumn, ManyToOne, Unique } from "typeorm";

/**
 * Bài học của một người trong một ngày (giờ VN). `ma` = "<userId>:<date>".
 * Lưu bản chụp thẻ + câu lúc chọn để cả ngày trả đúng bộ cũ.
 * `streak` chỉ có nghĩa khi done = true: chuỗi ngày liên tiếp tính tới ngày này.
 */
@Entity("daily_lesson")
@Unique(["userId", "date"])
export class DailyEntity extends BaseEntity {
  @Column({ type: "uuid" })
  userId: string;

  @ManyToOne(() => UserEntity, { onDelete: "CASCADE" })
  @JoinColumn({ name: "userId" })
  user: UserEntity;

  /** YYYY-MM-DD theo giờ VN. */
  @Column({ type: "date" })
  date: string;

  @Column({ type: "jsonb" })
  words: DailyCardDto[];

  @Column({ type: "jsonb" })
  questions: DailyQuestionDto[];

  @Column({ type: "boolean", default: false })
  done: boolean;

  @Column({ type: "int", default: 0 })
  streak: number;
}
