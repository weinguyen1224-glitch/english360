import { BadRequestException, NotFoundException } from "@nestjs/common";
import { BaseService } from "../base-service";

class Svc extends BaseService<any, any, any> {}

describe("BaseService", () => {
  let repo: Record<string, jest.Mock>;
  let svc: Svc;
  beforeEach(() => {
    repo = {
      getById: jest.fn(),
      getByMa: jest.fn(),
      updateById: jest.fn(),
      deleteById: jest.fn(),
      count: jest.fn().mockResolvedValue(2),
      findMetadataColumn: jest.fn(),
      getMany: jest.fn().mockResolvedValue([]),
    };
    svc = new Svc(repo as any);
  });

  it("getById/getByMa throw NotFound when missing", async () => {
    repo.getById.mockResolvedValue(null);
    repo.getByMa.mockResolvedValue(null);
    await expect(svc.getById(1)).rejects.toThrow(NotFoundException);
    await expect(svc.getByMa("x")).rejects.toThrow(NotFoundException);
  });

  it("update rejects empty body, NotFound when missing", async () => {
    await expect(svc.update(1, {})).rejects.toThrow(BadRequestException);
    repo.updateById.mockResolvedValue(null);
    await expect(svc.update(1, { a: 1 })).rejects.toThrow(NotFoundException);
  });

  it("delete throws NotFound when nothing affected", async () => {
    repo.deleteById.mockResolvedValue({ affected: 0 });
    await expect(svc.delete(1)).rejects.toThrow(NotFoundException);
    repo.deleteById.mockResolvedValue({ affected: 1 });
    await expect(svc.delete(1)).resolves.toEqual({ affected: 1 });
  });

  it("getMany passes parsed query to repository", async () => {
    const dto: any = {
      getParsedFilter: () => ({ a: 1 }),
      getParsedSort: () => ({ a: 1 }),
      getParsedSelect: () => ["a"],
      getParsedPopulate: () => [],
      limit: 5,
      offset: 10,
    };
    await svc.getMany(dto);
    expect(repo.getMany).toHaveBeenCalledWith(
      { a: 1 },
      { sort: { a: 1 }, select: ["a"], populate: [], limit: 5, offset: 10 },
    );
  });

  describe("getEnumStats", () => {
    const dto = (select: string[]): any => ({
      getParsedFilter: () => ({}),
      getParsedSelect: () => select,
    });
    it("validates select field", async () => {
      await expect(svc.getEnumStats(dto([]))).rejects.toThrow(BadRequestException);
      await expect(svc.getEnumStats(dto(["a", "b"]))).rejects.toThrow(BadRequestException);
      repo.findMetadataColumn.mockReturnValue(undefined);
      await expect(svc.getEnumStats(dto(["a"]))).rejects.toThrow(/does not exist/);
      repo.findMetadataColumn.mockReturnValue({});
      await expect(svc.getEnumStats(dto(["a"]))).rejects.toThrow(/not an enum/);
    });
    it("counts each enum value", async () => {
      repo.findMetadataColumn.mockReturnValue({ enum: { X: "x", Y: "y" } });
      await expect(svc.getEnumStats(dto(["a"]))).resolves.toEqual({
        field: "a",
        counts: { x: 2, y: 2 },
        total: 4,
      });
    });
  });
});
