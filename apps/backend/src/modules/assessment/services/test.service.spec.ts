import { NotFoundException } from "@nestjs/common";
import type { TestEntity } from "@modules/assessment/entities/test.entity";
import type { TestRepository } from "@modules/assessment/repositories/test.repository";
import { TestService } from "./test.service";

const entity = { id: "t1", slug: "reading-01", title: "T", skill: "reading", level: "B2", durationMin: 60, sections: [] } as unknown as TestEntity;

const makeService = (over: Partial<Record<keyof TestRepository, jest.Mock>> = {}) => {
  const repo = {
    findPageWithQuestionCount: jest.fn().mockResolvedValue({ rows: [{ test: entity, questionCount: 40 }], total: 41 }),
    findDetail: jest.fn().mockResolvedValue(entity),
    ...over,
  };
  return { service: new TestService(repo as unknown as TestRepository), repo };
};

describe("TestService.list", () => {
  it("mặc định trang 1, 20 đề; tính totalPages", async () => {
    const { service, repo } = makeService();
    const page = await service.list({});
    expect(repo.findPageWithQuestionCount).toHaveBeenCalledWith({ skill: undefined, level: undefined }, 1, 20);
    expect(page).toMatchObject({ total: 41, page: 1, size: 20, totalPages: 3 });
    expect(page.items[0]).toMatchObject({ slug: "reading-01", questionCount: 40 });
  });

  it("chuyển bộ lọc skill, level và phân trang xuống repository", async () => {
    const { service, repo } = makeService();
    await service.list({ skill: "listening", level: "C1", page: 3, size: 5 });
    expect(repo.findPageWithQuestionCount).toHaveBeenCalledWith({ skill: "listening", level: "C1" }, 3, 5);
  });

  it("không có đề => totalPages 0", async () => {
    const { service } = makeService({ findPageWithQuestionCount: jest.fn().mockResolvedValue({ rows: [], total: 0 }) });
    expect(await service.list({})).toMatchObject({ items: [], total: 0, totalPages: 0 });
  });
});

describe("TestService.findDetail", () => {
  it("trả chi tiết đề đã bỏ đáp án", async () => {
    const { service, repo } = makeService();
    expect(await service.findDetail("t1")).toMatchObject({ id: "t1", sections: [] });
    expect(repo.findDetail).toHaveBeenCalledWith("t1");
  });

  it("không có đề => 404", async () => {
    const { service } = makeService({ findDetail: jest.fn().mockResolvedValue(null) });
    await expect(service.findDetail("x")).rejects.toThrow(NotFoundException);
  });
});
