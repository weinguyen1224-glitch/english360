import { BaseRepository } from "@common/repositories/base-repository";
import type { CefrLevel, TestSkill } from "@modules/assessment/common/constant";
import { QuestionEntity } from "@modules/assessment/entities/question.entity";
import { SectionEntity } from "@modules/assessment/entities/section.entity";
import { TestEntity } from "@modules/assessment/entities/test.entity";
import { Injectable } from "@nestjs/common";
import { InjectRepository } from "@nestjs/typeorm";
import { DataSource, Repository } from "typeorm";

export interface TestFilter {
  skill?: TestSkill;
  level?: CefrLevel;
}

export interface TestWithCount {
  test: TestEntity;
  questionCount: number;
}

@Injectable()
export class TestRepository extends BaseRepository<TestEntity> {
  constructor(
    @InjectRepository(TestEntity)
    protected readonly testRepository: Repository<TestEntity>,
    protected readonly dataSource: DataSource,
  ) {
    super(testRepository, dataSource);
  }

  /** Một trang đề, sắp theo slug, kèm số câu hỏi (chỉ đếm section/câu chưa bị xoá mềm). */
  async findPageWithQuestionCount(
    filter: TestFilter,
    page: number,
    size: number,
  ): Promise<{ rows: TestWithCount[]; total: number }> {
    const qb = this.testRepository.createQueryBuilder("t");
    if (filter.skill) qb.andWhere("t.skill = :skill", { skill: filter.skill });
    if (filter.level) qb.andWhere("t.level = :level", { level: filter.level });

    const total = await qb.getCount();
    const { entities, raw } = await qb
      .addSelect(
        (sub) =>
          sub
            .select("COUNT(q.id)")
            .from(QuestionEntity, "q")
            .innerJoin(SectionEntity, "s", "s.id = q.sectionId")
            .where("s.testId = t.id")
            .andWhere("s.deletedAt IS NULL")
            .andWhere("q.deletedAt IS NULL"),
        "question_count",
      )
      .orderBy("t.slug", "ASC")
      .offset((page - 1) * size)
      .limit(size)
      .getRawAndEntities<{ question_count: string }>();

    return {
      rows: entities.map((test, i) => ({
        test,
        questionCount: Number(raw[i]?.question_count ?? 0),
      })),
      total,
    };
  }

  /** Đề kèm section và câu hỏi; bản ghi đã xoá mềm bị TypeORM loại ra. */
  findDetail(id: string): Promise<TestEntity | null> {
    return this.testRepository.findOne({
      where: { id },
      relations: { sections: { questions: true } },
    });
  }

  /** Như findDetail nhưng gồm cả đề, section và câu đã xoá mềm: dùng để xem lại bài đã nộp. */
  findDetailWithRetired(id: string): Promise<TestEntity | null> {
    return this.testRepository.findOne({
      where: { id },
      relations: { sections: { questions: true } },
      withDeleted: true,
    });
  }
}
