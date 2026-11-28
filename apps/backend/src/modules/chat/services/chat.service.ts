import { t } from "@common/i18n/t";
import { LlmService, type ChatMessage } from "@modules/ai/services/llm.service";
import type { AttemptExplainLang } from "@modules/assessment/dto/attempt.dto";
import {
  cleanTopic,
  parseQuizIntent,
  type QuizIntent,
} from "@modules/chat/common/quiz-intent";
import {
  ChatFollowupResult,
  type ChatContextDto,
  type ChatMessageDto,
  type ConversationDto,
  type SendMessageDto,
} from "@modules/chat/dto/chat.dto";
import { ChatMessageEntity } from "@modules/chat/entities/chat-message.entity";
import { ConversationEntity } from "@modules/chat/entities/conversation.entity";

import { Injectable, Logger, NotFoundException } from "@nestjs/common";
import { InjectRepository } from "@nestjs/typeorm";
import { randomUUID } from "node:crypto";
import { Repository } from "typeorm";

export const HISTORY_LIMIT = 20;
export const TITLE_MAX = 60;

const LANG_NAME: Record<AttemptExplainLang, string> = {
  vi: "Vietnamese",
  en: "English",
};


export function tutorSystemPrompt(
  lang: AttemptExplainLang,
  extra: string[],
): string {
  return [
    `You are a friendly, patient English tutor for Vietnamese learners (IELTS/TOEIC level).`,
    `- Always answer in ${LANG_NAME[lang]} (English examples stay in English).`,
    `- When the learner writes an English sentence with mistakes, first show the corrected sentence, then briefly explain each mistake.`,
    `- Only help with learning English (grammar, vocabulary, pronunciation, writing, speaking, exams, English-speaking culture). Politely refuse anything else and steer back to English.`,
    `- Keep answers concise. Markdown is allowed (lists, bold, short tables).`,
    ...extra,
  ].join("\n");
}

export type ChatEvent =
  | { delta: string }
  | { done: true; messageId: string; suggestions: string[]; quiz?: QuizIntent }
  | { error: string };

@Injectable()
export class ChatService {
  private readonly logger = new Logger(ChatService.name);

  constructor(
    @InjectRepository(ConversationEntity)
    private readonly conversations: Repository<ConversationEntity>,
    @InjectRepository(ChatMessageEntity)
    private readonly messages: Repository<ChatMessageEntity>,

    private readonly llm: LlmService,
  ) {}

  async create(userId: string, title?: string): Promise<ConversationDto> {
    const conv = await this.conversations.save(
      this.conversations.create({
        ma: `CONV:${randomUUID()}`,
        userId,
        title: title?.trim().slice(0, TITLE_MAX) || null,
      }),
    );
    return toConversationDto(conv);
  }

  async list(userId: string): Promise<ConversationDto[]> {
    const rows = await this.conversations.find({
      where: { userId },
      order: { updatedAt: "DESC" },
    });
    return rows.map(toConversationDto);
  }

  async history(userId: string, id: string): Promise<ChatMessageDto[]> {
    await this.findOwned(userId, id);
    const rows = await this.messages.find({
      where: { conversationId: id },
      order: { createdAt: "ASC", stt: "ASC" },
    });
    return rows.map((m) => ({
      id: m.id,
      role: m.role,
      content: m.content,
      createdAt: m.createdAt,
    }));
  }

  async findOwned(userId: string, id: string): Promise<ConversationEntity> {
    const conv = await this.conversations.findOne({ where: { id, userId } });
    if (!conv)
      throw new NotFoundException(
        t("errors.chat.conversationNotFound", { id }),
      );
    return conv;
  }

