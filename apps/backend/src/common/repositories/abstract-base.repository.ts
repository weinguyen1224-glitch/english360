import { BaseEntity } from "@config/entity/base-entity";
import {
  BaseRepository,
  ConditionCriteria,
  DeleteResult,
  GetExportQuery,
  GetManyQuery,
  GetOneQuery,
  GetPageQuery,
  PageableDto,
  QueryCondition,
  UpdateResult,
} from "../interfaces/repository.interface";

/** Hard caps for unbounded reads; override per repository if a table needs more. */
const MAX_LIMIT = 1000;
const MAX_EXPORT_LIMIT = 10000;

const clampLimit = (limit: number | undefined, max: number) =>
  Math.min(Math.max(limit ?? max, 1), max);

export abstract class AbstractBaseRepository<
  E extends BaseEntity,
  ORMModel = unknown,
> implements BaseRepository<E> {
  constructor(protected readonly model: ORMModel) {}

  protected abstract getAllRelations(): string[];
  protected abstract getOneToManyRelations(): string[];
  protected abstract getManyToOneRelations(): string[];
  protected abstract buildWhere(conditions: QueryCondition<E>): unknown;
  protected abstract buildQueryOptions(query?: unknown): unknown;
  protected abstract executeFindOne(
    where: unknown,
    options: unknown,
  ): Promise<E | null>;
  protected abstract executeFindMany(
    where: unknown,
    options: unknown,
  ): Promise<E[]>;

  protected abstract executeCount(where: unknown): Promise<number>;

  protected abstract executeCreate(data: Partial<E>): Promise<E>;

  protected abstract executeCreateMany(data: Partial<E>[]): Promise<E[]>;

  protected abstract executeUpdate(
    where: unknown,
    data: Partial<E>,
  ): Promise<UpdateResult>;

  protected abstract executeDelete(where: unknown): Promise<DeleteResult>;

  async getById(
    id: string | number,
    query?: GetOneQuery<E>,
  ): Promise<E | null> {
    const conditions = { id } as QueryCondition<E>;
    return this.getOne(conditions, query);
  }

  async getByMa(ma: string, query?: GetOneQuery<E>): Promise<E | null> {
    const conditions = { ma } as QueryCondition<E>;

    return this.getOne(conditions, query);
  }

  async getOne(
    conditions: QueryCondition<E>,
    query?: GetOneQuery<E>,
  ): Promise<E | null> {
    const where = this.buildWhere(conditions);

    const autoPopulate = query?.populate === undefined;
    // Default loads only ManyToOne (no row multiplication); OneToMany must be requested via `populate`.
    const relations = autoPopulate
      ? this.getManyToOneRelations()
      : query?.populate;
    const options = this.buildQueryOptions({
      ...query,
      populate: relations,
    });

    return this.executeFindOne(where, options);
  }
  async getMany(
    conditions: QueryCondition<E>,
    query?: GetManyQuery<E>,
  ): Promise<E[]> {
    const where = this.buildWhere(conditions);
    const options = this.buildQueryOptions({
      ...query,
      limit: clampLimit(query?.limit, MAX_LIMIT),
    });
    return this.executeFindMany(where, options);
  }

  async getPage(
    conditions: QueryCondition<E>,
    query?: GetPageQuery<E>,
  ): Promise<PageableDto<E>> {
    const page = query?.page || 1;
    const size = Math.min(query?.size || 20, MAX_LIMIT);

    const offset = (page - 1) * size;

    const where = this.buildWhere(conditions);

    const options = this.buildQueryOptions({
      ...query,
      limit: size,
      offset,
    });

    const [items, total] = await Promise.all([
      this.executeFindMany(where, options),
      this.executeCount(where),
    ]);

    return new PageableDto({ items, total, page, size });
  }

  async distinct(
    field: keyof E,
    conditions?: QueryCondition<E>,
  ): Promise<unknown[]> {
    const where = conditions ? this.buildWhere(conditions) : {};
    return this.executeDistinct(field, where);
  }

  protected abstract executeDistinct(
    field: keyof E,
    where: unknown,
  ): Promise<unknown[]>;

  async exists(conditions: QueryCondition<E>): Promise<boolean> {
    return this.executeExists(this.buildWhere(conditions));
  }

  protected abstract executeExists(where: unknown): Promise<boolean>;

  async count(conditions: QueryCondition<E>): Promise<number> {
    const where = this.buildWhere(conditions);
    return this.executeCount(where);
  }

  async getExport(
    conditions: QueryCondition<E>,
    query?: GetExportQuery<E>,
  ): Promise<E[]> {
    const where = this.buildWhere(conditions);
    const options = this.buildQueryOptions({
      ...query,
      limit: MAX_EXPORT_LIMIT,
    });
    return this.executeFindMany(where, options);
  }

  async getMap(
    conditions: QueryCondition<E>,
    keyField: keyof E,
    valueField?: keyof E,
  ): Promise<Map<unknown, unknown>> {
    // Fetch one extra row: a silently truncated map would be wrong data, so overflow throws.
    const select = [keyField, ...(valueField ? [valueField] : [])];
    const items = await this.executeFindMany(
      this.buildWhere(conditions),
      this.buildQueryOptions({
        limit: MAX_LIMIT + 1,
        ...(valueField ? { select } : {}),
      } as GetManyQuery<E>),
    );
    if (items.length > MAX_LIMIT) {
      throw new RangeError(
        `getMap exceeds ${MAX_LIMIT} rows; narrow conditions`,
      );
    }
    const map = new Map();

    for (const item of items) {
      const key = item[keyField];
      const value = valueField ? item[valueField] : item;
      map.set(key, value);
    }

    return map;
  }

  async create(data: Partial<E>): Promise<E> {
    return this.executeCreate(data);
  }

  async createMany(data: Partial<E>[]): Promise<E[]> {
    return this.executeCreateMany(data);
  }

  async insertMany(data: Partial<E>[]): Promise<E[]> {
    return this.createMany(data);
  }

  async updateOne(
    conditions: QueryCondition<E>,
    data: Partial<E>,
  ): Promise<UpdateResult> {
    const where = this.buildWhere(conditions);
    return this.executeUpdate(where, data);
  }

  async updateMany(
    conditions: QueryCondition<E>,
    data: Partial<E>,
  ): Promise<UpdateResult> {
    const where = this.buildWhere(conditions);
    return this.executeUpdate(where, data);
  }

  async updateById(id: string | number, data: Partial<E>): Promise<E | null> {
    const conditions = { id } as QueryCondition<E>;
    await this.updateOne(conditions, data);
    return this.getById(id);
  }

  async deleteOne(conditions: QueryCondition<E>): Promise<DeleteResult> {
    const where = this.buildWhere(conditions);
    return this.executeDelete(where);
  }

  async deleteMany(conditions: QueryCondition<E>): Promise<DeleteResult> {
    const where = this.buildWhere(conditions);

    return this.executeDelete(where);
  }

  async deleteById(id: string | number): Promise<DeleteResult> {
    const conditions = { id } as QueryCondition<E>;
    return this.deleteOne(conditions);
  }

  async softDelete(conditions: QueryCondition<E>): Promise<UpdateResult> {
    const data = { deletedAt: new Date() } as unknown as Partial<E>;
    return this.updateMany(conditions, data);
  }

  async restore(conditions: QueryCondition<E>): Promise<UpdateResult> {
    const data = { deletedAt: null } as unknown as Partial<E>;
    return this.updateMany(conditions, data);
  }

  async initData(number: number): Promise<E[]> {
    const data = Array.from({ length: number }, () => ({
      ma: `INITMA${Math.random().toString(36).substring(2, 7).toUpperCase()}`,
      ten: `INITTEN${Math.random().toString(36).substring(2, 7)}`,
      updatedAt: new Date(),
      createdAt: new Date(),
      deletedAt: null,
      stt: null,
      id: crypto.randomUUID(),
    })) as unknown as Partial<E>[];
    return this.createMany(data);
  }

  abstract transaction<T>(
    repositories: BaseRepository<BaseEntity>[],
    work: () => Promise<T>,
  ): Promise<T>;

  protected buildConditionCriteria<T>(
    value: T | ConditionCriteria<T>,
  ): unknown {
    if (value === null || value === undefined) {
      return undefined;
    }

    if (typeof value !== "object" || Array.isArray(value)) {
      return value;
    }

    const criteria = value as ConditionCriteria<T>;
    const result: Record<string, unknown> = {};

    if (criteria.$eq !== undefined) return criteria.$eq;
    if (criteria.$ne !== undefined) result.$ne = criteria.$ne;
    if (criteria.$in) result.$in = criteria.$in;
    if (criteria.$nin) result.$nin = criteria.$nin;
    if (criteria.$gt !== undefined) result.$gt = criteria.$gt;
    if (criteria.$gte !== undefined) result.$gte = criteria.$gte;
    if (criteria.$lt !== undefined) result.$lt = criteria.$lt;
    if (criteria.$lte !== undefined) result.$lte = criteria.$lte;
    if (criteria.$like) result.$like = criteria.$like;
    if (criteria.$regex) result.$regex = criteria.$regex;
    if (criteria.$exists !== undefined) result.$exists = criteria.$exists;
    if (criteria.$isNull !== undefined) result.$isNull = criteria.$isNull;
    if (criteria.$isNotNull !== undefined)
      result.$isNotNull = criteria.$isNotNull;

    return Object.keys(result).length > 0 ? result : value;
  }
}
