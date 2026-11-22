import { t } from "@common/i18n/t";
import { BadRequestException } from "@nestjs/common";
import { ApiPropertyOptional, PickType } from "@nestjs/swagger";
import { Type } from "class-transformer";
import { IsInt, IsOptional, IsString, Max, Min } from "class-validator";

// filter => object, select/populate => array. Lỗi luôn là 400.
function parseJson(
  raw: string | undefined,
  kind: "filter",
): Record<string, unknown>;
function parseJson(
  raw: string | undefined,
  kind: "select" | "populate",
): string[];
function parseJson(
  raw: string | undefined,
  kind: "filter" | "select" | "populate",
) {
  const isObj = kind === "filter";
  if (!raw) return isObj ? {} : [];
  try {
    const parsed = JSON.parse(raw);
    if (
      isObj
        ? typeof parsed !== "object" || Array.isArray(parsed)
        : !Array.isArray(parsed)
    ) {
      throw new BadRequestException(
        isObj
          ? t("errors.query.filterObject")
          : t("errors.query.arrayRequired", {
              kind: `${kind[0].toUpperCase()}${kind.slice(1)}`,
            }),
      );
    }
    return parsed;
  } catch (error) {
    throw new BadRequestException(
      t("errors.query.invalidJson", { kind, error: error.message }),
    );
  }
}

export class BaseQueryDto {
  @ApiPropertyOptional({
    description: 'EX:{"ten": {"$like": "Nguyen","trangThai": "ACTIVE"}}',
  })
  @IsOptional()
  @IsString()
  filter?: string;

  @ApiPropertyOptional({ description: 'EX:["id", "ten"]' })
  @IsOptional()
  @IsString()
  select?: string;

  @ApiPropertyOptional({ description: 'EX:["donVi", "nguoiTao"]' })
  @IsOptional()
  @IsString()
  populate?: string;

  getParsedFilter(): Record<string, unknown> {
    return parseJson(this.filter, "filter");
  }

  getParsedSelect(): string[] {
    return parseJson(this.select, "select");
  }

  getParsedPopulate(): string[] {
    return parseJson(this.populate, "populate");
  }
}

export class GetOneQueryDto extends BaseQueryDto {}

export class GetManyQueryDto extends BaseQueryDto {
  @ApiPropertyOptional({ description: 'EX:{"createdAt": -1}' })
  @IsOptional()
  @IsString()
  sort?: string;

  @ApiPropertyOptional({ description: "EX:100", minimum: 1 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit?: number;

  @ApiPropertyOptional({ description: "EX:0", minimum: 0 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  offset?: number;

  getParsedSort(): Record<string, 1 | -1> {
    if (!this.sort) return {};
    try {
      const parsed = JSON.parse(this.sort);
      if (typeof parsed !== "object" || Array.isArray(parsed)) {
        throw new BadRequestException(t("errors.query.sortObject"));
      }
      return parsed;
    } catch (error) {
      throw new BadRequestException(
        t("errors.query.invalidJson", { kind: "sort", error: error.message }),
      );
    }
  }
}

export class GetPageQueryDto extends BaseQueryDto {
  @ApiPropertyOptional({ description: "EX:1", minimum: 1, default: 1 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page?: number = 1;

  @ApiPropertyOptional({ description: "EX:20", minimum: 1, default: 20 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  size?: number = 20;

  @ApiPropertyOptional({ description: 'EX:{"createdAt": -1}' })
  @IsOptional()
  @IsString()
  sort?: string;

  getParsedSort(): Record<string, 1 | -1> {
    if (!this.sort) return {};
    try {
      const parsed = JSON.parse(this.sort);
      if (typeof parsed !== "object" || Array.isArray(parsed)) {
        throw new BadRequestException(t("errors.query.sortObject"));
      }
      return parsed;
    } catch (error) {
      throw new BadRequestException(
        t("errors.query.invalidJson", { kind: "sort", error: error.message }),
      );
    }
  }

  getOffset(): number {
    return ((this.page || 1) - 1) * (this.size || 20);
  }

  getLimit(): number {
    return this.size || 20;
  }
}

export class GetCountQueryDto extends PickType(BaseQueryDto, [
  "filter",
] as const) {
  getParsedFilter(): Record<string, unknown> {
    return parseJson(this.filter, "filter");
  }
}

export class GetExistsQueryDto extends PickType(BaseQueryDto, [
  "filter",
] as const) {
  getParsedFilter(): Record<string, unknown> {
    return parseJson(this.filter, "filter");
  }
}

export class GetDashBoardQueryDto extends PickType(BaseQueryDto, [
  "filter",
  "select",
] as const) {
  getParsedFilter(): Record<string, unknown> {
    return parseJson(this.filter, "filter");
  }

  getParsedSelect(): string[] {
    return parseJson(this.select, "select");
  }
}
