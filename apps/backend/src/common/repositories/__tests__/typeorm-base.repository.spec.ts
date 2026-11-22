import { TypeOrmBaseRepository } from "../typeorm-base.repository";
import { FindOperator, Repository } from "typeorm";
import { BaseEntity } from "../../../config/entity/base-entity";

class TestEntity extends BaseEntity {
  ten: string;
  trangThai: string;
}

describe("TypeOrmBaseRepository", () => {
  let repository: TypeOrmBaseRepository<TestEntity>;
  let mockRepository: Repository<TestEntity>;

  beforeEach(() => {
    mockRepository = {
      find: jest.fn(),
      findOne: jest.fn(),
      create: jest.fn(),
      save: jest.fn(),
      update: jest.fn(),
      delete: jest.fn(),
      count: jest.fn(),
      metadata: {
        columns: [
          { propertyName: "stt" },
          { propertyName: "id" },
          { propertyName: "ten" },
          { propertyName: "trangThai" },
          { propertyName: "createdAt" },
        ],
        relations: [{ propertyName: "donVi" }, { propertyName: "nguoiTao" }],
      },
    } as any;

    repository = new TypeOrmBaseRepository<TestEntity>(mockRepository);
  });

  describe("assertAllowed", () => {
    it("rejects unknown column in filter", () => {
      expect(() => repository["buildWhere"]({ password: "x" } as any)).toThrow(
        /Invalid any name/,
      );
    });
    it("rejects unknown relation in populate", () => {
      expect(() =>
        repository["buildQueryOptions"]({ populate: ["secret"] } as any),
      ).toThrow(/Invalid relation/);
    });
  });

  describe("buildWhere", () => {
    it("should handle simple conditions", () => {
      const conditions = {
        ten: "Test",
        trangThai: "ACTIVE",
      };

      const result = repository["buildWhere"](conditions);
      expect(result).toEqual({
        ten: "Test",
        trangThai: "ACTIVE",
      });
    });

    it("should handle $and operator correctly", () => {
      const conditions = {
        $and: [{ ten: "Test1" }, { trangThai: "ACTIVE" }],
      };

      const result = repository["buildWhere"](conditions);
      expect(result).toEqual({
        ten: "Test1",
        trangThai: "ACTIVE",
      });
    });

    it("should handle $or operator correctly", () => {
      const conditions = {
        $or: [{ ten: "Test1" }, { ten: "Test2" }],
      };

      const result = repository["buildWhere"](conditions);
      expect(Array.isArray(result)).toBe(true);
      expect(result).toEqual([{ ten: "Test1" }, { ten: "Test2" }]);
    });

    it("should handle null values", () => {
      const conditions = {
        trangThai: null,
      };

      const result = repository["buildWhere"](conditions);
      expect(result).toHaveProperty("trangThai");
    });

    it("should handle criteria operators", () => {
      const conditions = {
        ten: { $like: "Test" },
      };

      const result = repository["buildWhere"](conditions);
      expect(result).toHaveProperty("ten");
    });
  });

  describe("buildWhere regressions", () => {
    const flat = (w: any) => (Array.isArray(w) ? w : [w]);

    it("keeps top-level fields next to $or", () => {
      const w = flat(
        repository["buildWhere"]({
          trangThai: "A",
          $or: [{ ten: "x" }, { ten: "y" }],
        } as any),
      );
      expect(w).toEqual([
        { trangThai: "A", ten: "x" },
        { trangThai: "A", ten: "y" },
      ]);
    });

    it("rejects empty $or", () => {
      expect(() => repository["buildWhere"]({ $or: [] } as any)).toThrow();
    });

    it("ANDs same field across $and instead of overwriting", () => {
      const w: any = repository["buildWhere"]({
        $and: [{ ten: { $gte: "a" } }, { ten: { $lte: "z" } }],
      } as any);
      expect(w.ten).toBeInstanceOf(FindOperator);
      expect(w.ten.type).toBe("and");
    });

    it("applies every operator on one field", () => {
      const w: any = repository["buildWhere"]({
        stt: { $gte: 1, $lte: 9 },
      } as any);
      expect(w.stt.type).toBe("and");
    });

    it("handles $exists", () => {
      const w: any = repository["buildWhere"]({
        ten: { $exists: true },
      } as any);
      expect(w.ten).toBeInstanceOf(FindOperator);
    });

    it("escapes LIKE wildcards", () => {
      const w: any = repository["buildWhere"]({ ten: { $like: "50%" } } as any);
      expect(w.ten.value).toBe("%50\\%%");
    });

    it("caps $or/$and expansion", () => {
      const or = Array.from({ length: 10 }, (_, i) => ({ ten: `t${i}` }));
      expect(() =>
        repository["buildWhere"]({
          $and: [{ $or: or }, { $or: or }],
        } as any),
      ).toThrow();
    });
  });

  describe("updateOne/deleteOne", () => {
    it("scopes to a single row and keeps original filter", async () => {
      (mockRepository.findOne as jest.Mock).mockResolvedValue({ id: "u1" });
      (mockRepository.update as jest.Mock).mockResolvedValue({ affected: 1 });
      await repository.updateOne({ trangThai: "A" } as any, { ten: "n" });
      const where = (mockRepository.update as jest.Mock).mock.calls[0][0];
      expect(where.trangThai).toBe("A");
      expect(where.id).toBeInstanceOf(FindOperator);
    });

    it("affects nothing when no row matches", async () => {
      (mockRepository.findOne as jest.Mock).mockResolvedValue(null);
      const r = await repository.deleteOne({ trangThai: "A" } as any);
      expect(r.affected).toBe(0);
      expect(mockRepository.delete).not.toHaveBeenCalled();
    });
  });

  describe("read caps", () => {
    beforeEach(() => (mockRepository.find as jest.Mock).mockResolvedValue([]));

    it("clamps getMany limit", async () => {
      await repository.getMany({} as any, { limit: 999999 } as any);
      expect((mockRepository.find as jest.Mock).mock.calls[0][0].take).toBe(
        1000,
      );
    });

    it("applies default cap when getMany has no limit", async () => {
      await repository.getMany({} as any);
      expect((mockRepository.find as jest.Mock).mock.calls[0][0].take).toBe(
        1000,
      );
    });

    it("caps getExport", async () => {
      await repository.getExport({} as any);
      expect((mockRepository.find as jest.Mock).mock.calls[0][0].take).toBe(
        10000,
      );
    });

    it("getMap throws instead of silently truncating", async () => {
      (mockRepository.find as jest.Mock).mockResolvedValue(
        Array.from({ length: 1001 }, (_, i) => ({ id: String(i) })),
      );
      await expect(repository.getMap({} as any, "id")).rejects.toThrow(
        RangeError,
      );
    });

    it("exists uses repository.exists, not count", async () => {
      (mockRepository as any).exists = jest.fn().mockResolvedValue(true);
      expect(await repository.exists({ ten: "x" } as any)).toBe(true);
      expect(mockRepository.count).not.toHaveBeenCalled();
    });

    it("createMany saves in chunks", async () => {
      (mockRepository.create as jest.Mock).mockReturnValue([]);
      (mockRepository.save as jest.Mock).mockResolvedValue([]);
      await repository.createMany([]);
      expect((mockRepository.save as jest.Mock).mock.calls[0][1]).toEqual({
        chunk: 500,
      });
    });
  });

  describe("transaction", () => {
    it("isolates concurrent transactions per async context", async () => {
      const mkManager = (name: string) => ({
        getRepository: () => ({ name }),
      });
      const dataSource = {
        transaction: (fn: any) => fn(mkManager(Math.random().toString())),
      } as any;
      const repo = new TypeOrmBaseRepository<TestEntity>(
        mockRepository,
        dataSource,
      );
      const seen = async () => {
        await new Promise((r) => setTimeout(r, Math.random() * 10));
        return (repo as any).getRepo().name;
      };
      const [a, b, outside] = await Promise.all([
        repo.transaction([], async () => [await seen(), await seen()]),
        repo.transaction([], async () => [await seen(), await seen()]),
        seen(),
      ]);
      expect(a[0]).toBe(a[1]); // stable inside one tx
      expect(b[0]).toBe(b[1]);
      expect(a[0]).not.toBe(b[0]); // no bleed between concurrent txs
      expect(outside).toBeUndefined(); // outside tx uses plain model
    });

    it("clears manager after transaction", async () => {
      const dataSource = {
        transaction: (fn: any) => fn({ getRepository: () => ({ name: "tx" }) }),
      } as any;
      const repo = new TypeOrmBaseRepository<TestEntity>(
        mockRepository,
        dataSource,
      );
      await repo.transaction([], async () => undefined);
      expect((repo as any).getRepo()).toBe(mockRepository);
    });
  });

  describe("buildQueryOptions", () => {
    it("should handle sort options", () => {
      const query = {
        sort: { createdAt: -1 as const },
      };

      const result = repository["buildQueryOptions"](query as any);
      expect(result.order).toEqual({ createdAt: "DESC" });
    });

    it("should handle select options", () => {
      const query = {
        select: ["id", "ten"] as const,
      };

      const result = repository["buildQueryOptions"](query as any);
      expect(result.select).toEqual(["id", "ten"]);
    });

    it("should handle populate options", () => {
      const query = {
        populate: ["donVi", "nguoiTao"] as const,
      };

      const result = repository["buildQueryOptions"](query as any);
      expect(result.relations).toEqual(["donVi", "nguoiTao"]);
    });

    it("should use default order with stt field", () => {
      const query = {};

      const result = repository["buildQueryOptions"](query as any);
      expect(result.order).toEqual({ stt: "ASC", id: "ASC" });
    });

    it("should use id only order without stt field", () => {
      const query = {};
      jest
        .spyOn(repository as any, "findMetadataColumn")
        .mockReturnValue(undefined);

      const result = repository["buildQueryOptions"](query as any);
      expect(result.order).toEqual({ id: "ASC" });
    });
  });
});
