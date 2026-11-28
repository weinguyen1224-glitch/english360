import * as fs from "fs";
import * as path from "path";
import { parseGrammarFile } from "./parse-grammar-file";

const item = (over: Record<string, unknown> = {}) => ({
  slug: "present-simple",
  title: "Present Simple (Hiện tại đơn)",
  group: "Thì (Tenses)",
  formula: "S + V(s/es)",
  usage: "Thói quen",
  examples: ["Water boils at 100°C."],
  commonMistakes: ["Quên -s."],
  suggestedQuestions: ["a?", "b?", "c?"],
  ...over,
});

describe("parseGrammarFile", () => {
  it("đọc mảng cấu trúc hợp lệ, trim chuỗi", () => {
    const [g] = parseGrammarFile([item({ title: "  Present Simple  " })], "f.json");
    expect(g.title).toBe("Present Simple");
  });

  it("gom mọi lỗi của file rồi mới báo", () => {
    expect(() =>
      parseGrammarFile(
        [item({ slug: "Bad Slug" }), item({ slug: "x", formula: "" }), item({ slug: "y", suggestedQuestions: ["a?"] })],
        "f.json",
      ),
    ).toThrow(/\[0\]\.slug[\s\S]*\[1\]\.formula[\s\S]*\[2\]\.suggestedQuestions cần đúng 3/);
  });

  it("slug trùng trong file hoặc với file trước => lỗi", () => {
    const seen = new Map<string, string>();
    parseGrammarFile([item()], "a.json", seen);
    expect(() => parseGrammarFile([item()], "b.json", seen)).toThrow(/trùng với a\.json\[0\]/);
  });

  it("không phải mảng => lỗi", () => {
    expect(() => parseGrammarFile({}, "f.json")).toThrow(/phải là mảng/);
  });

  it("file thật seed/grammar/grammar-structures.json hợp lệ, có ít nhất 40 cấu trúc", () => {
    const file = path.join(__dirname, "../../../../seed/grammar/grammar-structures.json");
    const out = parseGrammarFile(JSON.parse(fs.readFileSync(file, "utf8")), "grammar-structures.json");
    expect(out.length).toBeGreaterThanOrEqual(40);
    expect(new Set(out.map((g) => g.slug)).size).toBe(out.length);
  });
});
