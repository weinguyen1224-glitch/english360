import { BaseRepository } from "@common/repositories/base-repository";
import { QuestionExplanationEntity } from "@modules/assessment/entities/question-explanation.entity";
import { QuestionEntity } from "@modules/assessment/entities/question.entity";
import { Injectable } from "@nestjs/common";
import { InjectRepository } from "@nestjs/typeorm";
import { DataSource, Repository } from "typeorm";

export interface NewExplanation {
  questionId: string;
  lang: string;
  explanation: string;
  aiGenerated: boolean;
  sourceHash: string;
}

@Injectable()
export class QuestionExplanationRepository extends BaseRepository<QuestionExplanationEntity> {
  constructor(
    @InjectRepository(QuestionExplanationEntity)
    protected readonly explanationRepository: Repository<QuestionExplanationEntity>,
    @InjectRepository(QuestionEntity)
    private readonly questionRepository: Repository<QuestionEntity>,
    protected readonly dataSource: DataSource,
  ) {
    super(explanationRepository, dataSource);
  }

  /** Câu hỏi kèm section (lấy passage, testId). Gồm cả câu đã gỡ để vẫn xem lại được bài cũ. */
  findQuestion(id: string): Promise<QuestionEntity | null> {
    return this.questionRepository.findOne({
      where: { id },
      relations: { section: true },
      withDeleted: true,
    });
  }

  findCached(
    questionId: string,
    lang: string,
  ): Promise<QuestionExplanationEntity | null> {
    return this.explanationRepository.findOne({ where: { questionId, lang } });
  }

  /** Ghi đè nếu đã có, kể cả dòng đã xoá mềm (deletedAt về null). Hai request ghi cùng lúc thì bản sau thắng; nếu là bản cũ thì lần đọc sau thấy lệch hash và sinh lại. */
  async upsert(e: NewExplanation): Promise<void> {
    await this.explanationRepository
      .createQueryBuilder()
      .insert()
      .into(QuestionExplanationEntity)
      .values({ ma: `${e.questionId}:${e.lang}`, ...e })
      .orUpdate(
        ["explanation", "aiGenerated", "sourceHash", "updatedAt", "deletedAt"],
        ["questionId", "lang"],
      )
      .updateEntity(false)
      .execute();
  }
}
