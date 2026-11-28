import { BaseRepository } from "@common/repositories/base-repository";
import { GrammarEntity } from "@modules/grammar/entities/grammar.entity";
import { Injectable } from "@nestjs/common";
import { InjectRepository } from "@nestjs/typeorm";
import { DataSource, Repository } from "typeorm";

/** Thoát ký tự đại diện của LIKE để từ khoá được hiểu theo nghĩa đen. */
const escapeLike = (s: string): string => s.replace(/[\\%_]/g, "\\$&");

@Injectable()
export class GrammarRepository extends BaseRepository<GrammarEntity> {
  constructor(
    @InjectRepository(GrammarEntity)
    protected grammarRepository: Repository<GrammarEntity>,
    protected dataSource: DataSource,
  ) {
    super(grammarRepository, dataSource);
  }

  /**
   * Tìm không dấu, không phân biệt hoa thường (Postgres unaccent + ILIKE) trên tiêu đề, slug,
   * nhóm và cách dùng; cả tiếng Việt lẫn tiếng Anh. Khớp tiêu đề/slug xếp trước, rồi theo thứ tự seed.
   */
  search(q: string | null, group: string | null): Promise<GrammarEntity[]> {
    const qb = this.grammarRepository
      .createQueryBuilder("g")
      .select(["g.slug", "g.title", "g.group", "g.position"]);
    if (group) qb.andWhere('g."group" = :group', { group });
    if (q) {
      const pattern = `%${escapeLike(q)}%`;
      qb.andWhere(
        `unaccent(concat_ws(' ', g.title, g.slug, g."group", g.usage)) ILIKE unaccent(:pattern)`,
        { pattern },
      )
        .addSelect(
          `CASE WHEN unaccent(concat_ws(' ', g.title, g.slug)) ILIKE unaccent(:pattern) THEN 0 ELSE 1 END`,
          "rank",
        )
        .orderBy("rank", "ASC");
    }
    return qb.addOrderBy("g.position", "ASC").getMany();
  }

  findBySlug(slug: string): Promise<GrammarEntity | null> {
    return this.grammarRepository.findOne({ where: { slug } });
  }
}
