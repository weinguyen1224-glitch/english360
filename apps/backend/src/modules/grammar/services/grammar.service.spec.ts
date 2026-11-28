import { NotFoundException } from "@nestjs/common";
import type { GrammarEntity } from "@modules/grammar/entities/grammar.entity";
import type { GrammarRepository } from "@modules/grammar/repositories/grammar.repository";
import { GrammarService } from "./grammar.service";

const row = {
  id: "g1",
  ma: "GRAMMAR:present-perfect",
  slug: "present-perfect",
  title: "Present Perfect (Hiện tại hoàn thành)",
  group: "Thì (Tenses)",
  position: 2,
  formula: "S + have/has + V3",
  usage: "Kết quả ở hiện tại",
  examples: ["I have lived here since 2015."],
  commonMistakes: ["Dùng với mốc quá khứ cụ thể."],
  suggestedQuestions: ["a?", "b?", "c?"],
} as GrammarEntity;

function setup() {
  const search = jest.fn((_q: string | null, _g: string | null) => Promise.resolve([row]));
  const findBySlug = jest.fn((_s: string) => Promise.resolve<GrammarEntity | null>(row));
  const service = new GrammarService({ search, findBySlug } as unknown as GrammarRepository);
  return { service, search, findBySlug };
}

describe("GrammarService", () => {
  it("search trả đúng 3 field tóm tắt", async () => {
    const { service } = setup();
    expect(await service.search({})).toEqual([
      { slug: "present-perfect", title: "Present Perfect (Hiện tại hoàn thành)", group: "Thì (Tenses)" },
    ]);
  });

  it("bỏ khoảng trắng thừa; q/group rỗng coi như không lọc", async () => {
    const { service, search } = setup();
    await service.search({ q: "  hien tai  ", group: "  " });
    expect(search).toHaveBeenCalledWith("hien tai", null);
  });

  it("findBySlug trả đủ chi tiết, không lộ field nội bộ", async () => {
    const { service } = setup();
    const d = await service.findBySlug("present-perfect");
    expect(d).toMatchObject({ formula: "S + have/has + V3", suggestedQuestions: ["a?", "b?", "c?"] });
    expect(d).not.toHaveProperty("id");
    expect(d).not.toHaveProperty("position");
  });

  it("slug không tồn tại => 404", async () => {
    const { service, findBySlug } = setup();
    findBySlug.mockResolvedValue(null);
    await expect(service.findBySlug("khong-co")).rejects.toBeInstanceOf(NotFoundException);
  });
});
