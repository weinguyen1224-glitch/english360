import { t } from "@common/i18n/t";
import { BaseEntity } from "@config/entity/base-entity";
import {
  BadRequestException,
  InternalServerErrorException,
} from "@nestjs/common";
import { AsyncLocalStorage } from "node:async_hooks";
import {
  And,
  DataSource,
  DeepPartial,
  Equal,
  EntityManager,
  FindManyOptions,
  FindOperator,
  FindOptionsOrder,
  FindOptionsSelect,
  FindOptionsWhere,
  ILike,
  In,
  IsNull,
  LessThan,
  LessThanOrEqual,
  MoreThan,
  MoreThanOrEqual,
  Not,
  QueryDeepPartialEntity,
  Repository,
} from "typeorm";
import {
  ConditionCriteria,
  DeleteResult,
  GetPageQuery,
  BaseRepository as IBaseRepository,
  QueryCondition,
  UpdateResult,
} from "../interfaces/repository.interface";
import { AbstractBaseRepository } from "./abstract-base.repository";

/** Per-async-context transaction manager: safe for singleton repositories under concurrency. */
const txStorage = new AsyncLocalStorage<EntityManager>();

/** Max OR-branches after expanding $and/$or; guards against query blow-up. */
const MAX_WHERE_BRANCHES = 50;

const escapeLike = (v: string) => v.replace(/[\\%_]/g, "\\$&");

export class TypeOrmBaseRepository<
  E extends BaseEntity,
