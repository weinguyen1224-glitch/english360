import {
  type Cefr,
  DECK_COUNT_MAX,
  DECK_COUNT_MIN,
  DUE_LIMIT_MAX,
  TOPIC_MAX,
  TOPIC_PATTERN,
} from "@modules/vocab/common/constant";
import { Transform } from "class-transformer";
import {
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  Max,
  MaxLength,
  Min,
} from "class-validator";

/** POST /vocab/decks/generate */
export class GenerateDeckDto {
  /** Chủ đề tự do, vd "Travel". Bỏ trống thì chọn ngẫu nhiên. */
  @IsOptional()
  @Transform(({ value }: { value: unknown }) =>
    typeof value === "string" ? value.trim() || undefined : value,
  )
  @IsString()
  @MaxLength(TOPIC_MAX)
  @Matches(TOPIC_PATTERN, {
    message: "topic chỉ gồm chữ, số, khoảng trắng, dấu & và dấu gạch ngang",
  })
  topic?: string;

  /** Số thẻ muốn sinh (5..30). Có thể nhận ít hơn nếu AI trả từ trùng/không hợp lệ. */
  @IsInt()
  @Min(DECK_COUNT_MIN)
  @Max(DECK_COUNT_MAX)
  count: number;
}

/** GET /vocab/due?deckId=&limit= */
export class DueQueryDto {
  /** Chỉ lấy thẻ của bộ này. Bỏ trống = mọi bộ người dùng thấy được. */
  @IsOptional()
  @IsUUID()
  deckId?: string;

  /** Mặc định 20, tối đa 100. */
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(DUE_LIMIT_MAX)
  limit?: number;
}

/** POST /vocab/cards/:id/review */
export class ReviewCardDto {
  /** Mức nhớ SM-2: 0 = quên hẳn ... 5 = nhớ ngay. Dưới 3 là quên, ôn lại sau 1 ngày. */
  @IsInt()
  @Min(0)
  @Max(5)
  grade: number;
}

/** Thẻ từ vựng. */
export class CardDto {
  id: string;
  word: string;
  ipa: string;
  /** Từ loại: n, v, adj, adv, ... */
  pos: string;
  meaningVi: string;
  example: string;
  cefr: Cefr;
}

class DeckBaseDto {
  id: string;
  slug: string;
  title: string;
  topic: string;
  description: string | null;
}

export class DeckSummaryDto extends DeckBaseDto {
  cardCount: number;
  /** Thẻ đã ôn và đến hạn (nextReviewAt <= hiện tại). */
  dueCount: number;
  /** Thẻ chưa ôn lần nào. */
  newCount: number;
}

export class DeckDetailDto extends DeckBaseDto {
  cards: CardDto[];
}

export class DueCardsDto {
  /** Tổng số thẻ cần học (đến hạn + mới), có thể lớn hơn số thẻ trả về. */
  total: number;
  /** Thẻ đến hạn trước (hạn sớm nhất trước), rồi tới thẻ mới. */
  cards: CardDto[];
}

export class ReviewResultDto {
  cardId: string;
  nextReviewAt: Date;
  /** Số ngày tới lần ôn kế tiếp. */
  interval: number;
  easiness: number;
  repetitions: number;
}
