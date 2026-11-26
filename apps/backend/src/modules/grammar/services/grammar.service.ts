import { t } from "@common/i18n/t";
import { Injectable, NotFoundException } from "@nestjs/common";
import type {
  GrammarDetailDto,
  GrammarQueryDto,
  GrammarSummaryDto,
} from "@modules/grammar/dto/grammar.dto";
import { GRAMMAR_SAMPLE } from "@modules/grammar/services/grammar.sample";

/** Bỏ dấu tiếng Việt + chữ thường, mô phỏng unaccent + ILIKE của Postgres. */
const normalize = (s: string): string =>
  s
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .replace(/[đĐ]/g, "d")
    .toLowerCase()
    .trim();

const toSummary = ({
  slug,
  title,
  group,
}: GrammarDetailDto): GrammarSummaryDto => ({
  slug,
  title,
  group,
});

const byGroupThenTitle = (a: GrammarSummaryDto, b: GrammarSummaryDto): number =>
  `${a.group}|${a.title}`.localeCompare(`${b.group}|${b.title}`, "vi");

/**
 * Bản hợp đồng API: đọc từ GRAMMAR_SAMPLE trong bộ nhớ.
 * TODO(O4a): thay bằng GrammarRepository + unaccent/ILIKE, dữ liệu từ seed/grammar.
 */
@Injectable()
export class GrammarService {
  search(query: GrammarQueryDto): GrammarSummaryDto[] {
    const q = query.q ? normalize(query.q) : "";
    return GRAMMAR_SAMPLE.filter((g) => !query.group || g.group === query.group)
      .filter(
        (g) => !q || normalize(`${g.slug} ${g.title} ${g.group}`).includes(q),
      )
      .map(toSummary)
      .sort(byGroupThenTitle);
  }

  findBySlug(slug: string): GrammarDetailDto {
    const found = GRAMMAR_SAMPLE.find((g) => g.slug === slug);
    if (!found) {
      throw new NotFoundException(t("errors.grammar.notFound", { slug }));
    }
    return structuredClone(found);
  }
}