  /** Lưu tin người dùng, stream câu trả lời, lưu câu trả lời, rồi phát sự kiện done. */
  async *send(
    conv: ConversationEntity,
    dto: SendMessageDto,
  ): AsyncIterable<ChatEvent> {
    const content = dto.content.trim();
    await this.messages.save(
      this.messages.create({
        ma: `MSG:${randomUUID()}`,
        conversationId: conv.id,
        role: "user",
        content,
      }),
    );
    if (!conv.title) {
      conv.title = content.replace(/\s+/g, " ").slice(0, TITLE_MAX);
    }
    // Đẩy updatedAt để danh sách "mới nhất trước" đúng.
    await this.conversations.update(conv.id, {
      title: conv.title,
      updatedAt: new Date(),
    });

    const history = await this.messages.find({
      where: { conversationId: conv.id },
      order: { createdAt: "DESC", stt: "DESC" },
      take: HISTORY_LIMIT,
    });
    const extra = contextLines(dto.context);
    const prompt: ChatMessage[] = [
      { role: "system", content: tutorSystemPrompt(dto.explainLang, extra) },
      ...history.reverse().map((m) => ({ role: m.role, content: m.content })),
    ];

    let answer = "";
    try {
      for await (const delta of this.llm.chat(prompt, { temperature: 0.5 })) {
        if (!delta) continue;
        answer += delta;
        yield { delta };
      }
    } catch (e) {
      this.logger.warn(`Chat stream lỗi: ${(e as Error).message}`);
      if (!answer) {
        yield { error: t("errors.chat.streamFailed") };
        return;
      }
    }

    const saved = await this.messages.save(
      this.messages.create({
        ma: `MSG:${randomUUID()}`,
        conversationId: conv.id,
        role: "assistant",
        content: answer.trim(),
      }),
    );
    const { suggestions, quiz } = await this.followup(
      content,
      answer,
      dto.explainLang,
    );
    yield {
      done: true,
      messageId: saved.id,
      suggestions,
      ...(quiz ? { quiz } : {}),
    };
  }

  /**
   * Một lần generateJson rẻ. Regex lọc trước ý định quiz; chỉ khi khớp mới hỏi LLM topic (tiếng Anh).
   * LLM lỗi => suggestions [] và quiz theo regex; không bao giờ làm hỏng sự kiện done.
   */
  private async followup(
    question: string,
    answer: string,
    lang: AttemptExplainLang,
  ): Promise<{ suggestions: string[]; quiz: QuizIntent | null }> {
    const regexQuiz = parseQuizIntent(question);
    const quizRule = regexQuiz
      ? `,"quiz":{"topic":"...","count":N}} where quiz.topic is the English name of the topic the learner wants a quiz about (max 60 chars, letters/digits/spaces/hyphens, e.g. "present perfect") and count 1-15 (default 10).`
      : `}.`;
    try {
      const r = await this.llm.generateJson({
        system: `You analyse one turn of an English-tutoring chat.
Return ONE JSON object: {"suggestions":[3 short follow-up messages the learner might send next, in ${LANG_NAME[lang]}]${quizRule}`,
        user: JSON.stringify({
          learner: question,
          tutor: answer.slice(0, 2000),
        }),
        schema: ChatFollowupResult,
        fixture: "chat-followup",
        temperature: 0.3,
      });
      const topic = r.quiz?.topic ? cleanTopic(r.quiz.topic) : "";
      return {
        suggestions: r.suggestions
          .map((s) => s.trim())
          .filter(Boolean)
          .slice(0, 3),
        // Số câu người dùng gõ rõ ràng => tin regex; topic ưu tiên bản tiếng Anh của LLM.
        quiz: regexQuiz && { topic: topic || regexQuiz.topic, count: regexQuiz.count },
      };
    } catch (e) {
      this.logger.warn(`Chat followup lỗi: ${(e as Error).message}`);
      return { suggestions: [], quiz: regexQuiz };
    }
  }
}

/** Ngữ cảnh tuỳ chọn, chỉ là gợi ý trong prompt (không tra DB). */
function contextLines(ctx?: ChatContextDto): string[] {
  const lines: string[] = [];
  if (ctx?.grammarSlug)
    lines.push(`User is asking about grammar structure "${ctx.grammarSlug}".`);
  if (ctx?.questionId)
    lines.push(
      `User is asking about an exam question they just practised; guide them to the answer instead of just giving it.`,
    );
  return lines;
}

export function toConversationDto(c: ConversationEntity): ConversationDto {
  return {
    id: c.id,
    title: c.title,
    createdAt: c.createdAt,
    updatedAt: c.updatedAt,
  };
}
