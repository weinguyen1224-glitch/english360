import { t } from "@common/i18n/t";
import { LlmService } from "@modules/ai/services/llm.service";
import { OBJECTIVE_TYPES } from "@modules/assessment/common/constant";
import { EXPLAIN_PASSAGE_MAX } from "@modules/assessment/common/explain-prompt";
import {
  type HintLeakSource,
  hintLeaksAnswer,
} from "@modules/assessment/common/hint-leak";
import type { AttemptExplainLang } from "@modules/assessment/dto/attempt.dto";
import {
  type HintDto,
  type HintLevel,
  type HintQuestionDto,
  HintResult,
} from "@modules/assessment/dto/hint.dto";
import { AttemptEntity } from "@modules/assessment/entities/attempt.entity";
import { QuestionHintEntity } from "@modules/assessment/entities/question-hint.entity";
import { QuestionEntity } from "@modules/assessment/entities/question.entity";
import {
  BadRequestException,
  ConflictException,
  Injectable,
  Logger,
  NotFoundException,
} from "@nestjs/common";
import { createHash } from "crypto";
import { DataSource } from "typeorm";

export interface HintSource extends HintLeakSource {
  id: string;
  prompt: string;
  passage: string | null;
}

const LANG_NAME: Record<AttemptExplainLang, string> = {
  vi: "Vietnamese",
  en: "English",
};

/** Gợi ý dự phòng khi AI lỗi hoặc vẫn lộ đáp án sau khi sinh lại. */
export const GENERIC_HINT: Record<
  AttemptExplainLang,
  Record<HintLevel, string>
> = {
  vi: {
    1: "Đọc kỹ câu hỏi, gạch chân từ khoá, rồi loại trừ các lựa chọn chắc chắn sai trước.",
    2: "Tìm trong bài đoạn có từ khoá của câu hỏi (hoặc từ đồng nghĩa) và đọc kỹ câu trước, câu sau đoạn đó.",
  },
  en: {
    1: "Read the question carefully, underline the keywords, then rule out the options that are clearly wrong.",
    2: "Find the part of the text with the question's keywords (or synonyms) and read the sentences around it carefully.",
  },
};

function hintSystemPrompt(
  lang: AttemptExplainLang,
  level: HintLevel,
  strict: boolean,
): string {
  const task =
    level === 1
      ? "Give a GENERAL strategy hint for this question type and this question (what to look for, what to rule out). Do not point to a specific sentence."
      : "Point the learner to the sentence of the passage (or the part of the question) where the answer is: say where it is and which keyword or synonym to look for, without quoting the answer words.";
  return `You are an IELTS tutor helping a stuck learner WITHOUT giving the answer away.
${task}
RULES:
- NEVER state, quote or paraphrase the correct answer, and never name the correct option or its letter.
- Do not say which option is right or wrong.${strict ? "\n- Your previous hint revealed the answer. Be more indirect this time." : ""}
- Write in ${LANG_NAME[lang]}, 1-3 sentences, plain text.
- Reply with ONE JSON object only: {"hint":"..."}`;
}

function hintUserPrompt(s: HintSource, level: HintLevel): string {
  const passage =
    s.passage && s.passage.length > EXPLAIN_PASSAGE_MAX
      ? `${s.passage.slice(0, EXPLAIN_PASSAGE_MAX)}…`
      : s.passage;
  return JSON.stringify({
    passage: level === 2 ? passage : null,
    questionType: s.type,
    question: s.prompt,
    options: s.options,
    // Mức 2 cần biết đáp án để chỉ đúng chỗ; hậu kiểm hintLeaksAnswer chặn lộ.
    answerToHide: level === 2 ? s.answer : null,
  });
}

const sourceHash = (s: HintSource): string =>
  createHash("sha256")
    .update(JSON.stringify([s.type, s.prompt, s.options, s.answer, s.passage]))
    .digest("hex");

/** Gợi ý khi bị kẹt (H5), cho câu đề thi lẫn câu luyện. Cache theo (câu, mức, ngôn ngữ). */
@Injectable()
export class QuestionHintService {
  private readonly logger = new Logger(QuestionHintService.name);

  constructor(
    private readonly dataSource: DataSource,
    private readonly llm: LlmService,
  ) {}

