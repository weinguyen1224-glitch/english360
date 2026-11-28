import type { GrammarDetailDto } from "@modules/grammar/dto/grammar.dto";
import type { GrammarRepository } from "@modules/grammar/repositories/grammar.repository";
import { NotFoundException } from "@nestjs/common";
import * as fs from "fs";
import * as path from "path";
import { GrammarService } from "./grammar.service";

/** Repo giả đọc thẳng file seed thật. */
const SEED: GrammarDetailDto[] = JSON.parse(
  fs.readFileSync(
    path.join(__dirname, "../../../../seed/grammar/grammar-structures.json"),
    "utf8",
  ),
);
const repo = {
  findSummaries: () => Promise.resolve(structuredClone(SEED)),
  findDetail: (slug: string) =>
    Promise.resolve(structuredClone(SEED.find((g) => g.slug === slug) ?? null)),
} as unknown as GrammarRepository;

describe("GrammarService", () => {
  const service = new GrammarService(repo);

  it("seed có ít nhất 40 cấu trúc, slug không trùng", () => {
    expect(SEED.length).toBeGreaterThanOrEqual(40);
    expect(new Set(SEED.map((g) => g.slug)).size).toBe(SEED.length);
  });

  describe("search", () => {
    it("không truyền q => trả toàn bộ, sắp theo group rồi title, chỉ field tóm tắt", async () => {
      const all = await service.search({});
      expect(all).toHaveLength(SEED.length);
      const keys = all.map((g) => `${g.group}|${g.title}`);
      expect(keys).toEqual([...keys].sort((a, b) => a.localeCompare(b, "vi")));
      expect(Object.keys(all[0]).sort()).toEqual(["group", "slug", "title"]);
    });

    it("tìm không dấu, không phân biệt hoa thường (tiếng Việt)", async () => {
      const slugs = (await service.search({ q: "HIEN TAI hoan thanh" })).map(
        (g) => g.slug,
      );
      expect(slugs).toContain("present-perfect");
    });

    it("tìm bằng tiếng Anh, khớp một phần", async () => {
      const slugs = (await service.search({ q: "conditional" })).map(
        (g) => g.slug,
      );
      expect(slugs).toContain("second-conditional");
      expect(slugs).not.toContain("present-perfect");
    });

    it("lọc theo group", async () => {
      const group = "Câu điều kiện (Conditionals)";
      const groups = new Set(
        (await service.search({ group })).map((g) => g.group),
      );
      expect([...groups]).toEqual([group]);
    });

    it("không khớp gì => mảng rỗng", async () => {
      expect(await service.search({ q: "zzzz-khong-co" })).toEqual([]);
    });
  });

  describe("findBySlug", () => {
    it("trả chi tiết đủ field, có 3 câu hỏi gợi ý", async () => {
      const detail = await service.findBySlug("present-perfect");
      expect(detail.slug).toBe("present-perfect");
      expect(detail.examples.length).toBeGreaterThan(0);
      expect(detail.commonMistakes.length).toBeGreaterThan(0);
      expect(detail.suggestedQuestions).toHaveLength(3);
    });

    it("slug không tồn tại => 404", async () => {
      await expect(service.findBySlug("khong-ton-tai")).rejects.toThrow(
        NotFoundException,
      );
    });
  });
});
