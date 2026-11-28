import { t } from "@common/i18n/t";
import type {
  GrammarDetailDto,
  GrammarQueryDto,
  GrammarSummaryDto,
} from "@modules/grammar/dto/grammar.dto";
import type { GrammarEntity } from "@modules/grammar/entities/grammar.entity";
import { GrammarRepository } from "@modules/grammar/repositories/grammar.repository";
import { Injectable, NotFoundException } from "@nestjs/common";

const toSummary = (g: GrammarEntity): GrammarSummaryDto => ({
  slug: g.slug,
  title: g.title,
  group: g.group,
});

const toDetail = (g: GrammarEntity): GrammarDetailDto => ({
  ...toSummary(g),
  formula: g.formula,
  usage: g.usage,
  examples: g.examples,
  commonMistakes: g.commonMistakes,
  suggestedQuestions: g.suggestedQuestions,
});

/** Tra cứu ngữ pháp (O4a). Dữ liệu từ bảng grammar (seed/grammar/*.json của Thắng). */
@Injectable()
export class GrammarService {
  constructor(private readonly grammar: GrammarRepository) {}

  async search(query: GrammarQueryDto): Promise<GrammarSummaryDto[]> {
    const q = query.q?.trim() || null;
    const group = query.group?.trim() || null;
    return (await this.grammar.search(q, group)).map(toSummary);
  }

  async findBySlug(slug: string): Promise<GrammarDetailDto> {
    const found = await this.grammar.findBySlug(slug);
    if (!found) {
      throw new NotFoundException(t("errors.grammar.notFound", { slug }));
    }
    return toDetail(found);
  }
}
