import type { AttemptExplainLang } from "@modules/assessment/dto/attempt.dto";
import {
  type CleanQuestion,
  cleanGeneratedQuiz,
  focusRotation,
  GeneratedQuiz,
  type GeneratedQuestion,
  quizSystemPrompt,
  quizUserPrompt,
} from "@modules/practice/common/quiz-generation";
import { LlmService } from "@modules/ai/services/llm.service";
import { Injectable, Logger } from "@nestjs/common";

/** Số lượt gọi LLM chạy song song khi sinh bù. */
const TOP_UP_CONCURRENCY = 6;
/** Nguồn ai sinh tối đa chừng này câu một phiên: chặn trên số lượt gọi LLM (1 + 14 lượt bù). */
export const AI_COUNT_MAX = 15;

/**
 * Sinh câu luyện bằng LLM. Gọi một lần xin đủ `count` câu; model hiện tại (chế độ JSON) thường
 * chỉ trả 1 câu, nên phần thiếu được sinh bù song song, mỗi lượt 1 câu nhắm một điểm ngữ pháp
 * khác nhau (xoay vòng `knownTags`) cho đa dạng. Lượt nào lỗi thì bỏ qua.
 */
@Injectable()
export class QuizGeneratorService {
  private readonly logger = new Logger(QuizGeneratorService.name);

  constructor(private readonly llm: LlmService) {}

  async generate(
    topic: string | null,
    count: number,
    lang: AttemptExplainLang,
    knownTags: readonly string[],
  ): Promise<CleanQuestion[]> {
    const want = Math.min(count, AI_COUNT_MAX);
    const system = quizSystemPrompt(lang, knownTags);
    const raw: GeneratedQuestion[] = [
      ...(await this.call(system, topic, want, null)),
    ];
    let clean = cleanGeneratedQuiz(raw, want);
    // Xoay điểm ngữ pháp từ một vị trí ngẫu nhiên để các phiên khác nhau không cùng một bộ.
    const offset = Math.floor(Math.random() * Math.max(knownTags.length, 1));
    const focuses = focusRotation(knownTags, want - clean.length, offset);
    for (let i = 0; i < focuses.length; i += TOP_UP_CONCURRENCY) {
      const wave = focuses.slice(i, i + TOP_UP_CONCURRENCY);
      const results = await Promise.all(
        wave.map((focus) => this.call(system, topic, 1, focus)),
      );
      raw.push(...results.flat());
      const before = clean.length;
      clean = cleanGeneratedQuiz(raw, want);
      // Cả lượt không thêm được câu nào (LLM lỗi/chỉ ra câu trùng): dừng, không đốt thêm lượt gọi.
      if (clean.length === before) break;
    }
    if (clean.length < want) {
      this.logger.warn(
        `AI sinh ${raw.length} câu, hợp lệ ${clean.length}/${want} (topic: ${topic ?? "-"})`,
      );
    }
    return clean;
  }

  /** Một lượt gọi LLM; lỗi (timeout, sai schema) thì trả rỗng để các lượt khác vẫn dùng được. */
  private async call(
    system: string,
    topic: string | null,
    count: number,
    focus: string | null,
  ): Promise<GeneratedQuestion[]> {
    try {
      const quiz = await this.llm.generateJson({
        system,
        user: quizUserPrompt(topic, count, focus),
        schema: GeneratedQuiz,
        fixture: "quiz",
        temperature: 0.8,
      });
      return quiz.questions;
    } catch (e) {
      this.logger.warn(`Lượt sinh câu AI lỗi: ${(e as Error).message}`);
      return [];
    }
  }
}
