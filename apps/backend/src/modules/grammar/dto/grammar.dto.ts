import { IsOptional, IsString, MaxLength } from "class-validator";

/** GET /grammar?q=&group= */
export class GrammarQueryDto {
  /** Từ khóa, tìm không dấu, không phân biệt hoa thường, cả tiếng Việt lẫn tiếng Anh. */
  @IsOptional()
  @IsString()
  @MaxLength(100)
  q?: string;

  /** Lọc đúng tên nhóm như trong kết quả, vd "Thì (Tenses)", "Câu điều kiện (Conditionals)". */
  @IsOptional()
  @IsString()
  @MaxLength(50)
  group?: string;
}

/** Một dòng trong danh sách tra cứu. */
export class GrammarSummaryDto {
  /** Định danh dùng cho GET /grammar/:slug, vd "present-perfect". */
  slug: string;
  title: string;
  group: string;
}

/** Chi tiết một cấu trúc ngữ pháp. */
export class GrammarDetailDto extends GrammarSummaryDto {
  formula: string;
  usage: string;
  examples: string[];
  commonMistakes: string[];
  /** 3 câu hỏi gợi ý cho nút "Hỏi AI về cấu trúc này" (chat O5). */
  suggestedQuestions: string[];
}
