import { isQuizBankFile } from "@modules/assessment/seeding/load-test-files";
import { PracticeQuestionEntity } from "@modules/practice/entities/practice-question.entity";
import { type INestApplicationContext, Logger } from "@nestjs/common";
import * as fs from "fs";
import * as path from "path";
import { DataSource, In, IsNull, Not } from "typeorm";
import {
  type BankQuestionSeed,
  parseQuizBank,
} from "./seeding/parse-quiz-bank";
import { seedError } from "@modules/assessment/seeding/seed-error";

function loadBankFiles(dir: string): BankQuestionSeed[] {
  if (!fs.existsSync(dir)) return [];
  const errors: string[] = [];
  const out: BankQuestionSeed[] = [];
  for (const file of fs.readdirSync(dir).filter(isQuizBankFile).sort()) {
    const source = `seed/tests/${file}`;
    try {
      const raw: unknown = JSON.parse(
        fs.readFileSync(path.join(dir, file), "utf8"),
      );
      out.push(...parseQuizBank(raw, source));
    } catch (e) {
      errors.push(
        e instanceof SyntaxError
          ? `${source}: JSON hỏng (${e.message})`
          : (e as Error).message,
      );
    }
  }
  if (errors.length > 0) {
    throw seedError(
      `Seed ngân hàng luyện quiz thất bại, chưa ghi gì vào DB:\n${errors.join("\n")}`,
    );
  }
  return out;
}

/**
 * Chạy bởi src/seed.ts: nạp seed/tests/quiz-bank*.json vào practice_question (origin = bank).
 * Upsert theo vị trí câu; đổi nội dung câu thì xoá lời giải thích đã cache; câu không còn trong
 * file bị xoá mềm. Một transaction.
 */
export default async function seed(
  app: INestApplicationContext,
  dataDir: string,
): Promise<void> {
  const logger = new Logger("PracticeSeed");
  const questions = loadBankFiles(path.join(dataDir, "tests"));
  if (questions.length === 0) {
    logger.warn("Không có seed/tests/quiz-bank*.json, bỏ qua");
    return;
  }
  const codes = questions.map((q) => q.code);
  const { changed, retired } = await app
    .get(DataSource)
    .transaction(async (m) => {
      const existing = await m.find(PracticeQuestionEntity, {
        where: { origin: "bank" },
        withDeleted: true,
        select: { ma: true, contentHash: true },
      });
      const oldHash = new Map(existing.map((e) => [e.ma, e.contentHash]));
      const now = new Date();
      await m.upsert(
        PracticeQuestionEntity,
        questions.map((q) => ({
          ma: q.code,
          origin: "bank" as const,
          type: q.type,
          prompt: q.prompt,
          options: q.options,
          answer: q.answer,
          tags: q.tags,
          contentHash: q.contentHash,
          updatedAt: now,
          deletedAt: null,
        })),
        ["ma"],
      );
      const stale = questions
        .filter(
          (q) => oldHash.has(q.code) && oldHash.get(q.code) !== q.contentHash,
        )
        .map((q) => q.code);
      if (stale.length > 0) {
        await m.update(
          PracticeQuestionEntity,
          { ma: In(stale) },
          { explanations: {} },
        );
      }
      const gone = await m.softDelete(PracticeQuestionEntity, {
        origin: "bank",
        ma: Not(In(codes)),
        deletedAt: IsNull(),
      });
      return { changed: stale.length, retired: gone.affected ?? 0 };
    });
  logger.log(
    `Đã nạp ${questions.length} câu luyện (đổi nội dung ${changed}, xoá mềm ${retired})`,
  );
}
