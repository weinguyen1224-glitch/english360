import {
  CEFR_LEVELS,
  type CefrLevel,
  QUESTION_TYPES,
  type QuestionType,
  TEST_SKILLS,
  type TestSkill,
  TESTS_PAGE_SIZE_MAX,
  type WritingTaskType,
} from "@modules/assessment/common/constant";
import { ApiProperty, ApiPropertyOptional } from "@nestjs/swagger";
import { IsIn, IsInt, IsOptional, Max, Min } from "class-validator";

/** GET /tests?skill=&level=&page=&size= */
export class TestQueryDto {
  @ApiPropertyOptional({ enum: TEST_SKILLS })
  @IsOptional()
  @IsIn(TEST_SKILLS)
  skill?: TestSkill;

  @ApiPropertyOptional({ enum: CEFR_LEVELS })
  @IsOptional()
  @IsIn(CEFR_LEVELS)
  level?: CefrLevel;

  /** Trang, bắt đầu từ 1. */
  @IsOptional()
  @IsInt()
  @Min(1)
  page?: number;

  /** Số đề mỗi trang, mặc định 20, tối đa 50. */
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(TESTS_PAGE_SIZE_MAX)
  size?: number;
}

export class TestSummaryDto {
  id: string;
  /** Định danh đọc được, vd "reading-01". */
  slug: string;
  title: string;
  @ApiProperty({ enum: TEST_SKILLS })
  skill: TestSkill;
  @ApiProperty({ enum: CEFR_LEVELS })
  level: CefrLevel;
  durationMin: number;
  /** Tổng số câu hỏi trong đề. */
  questionCount: number;
}

export class TestPageDto {
  items: TestSummaryDto[];
  total: number;
  page: number;
  size: number;
  totalPages: number;
}

/** Câu hỏi trong đề thi. Không bao giờ có đáp án. */
export class PublicQuestionDto {
  id: string;
  /** Thứ tự trong section, bắt đầu từ 1. */
  position: number;
  @ApiProperty({ enum: QUESTION_TYPES })
  type: QuestionType;
  prompt: string;
  /** Chỉ có ở mcq/matching. */
  options?: string[];
  /** Chỉ có ở essay. */
  @ApiPropertyOptional({ enum: ["task1", "task2"] })
  taskType?: WritingTaskType;
  /** Chỉ có ở speaking: part 1, 2 hoặc 3. */
  part?: number;
  /** Chỉ có ở speaking: số giây chuẩn bị. */
  prepSec?: number;
  /** Chỉ có ở speaking: số giây nói tối đa. */
  speakSec?: number;
}

export class TestSectionDto {
  id: string;
  /** Thứ tự trong đề, bắt đầu từ 1. */
  position: number;
  title: string | null;
  /** Bài đọc (Reading). */
  passage: string | null;
  /** File nghe (Listening). */
  audioUrl: string | null;
  questions: PublicQuestionDto[];
}

export class TestDetailDto {
  id: string;
  slug: string;
  title: string;
  @ApiProperty({ enum: TEST_SKILLS })
  skill: TestSkill;
  @ApiProperty({ enum: CEFR_LEVELS })
  level: CefrLevel;
  durationMin: number;
  sections: TestSectionDto[];
}
