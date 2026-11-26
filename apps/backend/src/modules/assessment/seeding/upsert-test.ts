import { QuestionEntity } from "@modules/assessment/entities/question.entity";
import { SectionEntity } from "@modules/assessment/entities/section.entity";
import { TestEntity } from "@modules/assessment/entities/test.entity";
import { type EntityManager, In, Like, MoreThan, Not } from "typeorm";
import type { TestSeed } from "./parse-test-file";

/**
 * Khoá ổn định cho từng dòng: chạy seed lại cập nhật đúng dòng cũ, id câu hỏi không đổi.
 * Lưu ý: id gắn với VỊ TRÍ câu trong file. Chèn hoặc đổi thứ tự câu sẽ làm nội dung dưới id cũ
 * đổi theo; muốn thêm câu thì thêm vào cuối section.
 */
export const testCode = (slug: string): string => `TEST:${slug}`;
export const sectionCode = (slug: string, s: number): string => `${slug}:s${s}`;
export const questionCode = (slug: string, s: number, q: number): string =>
  `${slug}:s${s}:q${q}`;

export interface UpsertStats {
  sections: number;
  questions: number;
}

/**
 * Ghi 1 đề (gọi trong transaction). Section/câu hỏi bị bỏ khỏi file thì xoá mềm, không xoá hẳn,
 * để bài làm cũ (H2) vẫn tham chiếu được.
 */
export async function upsertTest(
  m: EntityManager,
  seed: TestSeed,
): Promise<UpsertStats> {
  const now = new Date();
  await m.upsert(
    TestEntity,
    {
      ma: testCode(seed.slug),
      slug: seed.slug,
      title: seed.title,
      skill: seed.skill,
      level: seed.level,
      durationMin: seed.durationMin,
      updatedAt: now,
      deletedAt: null as unknown as Date,
    },
    ["slug"],
  );
  const test = await m.findOneOrFail(TestEntity, {
    where: { slug: seed.slug },
    withDeleted: true,
  });

  await m.upsert(
    SectionEntity,
    seed.sections.map((s, i) => ({
      ma: sectionCode(seed.slug, i + 1),
      testId: test.id,
      position: i + 1,
      title: s.title,
      passage: s.passage,
      audioUrl: s.audioUrl,
      updatedAt: now,
      deletedAt: null,
    })),
    ["ma"],
  );
  const sections = await m.find(SectionEntity, {
    where: { testId: test.id },
    withDeleted: true,
  });
  const sectionIdAt = new Map(sections.map((s) => [s.position, s.id]));

  let questions = 0;
  for (const [i, s] of seed.sections.entries()) {
    const sectionId = sectionIdAt.get(i + 1);
    await m.upsert(
      QuestionEntity,
      s.questions.map((q, j) => ({
        ma: questionCode(seed.slug, i + 1, j + 1),
        sectionId,
        position: j + 1,
        ...q,
        updatedAt: now,
        deletedAt: null,
      })),
      ["ma"],
    );
    await m.softDelete(QuestionEntity, {
      sectionId,
      position: MoreThan(s.questions.length),
    });
    questions += s.questions.length;
  }

  const removed = sections
    .filter((s) => s.position > seed.sections.length)
    .map((s) => s.id);
  if (removed.length > 0) {
    await m.softDelete(QuestionEntity, { sectionId: In(removed) });
    await m.softDelete(SectionEntity, { id: In(removed) });
  }
  return { sections: seed.sections.length, questions };
}

/** Xoá mềm các đề do seed tạo (ma "TEST:…") mà không còn file trong seed/tests. Trả về slug đã xoá. */
export async function retireMissingTests(
  m: EntityManager,
  keepSlugs: string[],
): Promise<string[]> {
  const stale = await m.find(TestEntity, {
    where: { ma: Like("TEST:%"), slug: Not(In(keepSlugs)) },
    select: { id: true, slug: true },
  });
  if (stale.length > 0) {
    await m.softDelete(TestEntity, { id: In(stale.map((t) => t.id)) });
  }
  return stale.map((t) => t.slug);
}
