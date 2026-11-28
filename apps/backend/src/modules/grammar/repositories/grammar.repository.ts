import { BaseRepository } from "@common/repositories/base-repository";
import type { GrammarDetailDto } from "@modules/grammar/dto/grammar.dto";
import { GrammarEntity } from "@modules/grammar/entities/grammar.entity";
import { Injectable } from "@nestjs/common";
import { InjectRepository } from "@nestjs/typeorm";
import { DataSource, Repository } from "typeorm";

const DETAIL_COLS: (keyof GrammarDetailDto)[] = [
  "slug",
  "title",
  "group",
  "formula",
  "usage",
  "examples",
  "commonMistakes",
  "suggestedQuestions",
];

@Injectable()
export class GrammarRepository extends BaseRepository<GrammarEntity> {
  constructor(
    @InjectRepository(GrammarEntity)
    protected readonly grammarRepository: Repository<GrammarEntity>,
    protected readonly dataSource: DataSource,
  ) {
    super(grammarRepository, dataSource);
  }

  /** Tóm tắt mọi cấu trúc (vài chục dòng). */
  findSummaries(): Promise<Pick<GrammarEntity, "slug" | "title" | "group">[]> {
    return this.grammarRepository.find({ select: ["slug", "title", "group"] });
  }

  findDetail(slug: string): Promise<GrammarDetailDto | null> {
    return this.grammarRepository.findOne({
      where: { slug },
      select: DETAIL_COLS,
    });
  }
}
