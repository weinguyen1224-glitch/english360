import { t } from "@common/i18n/t";
import type {
  GrammarDetailDto,
  GrammarQueryDto,
  GrammarSummaryDto,
} from "@modules/grammar/dto/grammar.dto";
import { GrammarRepository } from "@modules/grammar/repositories/grammar.repository";
import { Injectable, NotFoundException } from "@nestjs/common";

/** Bỏ dấu tiếng Việt + chữ thường, mô phỏng unaccent + ILIKE của Postgres. */
const normalize = (s: string): string =>
  s
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .replace(/[đĐ]/g, "d")
    .toLowerCase()
    .trim();

const byGroupThenTitle = (a: GrammarSummaryDto, b: GrammarSummaryDto): number =>
  `${a.group}|${a.title}`.localeCompare(`${b.group}|${b.title}`, "vi");

/**
 * ponytail: tải toàn bộ tóm tắt (~40 dòng) rồi lọc bỏ dấu trong JS, khỏi cần extension unaccent.
 * Khi lên hàng nghìn cấu trúc thì chuyển sang unaccent + ILIKE (hoặc cột chuẩn hoá có index).
 */
@Injectable()
export class GrammarService {
  constructor(private readonly grammarRepository: GrammarRepository) {}

  async search(query: GrammarQueryDto): Promise<GrammarSummaryDto[]> {
    const q = query.q ? normalize(query.q) : "";
    const rows = await this.grammarRepository.findSummaries();
    return rows
      .filter((g) => !query.group || g.group === query.group)
      .filter(
        (g) => !q || normalize(`${g.slug} ${g.title} ${g.group}`).includes(q),
      )
      .map(({ slug, title, group }) => ({ slug, title, group }))
      .sort(byGroupThenTitle);
  }

  async findBySlug(slug: string): Promise<GrammarDetailDto> {
    const found = await this.grammarRepository.findDetail(slug);
    if (!found) {
      throw new NotFoundException(t("errors.grammar.notFound", { slug }));
    }
    return found;
  }
}
