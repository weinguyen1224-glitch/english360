import { buildStats } from "./build-stats";

describe("buildStats", () => {
  it("chưa làm bài nào → band null, danh sách rỗng", () => {
    expect(buildStats([], [])).toEqual({
      bandBySkill: { R: null, L: null, W: null, S: null },
      history: [],
      weakTags: [],
    });
  });

  it("bandBySkill lấy bài nộp gần nhất của mỗi kỹ năng; history giữ thứ tự thời gian", () => {
    const stats = buildStats(
      [
        { skill: "reading", band: 6, submittedAt: new Date("2026-11-01T00:00:00Z") },
        { skill: "listening", band: 7, submittedAt: new Date("2026-11-02T00:00:00Z") },
        { skill: "reading", band: 6.5, submittedAt: new Date("2026-11-03T00:00:00Z") },
      ],
      [],
    );
    expect(stats.bandBySkill).toEqual({ R: 6.5, L: 7, W: null, S: null });
    expect(stats.history).toEqual([
      { date: "2026-11-01T00:00:00.000Z", skill: "R", band: 6 },
      { date: "2026-11-02T00:00:00.000Z", skill: "L", band: 7 },
      { date: "2026-11-03T00:00:00.000Z", skill: "R", band: 6.5 },
    ]);
  });

  it("weakTags: accuracy 0–1 làm tròn 2 chữ số, kèm số câu", () => {
    const stats = buildStats([], [
      { tag: "detail", total: 6, correct: 1 },
      { tag: "main-idea", total: 9, correct: 6 },
    ]);
    expect(stats.weakTags).toEqual([
      { tag: "detail", accuracy: 0.17, count: 6 },
      { tag: "main-idea", accuracy: 0.67, count: 9 },
    ]);
  });
});
