import { BadRequestException } from "@nestjs/common";
import { plainToInstance } from "class-transformer";
import { validateSync } from "class-validator";
import {
  BaseQueryDto,
  GetPageQueryDto,
  GetManyQueryDto,
  GetCountQueryDto,
} from "../common-query.dto";

describe("CommonQueryDto", () => {
  describe("BaseQueryDto", () => {
    let dto: BaseQueryDto;

    beforeEach(() => {
      dto = new BaseQueryDto();
    });

    describe("getParsedFilter", () => {
      it("should return empty object when filter is undefined", () => {
        const result = dto.getParsedFilter();
        expect(result).toEqual({});
      });

      it("should parse valid JSON filter", () => {
        dto.filter = '{"ten": "Test"}';
        const result = dto.getParsedFilter();
        expect(result).toEqual({ ten: "Test" });
      });

      it("should throw BadRequestException for invalid JSON", () => {
        dto.filter = "invalid json";
        expect(() => dto.getParsedFilter()).toThrow(BadRequestException);
      });

      it("should throw BadRequestException when filter is array", () => {
        dto.filter = '["array"]';
        expect(() => dto.getParsedFilter()).toThrow(BadRequestException);
      });

      it("should parse filter with operators", () => {
        dto.filter = '{"ten": {"$like": "Nguyen"}, "trangThai": "ACTIVE"}';
        const result = dto.getParsedFilter();
        expect(result).toEqual({
          ten: { $like: "Nguyen" },
          trangThai: "ACTIVE",
        });
      });
    });

    describe("getParsedSelect", () => {
      it("should return empty array when select is undefined", () => {
        const result = dto.getParsedSelect();
        expect(result).toEqual([]);
      });

      it("should parse valid JSON array", () => {
        dto.select = '["id", "ten"]';
        const result = dto.getParsedSelect();
        expect(result).toEqual(["id", "ten"]);
      });

      it("should throw BadRequestException for invalid JSON", () => {
        dto.select = "invalid json";
        expect(() => dto.getParsedSelect()).toThrow(BadRequestException);
      });

      it("should throw BadRequestException when select is object", () => {
        dto.select = '{"key": "value"}';
        expect(() => dto.getParsedSelect()).toThrow(BadRequestException);
      });
    });

    describe("getParsedPopulate", () => {
      it("should return empty array when populate is undefined", () => {
        const result = dto.getParsedPopulate();
        expect(result).toEqual([]);
      });

      it("should parse valid JSON array", () => {
        dto.populate = '["donVi", "nguoiTao"]';
        const result = dto.getParsedPopulate();
        expect(result).toEqual(["donVi", "nguoiTao"]);
      });

      it("should throw BadRequestException for invalid JSON", () => {
        dto.populate = "invalid json";
        expect(() => dto.getParsedPopulate()).toThrow(BadRequestException);
      });
    });
  });

  describe("GetPageQueryDto", () => {
    let dto: GetPageQueryDto;

    beforeEach(() => {
      dto = new GetPageQueryDto();
    });

    it("should have default page and size", () => {
      expect(dto.page).toBe(1);
      expect(dto.size).toBe(20);
    });

    describe("getParsedSort", () => {
      it("should return empty object when sort is undefined", () => {
        const result = dto.getParsedSort();
        expect(result).toEqual({});
      });

      it("should parse valid sort JSON", () => {
        dto.sort = '{"createdAt": -1}';
        const result = dto.getParsedSort();
        expect(result).toEqual({ createdAt: -1 });
      });

      it("should throw BadRequestException for invalid JSON", () => {
        dto.sort = "invalid json";
        expect(() => dto.getParsedSort()).toThrow(BadRequestException);
      });

      it("should throw BadRequestException when sort is array", () => {
        dto.sort = '["array"]';
        expect(() => dto.getParsedSort()).toThrow(BadRequestException);
      });
    });

    describe("getOffset", () => {
      it("should calculate offset correctly", () => {
        dto.page = 3;
        dto.size = 10;
        expect(dto.getOffset()).toBe(20);
      });

      it("should use default values", () => {
        expect(dto.getOffset()).toBe(0);
      });
    });

    describe("getLimit", () => {
      it("should return size", () => {
        dto.size = 15;
        expect(dto.getLimit()).toBe(15);
      });

      it("should use default size", () => {
        expect(dto.getLimit()).toBe(20);
      });
    });
  });

  describe("GetCountQueryDto", () => {
    let dto: GetCountQueryDto;

    beforeEach(() => {
      dto = new GetCountQueryDto();
    });

    describe("getParsedFilter", () => {
      it("should return empty object when filter is undefined", () => {
        const result = dto.getParsedFilter();
        expect(result).toEqual({});
      });

      it("should parse valid JSON filter", () => {
        dto.filter = '{"trangThai": "ACTIVE"}';
        const result = dto.getParsedFilter();
        expect(result).toEqual({ trangThai: "ACTIVE" });
      });

      it("should throw BadRequestException for invalid JSON", () => {
        dto.filter = "invalid json";
        expect(() => dto.getParsedFilter()).toThrow(BadRequestException);
      });
    });
  });

  describe("limit/size cap", () => {
    it("rejects limit > 100", () => {
      const dto = plainToInstance(GetManyQueryDto, { limit: 101 });
      expect(validateSync(dto).length).toBeGreaterThan(0);
    });
    it("rejects size > 100", () => {
      const dto = plainToInstance(GetPageQueryDto, { size: 1000 });
      expect(validateSync(dto).length).toBeGreaterThan(0);
    });
    it("accepts limit 100", () => {
      const dto = plainToInstance(GetManyQueryDto, { limit: 100 });
      expect(validateSync(dto)).toHaveLength(0);
    });
  });
});