  /** POST /questions/:id/hint. Có attemptId thì ghi mức gợi ý vào câu trả lời của bài đang làm. */
  async hintForUser(
    userId: string,
    questionId: string,
    dto: HintQuestionDto,
  ): Promise<HintDto> {
    const q = await this.dataSource.getRepository(QuestionEntity).findOne({
      where: { id: questionId },
      relations: { section: true },
      withDeleted: true,
    });
    if (!q) {
      throw new NotFoundException(
        t("errors.assessment.questionNotFound", { id: questionId }),
      );
    }
    if (!OBJECTIVE_TYPES.includes(q.type)) {
      throw new BadRequestException(t("errors.assessment.hintObjectiveOnly"));
    }
    if (dto.attemptId) {
      await this.checkAttempt(userId, dto.attemptId, q);
    }
    const hint = await this.hint(
      {
        id: q.id,
        type: q.type,
        prompt: q.prompt,
        options: q.options,
        answer: q.answer,
        passage: q.section?.passage ?? null,
      },
      dto.level,
      dto.explainLang ?? "vi",
    );
    if (dto.attemptId) {
      await this.recordAttemptHint(dto.attemptId, q.id, dto.level);
    }
    return { hint, level: dto.level };
  }

  /** Gợi ý của một câu (đọc cache hoặc sinh). @internal Không kiểm tra quyền. */
  async hint(
    source: HintSource,
    level: HintLevel,
    lang: AttemptExplainLang,
  ): Promise<string> {
    const repo = this.dataSource.getRepository(QuestionHintEntity);
    const hash = sourceHash(source);
    const cached = await repo.findOne({
      where: { questionId: source.id, level, lang },
    });
    if (cached && cached.sourceHash === hash) return cached.hint;
    const generated = await this.generate(source, level, lang);
    if (generated === null) return GENERIC_HINT[lang][level];
    // ponytail: hai request cùng lúc có thể cùng gọi LLM; thêm inFlight như QuestionExplainService nếu tốn.
    await repo
      .createQueryBuilder()
      .insert()
      .into(QuestionHintEntity)
      .values({
        ma: `${source.id}:${level}:${lang}`,
        questionId: source.id,
        level,
        lang,
        hint: generated,
        sourceHash: hash,
      })
      .orUpdate(
        ["hint", "sourceHash", "updatedAt", "deletedAt"],
        ["questionId", "level", "lang"],
      )
      .updateEntity(false)
      .execute();
    return generated;
  }

  /** Sinh tối đa 2 lần; vẫn lộ đáp án hoặc AI lỗi thì trả null (dùng gợi ý chung, không cache). */
  private async generate(
    source: HintSource,
    level: HintLevel,
    lang: AttemptExplainLang,
  ): Promise<string | null> {
    for (const strict of [false, true]) {
      try {
        const { hint } = await this.llm.generateJson({
          system: hintSystemPrompt(lang, level, strict),
          user: hintUserPrompt(source, level),
          schema: HintResult,
          fixture: "hint",
          temperature: 0.4,
        });
        if (!hintLeaksAnswer(hint, source)) return hint.trim();
        this.logger.warn(`Gợi ý câu ${source.id} lộ đáp án, sinh lại`);
      } catch (e) {
        this.logger.warn(`Sinh gợi ý lỗi: ${(e as Error).message}`);
        return null;
      }
    }
    return null;
  }

  /** Bài phải của người dùng, đang làm, và chứa câu này. */
  private async checkAttempt(
    userId: string,
    attemptId: string,
    q: QuestionEntity,
  ): Promise<void> {
    const attempt = await this.dataSource
      .getRepository(AttemptEntity)
      .findOne({ where: { id: attemptId, userId } });
    if (!attempt) {
      throw new NotFoundException(
        t("errors.assessment.attemptNotFound", { id: attemptId }),
      );
    }
    if (attempt.status !== "in_progress") {
      throw new ConflictException(t("errors.assessment.attemptSubmitted"));
    }
    if (q.section.testId !== attempt.testId) {
      throw new BadRequestException(
        t("errors.assessment.questionNotInTest", { questionId: q.id }),
      );
    }
  }

  /** Giữ mức cao nhất đã xin; tạo dòng answer (value null) nếu câu chưa được trả lời. */
  private async recordAttemptHint(
    attemptId: string,
    questionId: string,
    level: HintLevel,
  ): Promise<void> {
    await this.dataSource.query(
      `INSERT INTO "attempt_answer" ("ma", "attemptId", "questionId", "hintLevel")
       VALUES ($1, $2, $3, $4)
       ON CONFLICT ("attemptId", "questionId") DO UPDATE
       SET "hintLevel" = GREATEST(COALESCE("attempt_answer"."hintLevel", 0), EXCLUDED."hintLevel"),
           "updatedAt" = now()`,
      [`${attemptId}:${questionId}`, attemptId, questionId, level],
    );
  }
}
