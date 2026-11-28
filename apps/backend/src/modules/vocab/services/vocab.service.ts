import { t } from "@common/i18n/t";
import { LlmService } from "@modules/ai/services/llm.service";
import {
  DUE_LIMIT_DEFAULT,
  RANDOM_TOPICS,
} from "@modules/vocab/common/constant";
import {
  type CleanCard,
  cleanGeneratedCards,
  deckSystemPrompt,
  deckUserPrompt,
  GeneratedDeck,
} from "@modules/vocab/common/generation";
import { sm2, SM2_INITIAL } from "@modules/vocab/common/sm2";
import type {
  CardDto,
  DeckDetailDto,
  DeckSummaryDto,
  DueCardsDto,
  DueQueryDto,
  GenerateDeckDto,
  ReviewResultDto,
} from "@modules/vocab/dto/vocab.dto";
import { VocabRepository } from "@modules/vocab/repositories/vocab.repository";
import {
  BadGatewayException,
  Injectable,
  Logger,
  NotFoundException,
} from "@nestjs/common";

/** Số lượt gọi LLM tối đa cho một bộ (lượt đầu + sinh bù phần thiếu). */
const LLM_CALLS_MAX = 3;

@Injectable()
export class VocabService {
  private readonly logger = new Logger(VocabService.name);

  constructor(
    private readonly vocabRepository: VocabRepository,
    private readonly llm: LlmService,
  ) {}

  listDecks(userId: string): Promise<DeckSummaryDto[]> {
    return this.vocabRepository.findDecks(userId);
  }

  async getDeck(userId: string, deckId: string): Promise<DeckDetailDto> {
    const [deck] = await this.vocabRepository.findDecks(userId, deckId);
    if (!deck)
      throw new NotFoundException(
        t("errors.vocab.deckNotFound", { id: deckId }),
      );
    const { id, slug, title, topic, description } = deck;
    return {
      id,
      slug,
      title,
      topic,
      description,
      cards: await this.vocabRepository.findDeckCards(deckId),
    };
  }

  async generateDeck(
    userId: string,
    dto: GenerateDeckDto,
  ): Promise<DeckDetailDto> {
    const topic =
      dto.topic ??
      RANDOM_TOPICS[Math.floor(Math.random() * RANDOM_TOPICS.length)];
    const known = new Set(await this.vocabRepository.knownWords(userId));
    const cards: CleanCard[] = [];
    for (let i = 0; i < LLM_CALLS_MAX && cards.length < dto.count; i++) {
      const fresh = await this.callLlm(topic, dto.count - cards.length, known);
      if (fresh.length === 0) break;
      cards.push(...fresh);
    }
    if (cards.length === 0)
      throw new BadGatewayException(t("errors.vocab.aiDeckInvalid"));
    if (cards.length < dto.count) {
      this.logger.warn(
        `AI sinh ${cards.length}/${dto.count} thẻ hợp lệ (topic: ${topic})`,
      );
    }
    const id = await this.vocabRepository.createUserDeck(
      userId,
      topic,
      topic,
      cards,
    );
    return this.getDeck(userId, id);
  }

  async due(userId: string, query: DueQueryDto): Promise<DueCardsDto> {
    return this.vocabRepository.findDue(
      userId,
      query.deckId ?? null,
      query.limit ?? DUE_LIMIT_DEFAULT,
    );
  }

  async review(
    userId: string,
    cardId: string,
    grade: number,
    now: Date = new Date(),
  ): Promise<ReviewResultDto> {
    if (!(await this.vocabRepository.findVisibleCardId(userId, cardId))) {
      throw new NotFoundException(
        t("errors.vocab.cardNotFound", { id: cardId }),
      );
    }
    const prev =
      (await this.vocabRepository.findReview(userId, cardId)) ?? SM2_INITIAL;
    const next = sm2(prev, grade, now);
    await this.vocabRepository.saveReview(userId, cardId, next);
    return {
      cardId,
      nextReviewAt: next.nextReviewAt,
      interval: next.interval,
      easiness: next.easiness,
      repetitions: next.repetitions,
    };
  }

  /** Cho bài học hằng ngày (O3a): thẻ ngẫu nhiên người dùng chưa ôn lần nào. */
  pickNew(userId: string, count: number): Promise<CardDto[]> {
    return this.vocabRepository.pickRandom(userId, count, true);
  }

  /** Thẻ ngẫu nhiên bất kỳ (đã ôn hết thẻ mới thì daily dùng cái này). */
  pickAny(userId: string, count: number): Promise<CardDto[]> {
    return this.vocabRepository.pickRandom(userId, count, false);
  }

  /** Một lượt gọi LLM; lỗi (timeout, sai schema) thì trả rỗng. Thêm từ hợp lệ vào `known`. */
  private async callLlm(
    topic: string,
    count: number,
    known: Set<string>,
  ): Promise<CleanCard[]> {
    try {
      const deck = await this.llm.generateJson({
        system: deckSystemPrompt(),
        user: deckUserPrompt(topic, count, [...known]),
        schema: GeneratedDeck,
        fixture: "vocab-deck",
        temperature: 0.8,
      });
      return cleanGeneratedCards(deck.cards, known, count);
    } catch (e) {
      this.logger.warn(`Lượt sinh thẻ AI lỗi: ${(e as Error).message}`);
      return [];
    }
  }
}
