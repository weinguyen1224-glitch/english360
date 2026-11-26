import { IsInt, IsOptional, Max, Min } from "class-validator";

export const DAILY_DEFAULT_COUNT = 5;
export const DAILY_MAX_COUNT = 20;

/** GET /daily/today?words=&questions= (x, y lấy từ màn Cài đặt T6, lưu trên máy). */
export class DailyQueryDto {
  /** Số từ mới tối đa (x), mặc định 5. Có thể trả ít hơn nếu không đủ từ. */
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(DAILY_MAX_COUNT)
  words?: number;

  /** Số câu luyện tối đa (y), mặc định 5. Có thể trả ít hơn nếu không đủ câu. */
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(DAILY_MAX_COUNT)
  questions?: number;
}

/** Thẻ từ vựng, cùng format Card của module vocab (O1). */
export class DailyCardDto {
  id: string;
  word: string;
  ipa: string;
  /** Từ loại: noun, verb, adjective, ... */
  pos: string;
  meaningVi: string;
  example: string;
  cefr: "A1" | "A2" | "B1" | "B2" | "C1" | "C2";
}

export type DailyQuestionType = "mcq" | "fill" | "tfng" | "matching";

/** Câu luyện. Đây là bài luyện nên kèm đáp án để mobile chấm và giải thích ngay. */
export class DailyQuestionDto {
  id: string;
  type: DailyQuestionType;
  prompt: string;
  /** Chỉ có ở mcq/matching. */
  options?: string[];
  /** Luôn là mảng: các đáp án được chấp nhận (so không phân biệt hoa thường, bỏ khoảng trắng thừa). */
  answer: string[];
  explanation?: string;
  tags: string[];
}

export class DailyTodayDto {
  /** YYYY-MM-DD theo giờ VN. */
  date: string;
  words: DailyCardDto[];
  questions: DailyQuestionDto[];
  /** Hôm nay đã bấm hoàn thành chưa. */
  done: boolean;
  /** Chuỗi ngày học liên tiếp; bỏ lỡ 1 ngày thì về 0. */
  streak: number;
}

export class DailyCompleteDto {
  streak: number;
}
