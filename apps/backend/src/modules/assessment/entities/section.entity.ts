import { BaseEntity } from "@config/entity/base-entity";
import {
  Column,
  Entity,
  JoinColumn,
  ManyToOne,
  OneToMany,
  Unique,
} from "typeorm";
import { QuestionEntity } from "./question.entity";
import { TestEntity } from "./test.entity";

/** Một phần của đề: passage (Reading) hoặc audio (Listening) cùng các câu hỏi. */
@Entity("test_section")
@Unique(["testId", "position"])
export class SectionEntity extends BaseEntity {
  @Column({ type: "uuid" })
  testId: string;

  @ManyToOne(() => TestEntity, (t) => t.sections, {
    nullable: false,
    onDelete: "CASCADE",
  })
  @JoinColumn({ name: "testId" })
  test: TestEntity;

  /** Thứ tự trong đề, bắt đầu từ 1. */
  @Column({ type: "int" })
  position: number;

  @Column({ type: "varchar", length: 255, nullable: true })
  title: string | null;

  @Column({ type: "text", nullable: true })
  passage: string | null;

  @Column({ type: "varchar", length: 1000, nullable: true })
  audioUrl: string | null;

  @OneToMany(() => QuestionEntity, (q) => q.section)
  questions: QuestionEntity[];
}
