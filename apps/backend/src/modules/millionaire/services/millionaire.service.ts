import { t } from "@common/i18n/t";
import { LlmService } from "@modules/ai/services/llm.service";
import { hintLeaksAnswer } from "@modules/assessment/common/hint-leak";
import {
  audiencePercents,
  fiftyRemove,
  prizeOnLoss,
  prizeOnWalk,
  PRIZES,
  SAFE_HAVENS,
  type Lifeline,
} from "@modules/millionaire/common/game";
import {
  MillionaireHintResult,
  type MillionaireAnswerDto,
  type MillionaireAnswerResultDto,
  type MillionaireGameDto,
  type MillionaireLifelineResultDto,
} from "@modules/millionaire/dto/millionaire.dto";
import { MillionaireGameEntity } from "@modules/millionaire/entities/millionaire-game.entity";
import {
  BadRequestException,
  ConflictException,
  Injectable,
  InternalServerErrorException,
  Logger,
  NotFoundException,
} from "@nestjs/common";
import { InjectRepository } from "@nestjs/typeorm";
import { randomUUID } from "node:crypto";
import * as fs from "node:fs";
import * as path from "node:path";
import { Repository } from "typeorm";

export interface MillionaireQuestion {
  id: string;
  prompt: string;
  options: string[];
  answer: number;
  difficulty: number;
  explanation: string;
}

const AI_TIMEOUT_MS = 20_000;
const GENERIC_AI_HINT =
  "Đọc kỹ từng phương án, loại những phương án sai ngữ pháp hoặc nghe không tự nhiên, rồi chọn phương án còn lại hợp lý nhất.";

/** Ưu tiên cwd (apps/backend khi chạy nest start/dist/Docker), dự phòng theo __dirname. */
const SEED_CANDIDATES = [
  path.resolve(process.cwd(), "seed", "millionaire", "questions.json"),
  path.join(
    __dirname,
    "..",
    "..",
    "..",
    "..",
    "seed",
    "millionaire",
    "questions.json",
  ),
];

@Injectable()
export class MillionaireService {
  private readonly logger = new Logger(MillionaireService.name);
  private bank?: Map<string, MillionaireQuestion>;

  constructor(
    @InjectRepository(MillionaireGameEntity)
    private readonly games: Repository<MillionaireGameEntity>,
    private readonly llm: LlmService,
  ) {}

  /** id câu = "<difficulty>-<vị trí trong file>", ổn định chừng nào file chỉ được nối thêm. */
  private questions(): Map<string, MillionaireQuestion> {
    if (this.bank) return this.bank;
    const file = SEED_CANDIDATES.find((f) => fs.existsSync(f));
    if (!file)
      throw new InternalServerErrorException(
        t("errors.millionaire.noQuestions"),
      );
    const raw = JSON.parse(fs.readFileSync(file, "utf8")) as Omit<
      MillionaireQuestion,
      "id"
    >[];
    this.bank = new Map(
      raw.map((q, i) => {
        const id = `${q.difficulty}-${i}`;
        return [id, { ...q, id }];
      }),
    );
    return this.bank;
  }

  private question(
    game: MillionaireGameEntity,
    index = game.index,
  ): MillionaireQuestion {
    const q = this.questions().get(game.questionIds[index]);
    if (!q)
      throw new InternalServerErrorException(
        t("errors.millionaire.noQuestions"),
      );
    return q;
  }

  async start(userId: string): Promise<MillionaireGameDto> {
    const all = [...this.questions().values()];
    const questionIds = PRIZES.map((_, i) => {
      const pool = all.filter((q) => q.difficulty === i + 1);
      if (!pool.length)
        throw new InternalServerErrorException(
          t("errors.millionaire.noQuestions"),
        );
      return pool[Math.floor(Math.random() * pool.length)].id;
    });
    const game = await this.games.save(
      this.games.create({
        ma: `MG:${randomUUID()}`,
        userId,
        questionIds,
        index: 0,
        status: "playing",
        lifelinesUsed: [],
        removed: [],
        prize: 0,
      }),
    );
    return this.toGameDto(game);
  }

  async get(userId: string, id: string): Promise<MillionaireGameDto> {
    return this.toGameDto(await this.find(userId, id));
  }

