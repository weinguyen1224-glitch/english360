import { BaseRepository } from "@common/repositories/base-repository";
import {
  type HintKind,
  QuestionHintEntity,
} from "@modules/practice/entities/question-hint.entity";
import { Injectable } from "@nestjs/common";
import { InjectRepository } from "@nestjs/typeorm";
import { DataSource, Repository } from "typeorm";

export interface HintKey {
  kind: HintKind;
  questionId: string;
  level: number;
  lang: string;
}

@Injectable()
export class QuestionHintRepository extends BaseRepository<QuestionHintEntity> {
  constructor(
    @InjectRepository(QuestionHintEntity)
    protected readonly hintRepository: Repository<QuestionHintEntity>,
    protected readonly dataSource: DataSource,
  ) {
    super(hintRepository, dataSource);
  }

  findCached(key: HintKey): Promise<QuestionHintEntity | null> {
    return this.hintRepository.findOne({ where: { ...key } });
  }

  /**
   * Ghi cache. Gợi ý soạn sẵn (fallback) không ghi đè một gợi ý AI tốt của cùng nội dung câu
   * (vd hai tiến trình sinh cùng lúc, một bên lỗi LLM).
   */
  async upsert(
    key: HintKey,
    hint: string,
    fallback: boolean,
    sourceHash: string,
  ): Promise<void> {
    await this.dataSource.query(
      `INSERT INTO question_hint (ma, kind, "questionId", level, lang, hint, fallback, "sourceHash")
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
       ON CONFLICT (kind, "questionId", level, lang) DO UPDATE
          SET hint = EXCLUDED.hint,
              fallback = EXCLUDED.fallback,
              "sourceHash" = EXCLUDED."sourceHash",
              "updatedAt" = now(),
              "deletedAt" = NULL
        WHERE NOT EXCLUDED.fallback
           OR question_hint.fallback
           OR question_hint."sourceHash" <> EXCLUDED."sourceHash"
           OR question_hint."deletedAt" IS NOT NULL`,
      [
        `${key.kind}:${key.questionId}:${key.level}:${key.lang}`,
        key.kind,
        key.questionId,
        key.level,
        key.lang,
        hint,
        fallback,
        sourceHash,
      ],
    );
  }
}