> extends AbstractBaseRepository<E, Repository<E>> {
  protected readonly entityTarget: new () => E;

  constructor(
    protected readonly model: Repository<E>,
    protected readonly dataSource?: DataSource,
  ) {
    super(model);
    this.entityTarget = model.target as new () => E;
  }

  protected getRepo(): Repository<E> {
    const manager = txStorage.getStore();
    return manager ? manager.getRepository(this.entityTarget) : this.model;
  }

  protected getAllRelations(): string[] {
    const metadata = this.getRepo().metadata;
    return metadata.relations.map((relation) => relation.propertyName);
  }

  /** Allow-list guard: client-supplied field names must be real columns/relations. */
  protected assertAllowed(
    names: string[],
    kind: "column" | "relation" | "any",
  ): void {
    const metadata = this.getRepo().metadata;
    const columns = metadata.columns.map((c) => c.propertyName);
    const relations = metadata.relations.map((r) => r.propertyName);
    const allowed =
      kind === "column"
        ? columns
        : kind === "relation"
          ? relations
          : [...columns, ...relations];
    const invalid = names.filter((n) => !allowed.includes(n));
    if (invalid.length) {
      throw new BadRequestException(
        t("errors.base.invalidNames", { kind, names: invalid.join(", ") }),
      );
    }
  }

  protected getOneToManyRelations(): string[] {
    const metadata = this.getRepo().metadata;
    return metadata.relations
      .filter((relation) => relation.relationType === "one-to-many")
      .map((relation) => relation.propertyName);
  }
  protected getManyToOneRelations(): string[] {
    const metadata = this.getRepo().metadata;
    return metadata.relations
      .filter((relation) => relation.relationType === "many-to-one")
      .map((relation) => relation.propertyName);
  }

  protected buildWhere(
    conditions: QueryCondition<E>,
  ): FindOptionsWhere<E> | FindOptionsWhere<E>[] {
    const branches = this.toBranches(conditions);
    return branches.length === 1 ? branches[0] : branches;
  }

  /** Expand condition tree to disjunctive normal form: OR of AND-objects. */
  private toBranches(conditions: QueryCondition<E>): FindOptionsWhere<E>[] {
    const keys = Object.keys(conditions).filter(
      (k) => k !== "$and" && k !== "$or",
    );
    this.assertAllowed(keys, "any");

    let branches: FindOptionsWhere<E>[] = [this.buildFields(conditions, keys)];

    for (const sub of conditions.$and ?? []) {
      branches = this.crossMerge(branches, this.toBranches(sub));
    }

    if (conditions.$or) {
      if (!conditions.$or.length) {
        throw new BadRequestException(t("errors.base.emptyLogical"));
      }
      const alternatives = conditions.$or.flatMap((c) => this.toBranches(c));
      branches = this.crossMerge(branches, alternatives);
    }
    return branches;
  }

  private crossMerge(
    left: FindOptionsWhere<E>[],
    right: FindOptionsWhere<E>[],
  ): FindOptionsWhere<E>[] {
    if (left.length * right.length > MAX_WHERE_BRANCHES) {
      throw new BadRequestException(t("errors.base.filterTooComplex"));
    }
    return left.flatMap((l) => right.map((r) => this.mergeWhere(l, r)));
  }

  /** Same field on both sides -> AND both operators instead of overwriting. */
  private mergeWhere(
    a: FindOptionsWhere<E>,
    b: FindOptionsWhere<E>,
  ): FindOptionsWhere<E> {
    const out: Record<string, unknown> = { ...a };
    for (const [key, value] of Object.entries(b)) {
      out[key] =
        key in out
          ? And(this.asOperator(out[key]), this.asOperator(value))
          : value;
    }
    return out as FindOptionsWhere<E>;
  }

  private asOperator(value: unknown): FindOperator<unknown> {
    return value instanceof FindOperator ? value : Equal(value);
  }

  private buildFields(
    conditions: QueryCondition<E>,
    keys: string[],
  ): FindOptionsWhere<E> {
    const where: Record<string, unknown> = {};
    for (const key of keys) {
      const value = conditions[key];
      if (value === undefined) continue;
      if (value === null) {
        where[key] = IsNull();
      } else if (
        typeof value === "object" &&
        !Array.isArray(value) &&
        !(value instanceof Date)
      ) {
        where[key] = this.buildTypeOrmOperator(value as ConditionCriteria<E>);
      } else {
        where[key] = value;
      }
    }
    return where as FindOptionsWhere<E>;
  }

  /** All operators on one field are applied (AND), none are dropped. */
  private buildTypeOrmOperator<T>(
    criteria: ConditionCriteria<T>,
  ): FindOperator<unknown> | ConditionCriteria<T> {
    const ops: FindOperator<unknown>[] = [];
    const c = criteria as Record<string, unknown>;

    if (c.$eq !== undefined) {
      ops.push(c.$eq === null ? IsNull() : Equal(c.$eq));
    }
    if (c.$ne !== undefined) {
      ops.push(c.$ne === null ? Not(IsNull()) : Not(c.$ne));
    }
    if (c.$in) ops.push(In(c.$in as unknown[]));
    if (c.$nin) ops.push(Not(In(c.$nin as unknown[])));
    if (c.$gt !== undefined) ops.push(MoreThan(c.$gt));
    if (c.$gte !== undefined) ops.push(MoreThanOrEqual(c.$gte));
    if (c.$lt !== undefined) ops.push(LessThan(c.$lt));
    if (c.$lte !== undefined) ops.push(LessThanOrEqual(c.$lte));
    if (c.$like) ops.push(ILike(`%${escapeLike(String(c.$like))}%`));
    if (c.$isNull !== undefined) ops.push(c.$isNull ? IsNull() : Not(IsNull()));
    if (c.$isNotNull !== undefined) {
      ops.push(c.$isNotNull ? Not(IsNull()) : IsNull());
    }
    if (c.$exists !== undefined) {
      ops.push(c.$exists ? Not(IsNull()) : IsNull());
    }
    // ponytail: $regex is substring ILIKE, not real regex; upgrade to Postgres `~*` via QueryBuilder if needed.
    if (c.$regex) {
      const src =
        typeof c.$regex === "string" ? c.$regex : (c.$regex as RegExp).source;
      ops.push(ILike(`%${escapeLike(src)}%`));
    }

    if (!ops.length) return criteria; // plain object value (e.g. nested where)
    return ops.length === 1 ? ops[0] : And(...ops);
  }
  protected buildQueryOptions(query?: GetPageQuery<E>): FindManyOptions<E> {
    if (!query) return {};
    const options: FindManyOptions<E> = {};
    if (query.limit !== undefined) options.take = query.limit;
    if (query.offset !== undefined) options.skip = query.offset;
    if (query.skip !== undefined) options.skip = query.skip;

    if (query.sort && Object.keys(query.sort).length) {
      const order: Record<string, "ASC" | "DESC"> = {};
      this.assertAllowed(Object.keys(query.sort), "column");
      for (const [field, direction] of Object.entries(query.sort)) {
        order[field] =
          direction === -1 || direction === "DESC" ? "DESC" : "ASC";
      }
      options.order = order as FindManyOptions<E>["order"];
    } else {
      const hasStt = this.findMetadataColumn("stt");

      options.order = hasStt
        ? ({ stt: "ASC", id: "ASC" } as FindManyOptions<E>["order"])
        : ({ id: "ASC" } as FindManyOptions<E>["order"]);
    }
    if (
      query.select &&
      Array.isArray(query.select) &&
      query.select.length > 0
    ) {
      this.assertAllowed(query.select as string[], "column");
      options.select = query.select;
    }

    if (
      query.populate &&
      Array.isArray(query.populate) &&
      query.populate.length > 0
    ) {
      this.assertAllowed(query.populate as string[], "relation");
      options.relations = query.populate;
    }

    return options;
  }
  protected async executeFindOne(
    where: FindOptionsWhere<E> | FindOptionsWhere<E>[],
    options: FindManyOptions<E>,
  ): Promise<E | null> {
    return this.getRepo().findOne({ where, ...options });
  }
  protected async executeFindMany(
    where: FindOptionsWhere<E> | FindOptionsWhere<E>[],
    options: FindManyOptions<E>,
  ): Promise<E[]> {
    return this.getRepo().find({ where, ...options });
  }
  protected async executeCount(
    where: FindOptionsWhere<E> | FindOptionsWhere<E>[],
  ): Promise<number> {
    return this.getRepo().count({ where });
  }
  protected async executeExists(
    where: FindOptionsWhere<E> | FindOptionsWhere<E>[],
  ): Promise<boolean> {
    return this.getRepo().exists({ where });
  }
  protected async executeDistinct(
    field: keyof E,
    where: unknown,
  ): Promise<unknown[]> {
    this.assertAllowed([String(field)], "column");
    const qb = this.getRepo().createQueryBuilder("entity");

    qb.select(`DISTINCT entity.${String(field)}`, "value");

    if (where && Object.keys(where).length > 0) {
      qb.where(where);
    }

    const results = await qb.getRawMany();
    return results.map((r) => r.value);
  }
  protected async executeCreate(data: Partial<E>): Promise<E> {
    const entity = this.getRepo().create(data as DeepPartial<E>);
    const saved = await this.getRepo().save(entity);
    return Array.isArray(saved) ? saved[0] : saved;
  }

  protected async executeCreateMany(data: Partial<E>[]): Promise<E[]> {
    const entities = this.getRepo().create(data as DeepPartial<E>[]);
    // chunk: avoids Postgres 65535 bind-param limit and huge single statements
    const saved = await this.getRepo().save(entities, { chunk: 500 });
    return Array.isArray(saved) ? saved : [saved];
  }

  protected async executeUpdate(
    where: FindOptionsWhere<E> | FindOptionsWhere<E>[],
    data: Partial<E>,
  ): Promise<UpdateResult> {
    if (!data || Object.keys(data).length === 0) {
      throw new BadRequestException(t("errors.base.updateEmpty"));
    }
    // SAFETY: Partial<E> và QueryDeepPartialEntity<E> cùng shape field của entity; TypeScript không chứng minh được với generic E.
    const result = await this.getRepo().update(
      where,
      data as unknown as QueryDeepPartialEntity<E>,
    );
    return {
      affected: result.affected || 0,
      raw: result.raw,
    };
  }

  protected async executeDelete(
    where: FindOptionsWhere<E> | FindOptionsWhere<E>[],
  ): Promise<DeleteResult> {
    const result = await this.getRepo().delete(where);
    return {
      affected: result.affected || 0,
      raw: result.raw,
    };
  }

  /**
   * Run `work` in one DB transaction. Every TypeOrmBaseRepository called inside
   * (same async context) joins it automatically; `_repositories` kept for API compat.
   */
  async transaction<T>(
    _repositories: IBaseRepository<BaseEntity>[],
    work: () => Promise<T>,
  ): Promise<T> {
    if (txStorage.getStore()) return work(); // already inside a transaction: join it
    if (!this.dataSource) {
      throw new InternalServerErrorException(
        t("errors.base.dataSourceRequired"),
      );
    }
    return this.dataSource.transaction((manager) =>
      txStorage.run(manager, work),
    );
  }

  /**
   * Resolve ONE matching row id, then re-apply the original filter on that id:
   * touches at most one row and keeps compare-and-swap semantics.
   */
  private async scopeToOne(
    conditions: QueryCondition<E>,
  ): Promise<FindOptionsWhere<E> | null> {
    const where = this.buildWhere(conditions);
    // SAFETY: ["id"] là key hợp lệ của mọi BaseEntity; generic E không cho TypeScript xác nhận.
    const row = await this.getRepo().findOne({
      where,
      select: ["id"] as unknown as FindOptionsSelect<E>,
      order: { id: "ASC" } as FindOptionsOrder<E>,
    });
    if (!row) return null;
    const id = Equal((row as { id: string }).id);
    const branches = Array.isArray(where) ? where : [where];
    const scoped = branches.map((b) =>
      this.mergeWhere(b, { id } as FindOptionsWhere<E>),
    );
    return (scoped.length === 1 ? scoped[0] : scoped) as FindOptionsWhere<E>;
  }

  async updateOne(
    conditions: QueryCondition<E>,
    data: Partial<E>,
  ): Promise<UpdateResult> {
    const where = await this.scopeToOne(conditions);
    if (!where) return { affected: 0, raw: undefined };
    return this.executeUpdate(where, data);
  }

  async deleteOne(conditions: QueryCondition<E>): Promise<DeleteResult> {
    const where = await this.scopeToOne(conditions);
    if (!where) return { affected: 0, raw: undefined };
    return this.executeDelete(where);
  }

  async softDeleteById(id: string): Promise<UpdateResult> {
    const result = await this.getRepo().softDelete({
      id,
    } as FindOptionsWhere<E>);
    return {
      affected: result.affected || 0,
      raw: result.raw,
    };
  }

  async restoreById(id: string): Promise<UpdateResult> {
    const result = await this.getRepo().restore({ id } as FindOptionsWhere<E>);
    return {
      affected: result.affected || 0,
      raw: result.raw,
    };
  }

  findMetadataColumn(field: keyof E) {
    const result = this.getRepo().metadata.columns.find(
      (c) => c.propertyName === field,
    );
    return result;
  }
}