  async answer(
    userId: string,
    id: string,
    dto: MillionaireAnswerDto,
  ): Promise<MillionaireAnswerResultDto> {
    const game = await this.findPlaying(userId, id);
    const q = this.question(game);
    if (dto.questionId !== q.id)
      // ponytail: tái dùng key practice; thêm errors.millionaire.questionMismatch khi được sửa i18n.
      throw new BadRequestException(
        t("errors.practice.questionNotInSession", {
          questionId: dto.questionId,
        }),
      );
    const correct = dto.value.trim() === q.options[q.answer];
    if (!correct) {
      game.status = "lost";
      game.prize = prizeOnLoss(game.index);
    } else {
      game.prize = PRIZES[game.index];
      if (game.index === PRIZES.length - 1) {
        game.status = "won";
      } else {
        game.index += 1;
        game.removed = [];
      }
    }
    await this.games.save(game);
    return { correct, answer: q.options[q.answer], game: this.toGameDto(game) };
  }

  async lifeline(
    userId: string,
    id: string,
    type: Lifeline,
  ): Promise<MillionaireLifelineResultDto> {
    const game = await this.findPlaying(userId, id);
    if (game.lifelinesUsed.includes(type)) {
      throw new ConflictException(
        t("errors.millionaire.lifelineUsed", { type }),
      );
    }
    const q = this.question(game);
    let result: MillionaireLifelineResultDto;
    if (type === "fifty") {
      game.removed = fiftyRemove(q.answer);
      result = { remove: game.removed.map((i) => q.options[i]) };
    } else if (type === "audience") {
      const p = audiencePercents(q.answer, q.difficulty, game.removed);
      result = {
        percents: Object.fromEntries(q.options.map((o, i) => [o, p[i]])),
      };
    } else {
      result = { hint: await this.aiHint(q, game.removed) };
    }
    game.lifelinesUsed = [...game.lifelinesUsed, type];
    await this.games.save(game);
    return result;
  }

  async walkAway(userId: string, id: string): Promise<MillionaireGameDto> {
    const game = await this.findPlaying(userId, id);
    game.status = "walked";
    game.prize = prizeOnWalk(game.index);
    await this.games.save(game);
    return this.toGameDto(game);
  }

  private async find(
    userId: string,
    id: string,
  ): Promise<MillionaireGameEntity> {
    const game = await this.games.findOne({ where: { id, userId } });
    if (!game)
      throw new NotFoundException(t("errors.millionaire.gameNotFound", { id }));
    return game;
  }

  private async findPlaying(
    userId: string,
    id: string,
  ): Promise<MillionaireGameEntity> {
    const game = await this.find(userId, id);
    if (game.status !== "playing")
      throw new ConflictException(t("errors.millionaire.gameOver"));
    return game;
  }

  private async aiHint(
    q: MillionaireQuestion,
    removed: number[],
  ): Promise<string> {
    const options = q.options.map((o, i) => (removed.includes(i) ? null : o));
    for (let attempt = 0; attempt < 2; attempt++) {
      const hint = await this.generateAiHint(q.prompt, options);
      if (
        hint &&
        !hintLeaksAnswer(hint, {
          type: "mcq",
          options: q.options,
          answer: [q.options[q.answer]],
        })
      )
        return hint;
    }
    return GENERIC_AI_HINT;
  }

  /** null khi LLM lỗi/timeout. */
  private async generateAiHint(
    prompt: string,
    options: (string | null)[],
  ): Promise<string | null> {
    let timer: NodeJS.Timeout | undefined;
    try {
      const { hint } = await Promise.race([
        this.llm.generateJson({
          system: `You are the "Ask the AI" lifeline in an English-learning quiz game.
Give ONE short hint (1-2 sentences, Vietnamese) that helps the player reason about the question.
NEVER state, quote or name the correct option or its letter/number, and do not say which option is right or wrong.
Reply with ONE JSON object only: {"hint":"..."}`,
          user: JSON.stringify({ question: prompt, options }),
          schema: MillionaireHintResult,
          fixture: "millionaire-hint",
          temperature: 0.4,
        }),
        new Promise<never>((_, reject) => {
          timer = setTimeout(() => reject(new Error("timeout")), AI_TIMEOUT_MS);
        }),
      ]);
      return hint.trim();
    } catch (e) {
      this.logger.warn(`AI lifeline lỗi: ${(e as Error).message}`);
      return null;
    } finally {
      clearTimeout(timer);
    }
  }

  private toGameDto(game: MillionaireGameEntity): MillionaireGameDto {
    const playing = game.status === "playing";
    const q = playing ? this.question(game) : null;
    const left = (l: Lifeline) => !game.lifelinesUsed.includes(l);
    return {
      id: game.id,
      status: game.status,
      index: game.index,
      question: q ? { id: q.id, prompt: q.prompt, options: q.options } : null,
      prize: game.prize,
      ladder: [...PRIZES],
      safeIndexes: [...SAFE_HAVENS],
      lifelines: { fifty: left("fifty"), audience: left("audience"), ai: left("ai") },
    };
  }
}
