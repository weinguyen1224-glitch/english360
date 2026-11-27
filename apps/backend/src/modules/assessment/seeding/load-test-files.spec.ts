import * as fs from "fs";
import * as os from "os";
import * as path from "path";
import { loadTestFiles } from "./load-test-files";

const minimal = (slug: string) => ({
  slug,
  title: "T",
  skill: "reading",
  level: "B1",
  durationMin: 20,
  sections: [{ passage: "P", questions: [{ type: "fill", prompt: "p", answer: "x" }] }],
});

describe("loadTestFiles", () => {
  let dir: string;
  beforeEach(() => {
    dir = fs.mkdtempSync(path.join(os.tmpdir(), "seed-tests-"));
  });
  afterEach(() => fs.rmSync(dir, { recursive: true, force: true }));

  const put = (name: string, content: unknown) =>
    fs.writeFileSync(path.join(dir, name), typeof content === "string" ? content : JSON.stringify(content));

  it("thư mục không tồn tại => báo lỗi (vd image Docker không có seed/), không im lặng", () => {
    expect(() => loadTestFiles(path.join(dir, "khong-co"))).toThrow(/khong-co/);
  });

  it("thư mục rỗng => không có đề", () => {
    expect(loadTestFiles(dir)).toEqual([]);
  });

  it("đọc mọi file .json theo thứ tự tên, bỏ qua file khác", () => {
    put("b.json", minimal("b-01"));
    put("a.json", minimal("a-01"));
    put("README.md", "# ghi chú");
    expect(loadTestFiles(dir).map((t) => t.slug)).toEqual(["a-01", "b-01"]);
  });

  it("bỏ qua quiz-bank*.json (ngân hàng luyện quiz, không phải đề)", () => {
    put("quiz-bank.json", { ...minimal("quiz-bank-01"), durationMin: 0 });
    put("reading-01.json", minimal("reading-01"));
    expect(loadTestFiles(dir).map((t) => t.slug)).toEqual(["reading-01"]);
  });

  it("gom lỗi của mọi file rồi mới báo, gồm cả JSON hỏng", () => {
    put("hong.json", "{ khong phai json");
    put("sai.json", { ...minimal("sai-01"), level: "Z9" });
    expect(() => loadTestFiles(dir)).toThrow(/hong\.json[\s\S]*sai\.json/);
  });

  it("2 file trùng slug => lỗi, nêu cả 2 tên file", () => {
    put("x.json", minimal("trung-01"));
    put("y.json", minimal("trung-01"));
    expect(() => loadTestFiles(dir)).toThrow(/trung-01[\s\S]*x\.json[\s\S]*y\.json/);
  });
});
