import { t } from "@common/i18n/t";

import type {
  HintDto,
  PracticeHintDto,
} from "@modules/assessment/dto/hint.dto";
import { QuestionHintService } from "@modules/assessment/services/question-hint.service";
import { PracticeSessionRepository } from "@modules/practice/repositories/practice-session.repository";
import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from "@nestjs/common";

/** Gợi ý cho câu trong phiên luyện (H5); ghi `hintLevel` vào item. */
@Injectable()
export class PracticeHintService {
  constructor(
    private readonly sessions: PracticeSessionRepository,
    private readonly hints: QuestionHintService,
  ) {}

  async hint(
    userId: string,
    sessionId: string,
    dto: PracticeHintDto,
  ): Promise<HintDto> {
    const s = await this.sessions.findOwned(sessionId, userId);
    if (!s) {
      throw new NotFoundException(
        t("errors.practice.sessionNotFound", { id: sessionId }),
      );
    }
    const item = s.items.find((i) => i.questionId === dto.questionId);
    if (!item) {
      throw new BadRequestException(
        t("errors.practice.questionNotInSession", {
          questionId: dto.questionId,
        }),
      );
    }
    const q = item.question;
    const hint = await this.hints.hint(
      {
        id: q.id,
        type: q.type,
        prompt: q.prompt,
        options: q.options,
        answer: q.answer,
        passage: null,
      },
      dto.level,
      dto.explainLang ?? "vi",
    );
    await this.sessions.recordHint(s.id, q.id, dto.level);
    return { hint, level: dto.level };
  }
}
