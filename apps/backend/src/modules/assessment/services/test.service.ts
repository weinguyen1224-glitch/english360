import { t } from "@common/i18n/t";
import { TESTS_PAGE_SIZE_DEFAULT } from "@modules/assessment/common/constant";
import type {
  TestDetailDto,
  TestPageDto,
  TestQueryDto,
} from "@modules/assessment/dto/test.dto";
import {
  toTestDetail,
  toTestSummary,
} from "@modules/assessment/mappers/test.mapper";
import { TestRepository } from "@modules/assessment/repositories/test.repository";
import { Injectable, NotFoundException } from "@nestjs/common";

/** Ngân hàng đề (H1): chỉ đọc. Dữ liệu được nạp bằng `bun run seed`. */
@Injectable()
export class TestService {
  constructor(private readonly testRepository: TestRepository) {}

  async list(query: TestQueryDto): Promise<TestPageDto> {
    const page = query.page ?? 1;
    const size = query.size ?? TESTS_PAGE_SIZE_DEFAULT;
    const { rows, total } = await this.testRepository.findPageWithQuestionCount(
      { skill: query.skill, level: query.level },
      page,
      size,
    );
    return {
      items: rows.map((r) => toTestSummary(r.test, r.questionCount)),
      total,
      page,
      size,
      totalPages: Math.ceil(total / size),
    };
  }

  async findDetail(id: string): Promise<TestDetailDto> {
    const test = await this.testRepository.findDetail(id);
    if (!test) {
      throw new NotFoundException(t("errors.assessment.testNotFound", { id }));
    }
    return toTestDetail(test);
  }
}
