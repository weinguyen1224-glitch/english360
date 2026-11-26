import { NotFoundException } from "@nestjs/common";
import { GrammarService } from "./grammar.service";

describe("GrammarService (hợp đồng API, dữ liệu mẫu)", () => {
  const service = new GrammarService();

  describe("search", () => {
    it("không truyền q => trả toàn bộ, sắp theo group rồi title", () => {
      const all = service.search({});
      expect(all.length).toBeGreaterThanOrEqual(3);
      const keys = all.map((g) => `${g.group}|${g.title}`);
      expect(keys).toEqual([...keys].sort((a, b) => a.localeCompare(b)));
    });

    it("chỉ trả field tóm tắt { slug, title, group }", () => {
      for (const item of service.search({})) {
        expect(Object.keys(item).sort()).toEqual(["group", "slug", "title"]);
      }
    });

    it("tìm không dấu, không phân biệt hoa thường (tiếng Việt)", () => {
      const slugs = service.search({ q: "HIEN TAI hoan thanh" }).map((g) => g.slug);
      expect(slugs).toContain("present-perfect");
    });

    it("tìm bằng tiếng Anh, khớp một phần", () => {
      const slugs = service.search({ q: "conditional" }).map((g) => g.slug);
      expect(slugs).toContain("conditional-type-2");
      expect(slugs).not.toContain("present-perfect");
    });

    it("lọc theo group", () => {
      const groups = new Set(service.search({ group: "Câu điều kiện" }).map((g) => g.group));
      expect([...groups]).toEqual(["Câu điều kiện"]);
    });

    it("không khớp gì => mảng rỗng", () => {
      expect(service.search({ q: "zzzz-khong-co" })).toEqual([]);
    });
  });

  describe("findBySlug", () => {
    it("trả chi tiết đủ field, có 3 câu hỏi gợi ý", () => {
      const detail = service.findBySlug("present-perfect");
      expect(detail).toMatchObject({ slug: "present-perfect", group: "Thì" });
      expect(detail.examples.length).toBeGreaterThan(0);
      expect(detail.commonMistakes.length).toBeGreaterThan(0);
      expect(detail.suggestedQuestions).toHaveLength(3);
    });

    it("slug không tồn tại => 404", () => {
      expect(() => service.findBySlug("khong-ton-tai")).toThrow(NotFoundException);
    });

    it("trả bản sao, sửa kết quả không ảnh hưởng dữ liệu gốc", () => {
      const a = service.findBySlug("present-perfect");
      a.examples.push("mutated");
      expect(service.findBySlug("present-perfect").examples).not.toContain("mutated");
    });
  });
});
