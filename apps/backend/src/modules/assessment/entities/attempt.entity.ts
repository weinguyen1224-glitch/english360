import { BaseEntity } from "@config/entity/base-entity";
import {
  ATTEMPT_STATUSES,
  type AttemptStatus,
  CEFR_LEVELS,
  type CefrLevel,
} from "@modules/assessment/common/constant";
import { UserEntity } from "@modules/user/entities/user.entity";
import {
  Column,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  OneToMany,
} from "typeorm";
import { AttemptAnswerEntity } from "./attempt-answer.entity";
import { TestEntity } from "./test.entity";

/** Một lần làm đề của người dùng (H2). `ma` = "ATT:<uuid>". */
@Entity("attempt")
@Index(["userId", "status"])
/** Mỗi người chỉ có một bài đang làm dở với mỗi đề (chặn bấm "bắt đầu" 2 lần). */
@Index(["userId", "testId"], {
  unique: true,
  where: `"status" = 'in_progress' AND "deletedAt" IS NULL`,
})
export class AttemptEntity extends BaseEntity {
  @Column({ type: "uuid" })
  userId: string;

  @ManyToOne(() => UserEntity, { nullable: false, onDelete: "CASCADE" })
  @JoinColumn({ name: "userId" })
  user: UserEntity;

  @Column({ type: "uuid" })
  testId: string;

  @ManyToOne(() => TestEntity, { nullable: false, onDelete: "CASCADE" })
  @JoinColumn({ name: "testId" })
  test: TestEntity;

  @Column({
    type: "enum",
    enum: ATTEMPT_STATUSES,
    default: "in_progress",
  })
  status: AttemptStatus;

  @Column({ type: "timestamptz" })
  startedAt: Date;

  /** startedAt + durationMin của đề. */
  @Column({ type: "timestamptz" })
  deadlineAt: Date;

  @Column({ type: "timestamptz", nullable: true })
  submittedAt: Date | null;

  /** Số câu đúng (chỉ Reading/Listening). */
  @Column({ type: "int", nullable: true })
  raw: number | null;

  /** Số câu được chấm, không tính câu chưa có đáp án (chỉ Reading/Listening). */
  @Column({ type: "int", nullable: true })
  total: number | null;

  @Column({ type: "real", nullable: true })
  band: number | null;

  @Column({
    type: "enum",
    enum: CEFR_LEVELS,
    enumName: "cefr_level_enum",
    nullable: true,
  })
  cefr: CefrLevel | null;

  @OneToMany(() => AttemptAnswerEntity, (a) => a.attempt)
  answers: AttemptAnswerEntity[];
}
