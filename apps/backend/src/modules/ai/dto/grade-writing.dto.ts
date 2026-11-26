import { Type } from "class-transformer";
import {
  ArrayMaxSize,
  ArrayMinSize,
  ArrayUnique,
  IsArray,
  IsIn,
  IsNumber,
  IsString,
  Max,
  MaxLength,
  Min,
  ValidateNested,
} from "class-validator";
import type { ExplainLang } from "../common/prompt";
import {
  WRITING_CRITERIA,
  type WritingCriterion,
  type WritingTask,
} from "../common/rubric/ielts-writing";

export class GradeWritingDto {
  @IsIn(["task1", "task2"])
  taskType: WritingTask;

  @IsString()
  @MaxLength(2000)
  prompt: string;

  /** 50–1000 từ, kiểm tra trong service để trả lỗi i18n. */
  @IsString()
  @MaxLength(10000)
  essay: string;

  @IsIn(["vi", "en"])
  explainLang: ExplainLang;
}

export class CriterionDto {
  @IsIn(WRITING_CRITERIA)
  name: WritingCriterion;

  @IsNumber()
  @Min(0)
  @Max(9)
  band: number;

  @IsString()
  comment: string;
}

export class LlmWritingErrorDto {
  @IsString()
  quote: string;

  @IsString()
  type: string;

  @IsString()
  fix: string;

  @IsString()
  explanation: string;
}

/** Schema output của LLM (validate trong LlmService.generateJson). */
export class LlmWritingGradeDto {
  @IsArray()
  @ArrayMinSize(4)
  @ArrayMaxSize(4)
  @ArrayUnique((c: CriterionDto) => c.name)
  @ValidateNested({ each: true })
  @Type(() => CriterionDto)
  criteria: CriterionDto[];

  @IsArray()
  @ArrayMaxSize(30)
  @ValidateNested({ each: true })
  @Type(() => LlmWritingErrorDto)
  errors: LlmWritingErrorDto[];

  @IsString()
  improvedVersion: string;
}

export class WritingErrorDto extends LlmWritingErrorDto {
  /** Offset ký tự trong `essay` gốc, [start, end). */
  start: number;
  end: number;
}

export class WritingGradeResponseDto {
  overall: number;
  criteria: CriterionDto[];
  errors: WritingErrorDto[];
  improvedVersion: string;
}
