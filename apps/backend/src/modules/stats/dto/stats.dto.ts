import { ApiProperty } from "@nestjs/swagger";

const SKILL_KEYS = ["R", "L", "W", "S"] as const;

/** Band bài nộp gần nhất của từng kỹ năng; null nếu chưa làm bài kỹ năng đó. */
export class BandBySkillDto {
  @ApiProperty({ type: Number, nullable: true, example: 6.5 })
  R: number | null;
  @ApiProperty({ type: Number, nullable: true, example: 7 })
  L: number | null;
  @ApiProperty({ type: Number, nullable: true, example: null })
  W: number | null;
  @ApiProperty({ type: Number, nullable: true, example: null })
  S: number | null;
}

export class BandHistoryItemDto {
  /** Thời điểm nộp bài (ISO 8601). */
  date: string;
  @ApiProperty({ enum: SKILL_KEYS })
  skill: (typeof SKILL_KEYS)[number];
  band: number;
}

export class WeakTagDto {
  /** Tag trong Question.tags, vd "main-idea". */
  tag: string;
  /** Tỉ lệ đúng 0–1, làm tròn 2 chữ số. */
  accuracy: number;
  /** Số câu thuộc tag đã làm (>= 5). */
  count: number;
}

export class StatsMeDto {
  bandBySkill: BandBySkillDto;
  /** Tối đa 100 bài gần nhất, theo thời gian tăng dần. */
  history: BandHistoryItemDto[];
  /** Tối đa 5 tag có độ chính xác thấp nhất, chỉ tính tag có từ 5 câu trở lên. */
  weakTags: WeakTagDto[];
}
