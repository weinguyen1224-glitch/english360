import { parseQuizIntent, type QuizIntent } from "./quiz-intent";

const CASES: [string, QuizIntent][] = [
  ["Tạo quiz 10 câu về thì hiện tại hoàn thành", { topic: "thì hiện tại hoàn thành", count: 10 }],
  ["tạo bài quiz 5 câu về câu điều kiện nhé", { topic: "câu điều kiện", count: 5 }],
  ["Cho mình 8 câu trắc nghiệm về thì quá khứ đơn", { topic: "thì quá khứ đơn", count: 8 }],
  ["tạo quiz về giới từ", { topic: "giới từ", count: 10 }],
  ["Làm cho tôi bài kiểm tra 12 câu chủ đề phrasal verbs", { topic: "phrasal verbs", count: 12 }],
  ["Create a quiz of 5 questions about phrasal verbs", { topic: "phrasal verbs", count: 5 }],
  ["create a 10-question quiz on the passive voice.", { topic: "the passive voice", count: 10 }],
  ["Make a quiz about articles please", { topic: "articles", count: 10 }],
  ["Give me a quiz with 7 questions on conditionals!", { topic: "conditionals", count: 7 }],
  ["quiz me on irregular verbs", { topic: "irregular verbs", count: 10 }],
];

describe("parseQuizIntent", () => {
  it("nhận đúng ít nhất 9/10 câu lệnh", () => {
    const ok = CASES.filter(([text, want]) => {
      const got = parseQuizIntent(text);
      return got?.topic.toLowerCase() === want.topic && got.count === want.count;
    });
    expect(ok.length).toBeGreaterThanOrEqual(9);
  });

  it("không nhận nhầm câu hỏi thường", () => {
    expect(parseQuizIntent("What is the present perfect?")).toBeNull();
    expect(parseQuizIntent("Câu này đúng không: I have went to school")).toBeNull();
  });

  it("giới hạn số câu tối đa 15", () => {
    expect(parseQuizIntent("tạo quiz 50 câu về modal verbs")?.count).toBe(15);
  });
});
