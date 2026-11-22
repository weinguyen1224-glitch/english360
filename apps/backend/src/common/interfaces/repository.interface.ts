import { BaseEntity } from "@config/entity/base-entity";

type Primitive = string | number | boolean | Date;

type ConditionValue<T> =
  T | (T extends Primitive ? ConditionCriteria<T> : never);
type PopulatePath<E> = keyof E | `${Extract<keyof E, string>}.${string}`;

/**
 * Condition criteria for query operators
 */

export interface ConditionCriteria<T> {
  $eq?: T;
  $ne?: T;
  $in?: T[];
  $nin?: T[];
  $gt?: T;
  $gte?: T;
  $lt?: T;
  $lte?: T;
  $like?: string;
  $regex?: RegExp | string;
  $exists?: boolean;
  $isNull?: boolean;
  $isNotNull?: boolean;
}

/**
 * Query condition type with operator support
 */
export type QueryCondition<E> = {
  [K in keyof E]?: ConditionValue<E[K]>;
} & LogicalOperators<E>;

type LogicalOperators<E> = {
  $and?: QueryCondition<E>[];
  $or?: QueryCondition<E>[];
};

/**
 * Base query options
 */
export interface BaseQueryOptions<E> {
  select?: readonly (keyof E)[];
  populate?: readonly PopulatePath<E>[] | readonly PopulateOption<E>[];
}
/**
 * Populate option for relations
 */
export interface PopulateOption<E = unknown> {
  path: PopulatePath<E>;
  select?: (keyof unknown)[];
  populate?: PopulateOption<unknown>[];
}

/**
 * GetOne query options
 */
export interface GetOneQuery<E> extends BaseQueryOptions<E> {
  sort?: Partial<Record<keyof E, 1 | -1 | "ASC" | "DESC">>;
}

/**
 * GetMany query options
 */
export interface GetManyQuery<E> extends BaseQueryOptions<E> {
  limit?: number;
  offset?: number;
  skip?: number;
  sort?: Partial<Record<keyof E, 1 | -1 | "ASC" | "DESC">>;
}

/**
 * GetPage query options
 */
export interface GetPageQuery<E> extends GetManyQuery<E> {
  page?: number;
  size?: number;
}

/**
 * Export query options
 */
export interface GetExportQuery<E> extends BaseQueryOptions<E> {
  sort?: Partial<Record<keyof E, 1 | -1 | "ASC" | "DESC">>;
  format?: "csv" | "excel" | "json";
}

/**
 * Distinct query options
 */
export interface DistinctQuery<E> {
  field: keyof E;
  conditions?: QueryCondition<E>;
}

/**
 * Pageable response DTO
 */
export class PageableDto<T> {
  items: T[];
  total: number;
  page: number;
  size: number;
  totalPages: number;

  constructor(data: {
    items: T[];
    total: number;
    page?: number;
    size?: number;
  }) {
    this.items = data.items;
    this.total = data.total;
    this.page = data.page || 1;
    this.size = data.size || data.items.length;
    this.totalPages = this.size > 0 ? Math.ceil(this.total / this.size) : 0;
  }
}

/**
 * Update result
 */
export interface UpdateResult {
  affected: number;
  raw?: unknown;
}

/**
 * Delete result
 */
export interface DeleteResult {
  affected: number;
  raw?: unknown;
}

/**
 * Base repository interface
 */
export interface BaseRepository<E> {
  // Query methods
  getById(id: string | number, query?: GetOneQuery<E>): Promise<E | null>;
  getByMa(ma: string, query?: GetOneQuery<E>): Promise<E | null>;
  getOne(
    conditions: QueryCondition<E>,
    query?: GetOneQuery<E>,
  ): Promise<E | null>;
  getMany(conditions: QueryCondition<E>, query?: GetManyQuery<E>): Promise<E[]>;
  getPage(
    conditions: QueryCondition<E>,
    query?: GetPageQuery<E>,
  ): Promise<PageableDto<E>>;
  distinct(field: keyof E, conditions?: QueryCondition<E>): Promise<unknown[]>;
  exists(conditions: QueryCondition<E>): Promise<boolean>;
  count(conditions: QueryCondition<E>): Promise<number>;
  getExport(
    conditions: QueryCondition<E>,
    query?: GetExportQuery<E>,
  ): Promise<E[]>;
  getMap(
    conditions: QueryCondition<E>,
    keyField: keyof E,
    valueField?: keyof E,
  ): Promise<Map<unknown, unknown>>;

  // Write methods
  create(data: Partial<E>): Promise<E>;
  createMany(data: Partial<E>[]): Promise<E[]>;
  insertMany(data: Partial<E>[]): Promise<E[]>;
  updateOne(
    conditions: QueryCondition<E>,
    data: Partial<E>,
  ): Promise<UpdateResult>;
  updateMany(
    conditions: QueryCondition<E>,
    data: Partial<E>,
  ): Promise<UpdateResult>;
  updateById(id: string | number, data: Partial<E>): Promise<E | null>;
  deleteOne(conditions: QueryCondition<E>): Promise<DeleteResult>;
  deleteMany(conditions: QueryCondition<E>): Promise<DeleteResult>;
  deleteById(id: string | number): Promise<DeleteResult>;
  softDelete(conditions: QueryCondition<E>): Promise<UpdateResult>;
  restore(conditions: QueryCondition<E>): Promise<UpdateResult>;
  transaction<T>(
    repositories: BaseRepository<BaseEntity>[],
    work: () => Promise<T>,
  ): Promise<T>;
}
