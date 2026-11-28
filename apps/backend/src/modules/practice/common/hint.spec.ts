import {
  fallbackHint,
  hintLeaksAnswer,
  hintSystemPrompt,
  hintUserPrompt,
  numberParagraphs,
} from "./hint";

describe("hintLeaksAnswer", () => {
  it.each([
    ["Đáp án là were.", ["were"]],
    ["Think about 'HAS LIVED' here", ["has lived"]],
    ["Câu trả lời: twelve books", ["12", "twelve"]],
    ["Chọn  has   lived  nhé", ["has lived"]],
    ["Đây là câu TRUE vì bài nói rõ.", ["TRUE"]],
    ["Đáp án NOT GIVEN.", ["NOT GIVEN"]],
    ["Câu này là Not Given vì bài không nói.", ["NOT GIVEN"]],
    ["the answer is not given in the text", ["NOT GIVEN"]],
    ["The statement is False.", ["FALSE"]],
    ["Yes, the writer agrees.", ["YES"]],
    ["Đáp án là B.", ["B"]],
    ["Hãy chọn phương án B nhé", ["B"]],
    ["Bạn nên điền 'at' vào chỗ trống.", ["at"]],
    ["Fill in: ii", ["ii"]],
  ])("detects %p", (hint, answers) => {
    expect(hintLeaksAnswer(hint, answers)).toBe(true);
  });

  it.each([
    ["That sentence matters; what comes after the gap?", ["at"]],
    ["Câu điều kiện loại 2 dùng quá khứ giả định.", ["were"]],
    ["Is it true that the passage says so? Check paragraph 2.", ["TRUE"]],
    ["There is no need to rush; read paragraph [3].", ["NO"]],
    ["Look at the word after the gap; a preposition fits.", ["at"]],
    ["This is a question about the main idea.", ["A"]],
    ["I think you should compare paragraph [2] carefully.", ["I"]],
    ["Đây là dạng True/False/Not Given, hãy so sánh kỹ.", ["NOT GIVEN"]],
    ["Tìm từ đồng nghĩa với 'borrow' trong đoạn [1].", ["12"]],
    ["Any hint", []],
    ["Đây là dạng TRUE/FALSE/NOT GIVEN, hãy so sánh kỹ.", ["NOT GIVEN"]],
    ["A YES / NO / NOT GIVEN question: compare carefully.", ["NO"]],
  ])("does not flag %p", (hint, answers) => {
    expect(hintLeaksAnswer(hint, answers)).toBe(false);
  });
});

describe("hint prompts", () => {
  it("forbids revealing the answer and passes it only as a secret", () => {
    const sys = hintSystemPrompt(1, "vi", true);
    expect(sys).toMatch(/NEVER reveal the correct answer/);
    expect(sys).toMatch(/Vietnamese/);
    const user = JSON.parse(
      hintUserPrompt({ type: "fill", prompt: "on the ___ floor", options: null, answer: ["third"], passage: "A\n\nB" }),
    );
    expect(user.secretCorrectAnswer_doNotReveal).toEqual(["third"]);
    expect(user.passage).toBe("[1] A\n\n[2] B");
  });

  it("level 2 points to paragraphs with a passage, to the rule without one", () => {
    expect(hintSystemPrompt(2, "en", true)).toMatch(/paragraph numbers/);
    expect(hintSystemPrompt(2, "en", false)).toMatch(/grammar point and its general pattern/);
  });

  it("forbids TFNG verdicts and exact forms", () => {
    const sys = hintSystemPrompt(2, "vi", true);
    expect(sys).toMatch(/never say or imply whether the passage confirms/);
    expect(sys).toMatch(/Do not give the exact form/);
  });

  it("numbers paragraphs and drops empty ones", () => {
    expect(numberParagraphs("One.\n\n\n  \nTwo.\r\n\r\nThree.")).toBe("[1] One.\n\n[2] Two.\n\n[3] Three.");
  });
});

describe("fallbackHint", () => {
  it.each([1, 2] as const)("level %s exists in both languages", (level) => {
    expect(fallbackHint(level, "vi", true)).not.toBe(fallbackHint(level, "en", true));
  });

  it("never names a TRUE/FALSE/NOT GIVEN verdict or a grammar answer", () => {
    for (const level of [1, 2] as const)
      for (const lang of ["vi", "en"] as const)
        for (const passage of [true, false]) {
          const h = fallbackHint(level, lang, passage);
          expect(hintLeaksAnswer(h, ["TRUE", "FALSE", "NOT GIVEN", "YES", "NO", "were", "has lived"])).toBe(false);
        }
  });
});
