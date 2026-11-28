import { CEFR_LEVELS, type Cefr } from "@modules/vocab/common/constant";
import { Type } from "class-transformer";
import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsString,
  ValidateNested,
} from "class-validator";

/** Một thẻ LLM sinh; khớp fixture ai/fixtures/vocab-deck.json. Kiểm tra chi tiết ở cleanGeneratedCards. */
export class GeneratedCard {
  @IsString()
  word!: string;

  @IsString()
  ipa!: string;

  @IsString()
  pos!: string;

  @IsString()
  meaningVi!: string;

  @IsString()
  example!: string;

  @IsString()
  cefr!: string;
}

export class GeneratedDeck {
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(60)
  @ValidateNested({ each: true })
  @Type(() => GeneratedCard)
  cards!: GeneratedCard[];
}

export interface CleanCard {
  word: string;
  ipa: string;
  pos: string;
  meaningVi: string;
  example: string;
  cefr: Cefr;
}

const WORD = /^[a-z][a-z' -]{0,58}[a-z]$|^[a-z]$/;

/**
 * Lọc thẻ AI: bỏ thẻ thiếu field, vượt độ dài cột, cefr lạ, từ đã có trong `known` (chữ thường)
 * hoặc trùng nhau. Thêm từ giữ lại vào `known`. Tối đa `max` thẻ.
 */
export function cleanGeneratedCards(
  raw: readonly GeneratedCard[],
  known: Set<string>,
  max: number,
): CleanCard[] {
  const out: CleanCard[] = [];
  for (const c of raw) {
    if (out.length >= max) break;
    const word = c.word.trim().replace(/\s+/g, " ");
    const key = word.toLowerCase();
    const cefr = c.cefr.trim().toUpperCase() as Cefr;
    const card = {
      word,
      ipa: c.ipa.trim(),
      pos: c.pos.trim().toLowerCase(),
      meaningVi: c.meaningVi.trim(),
      example: c.example.trim(),
      cefr,
    };
    const ok =
      WORD.test(key) &&
      !known.has(key) &&
      CEFR_LEVELS.includes(cefr) &&
      card.ipa.length > 0 &&
      card.ipa.length <= 80 &&
      card.pos.length > 0 &&
      card.pos.length <= 20 &&
      card.meaningVi.length > 0 &&
      card.meaningVi.length <= 200 &&
      card.example.length > 0 &&
      card.example.length <= 500;
    if (!ok) continue;
    known.add(key);
    out.push(card);
  }
  return out;
}

export const deckSystemPrompt = (): string =>
  [
    "You create English vocabulary flashcards for Vietnamese IELTS learners.",
    'Return JSON only: {"cards":[{"word","ipa","pos","meaningVi","example","cefr"}]}.',
    "word: one English word or short phrasal verb, lowercase unless a proper noun.",
    "ipa: British IPA between slashes, e.g. /səˈsteɪnəbl/.",
    "pos: one of n, v, adj, adv, phr.",
    "meaningVi: short Vietnamese meaning (max 80 characters).",
    "example: one natural English sentence (max 120 characters) using the word.",
    "cefr: one of A1, A2, B1, B2, C1, C2; prefer B1-C1.",
  ].join("\n");

// ponytail: gửi cả danh sách từ đã có để tránh trùng; vài trăm từ là ổn, khi lên hàng nghìn
// thì chỉ gửi từ cùng chủ đề hoặc bỏ hẳn (cleanGeneratedCards vẫn lọc trùng).
export const deckUserPrompt = (
  topic: string,
  count: number,
  avoid: readonly string[],
): string =>
  [
    `Topic: ${topic}. Create exactly ${count} different cards.`,
    avoid.length > 0
      ? `Do NOT use any of these words: ${avoid.join(", ")}.`
      : "",
  ]
    .filter(Boolean)
    .join("\n");
