import type {
  PublicQuestionDto,
  TestDetailDto,
  TestSectionDto,
  TestSummaryDto,
} from "@modules/assessment/dto/test.dto";
import type { QuestionEntity } from "@modules/assessment/entities/question.entity";
import type { SectionEntity } from "@modules/assessment/entities/section.entity";
import type { TestEntity } from "@modules/assessment/entities/test.entity";

const byPosition = (a: { position: number }, b: { position: number }): number =>
  a.position - b.position;

/**
 * Chỉ chép các field được phép (whitelist): answer, tags và field nội bộ
 * không thể lọt ra kể cả khi entity có thêm cột mới.
 */
export function toPublicQuestion(q: QuestionEntity): PublicQuestionDto {
  return {
    id: q.id,
    position: q.position,
    type: q.type,
    prompt: q.prompt,
    ...(q.options ? { options: [...q.options] } : {}),
    ...(q.type === "essay" && q.taskType ? { taskType: q.taskType } : {}),
    ...(q.type === "speaking"
      ? {
          ...(q.part !== null ? { part: q.part } : {}),
          ...(q.prepSec !== null ? { prepSec: q.prepSec } : {}),
          ...(q.speakSec !== null ? { speakSec: q.speakSec } : {}),
        }
      : {}),
  };
}

function toSection(s: SectionEntity): TestSectionDto {
  return {
    id: s.id,
    position: s.position,
    title: s.title,
    passage: s.passage,
    audioUrl: s.audioUrl,
    questions: [...(s.questions ?? [])].sort(byPosition).map(toPublicQuestion),
  };
}

export function toTestDetail(t: TestEntity): TestDetailDto {
  return {
    id: t.id,
    slug: t.slug,
    title: t.title,
    skill: t.skill,
    level: t.level,
    durationMin: t.durationMin,
    sections: [...(t.sections ?? [])].sort(byPosition).map(toSection),
  };
}

export function toTestSummary(
  t: TestEntity,
  questionCount: number,
): TestSummaryDto {
  return {
    id: t.id,
    slug: t.slug,
    title: t.title,
    skill: t.skill,
    level: t.level,
    durationMin: t.durationMin,
    questionCount,
  };
}
