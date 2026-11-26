import { BaseEntity } from "@config/entity/base-entity";
import {
  CEFR_LEVELS,
  type CefrLevel,
  TEST_SKILLS,
  type TestSkill,
} from "@modules/assessment/common/constant";
import { Column, Entity, Index, OneToMany } from "typeorm";
import { SectionEntity } from "./section.entity";

/** Một đề thi (H1). Dữ liệu nạp từ seed/tests/*.json, khoá tự nhiên là slug. */
@Entity("test")
export class TestEntity extends BaseEntity {
  @Index({ unique: true })
  @Column({ type: "varchar", length: 100 })
  slug: string;

  @Column({ type: "varchar", length: 255 })
  title: string;

  @Index()
  @Column({ type: "enum", enum: TEST_SKILLS })
  skill: TestSkill;

  @Index()
  @Column({ type: "enum", enum: CEFR_LEVELS, enumName: "cefr_level_enum" })
  level: CefrLevel;

  @Column({ type: "int" })
  durationMin: number;

  @OneToMany(() => SectionEntity, (s) => s.test)
  sections: SectionEntity[];
}
