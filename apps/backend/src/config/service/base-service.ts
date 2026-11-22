import { t } from "@common/i18n/t";
import {
  GetCountQueryDto,
  GetDashBoardQueryDto,
  GetExistsQueryDto,
  GetManyQueryDto,
  GetOneQueryDto,
  GetPageQueryDto,
} from "@common/dto/common-query.dto";
import { BaseEntity } from "@config/entity/base-entity";
import { BadRequestException, NotFoundException } from "@nestjs/common";
import {
  DeleteResult,
  GetManyQuery,
  GetOneQuery,
  GetPageQuery,
  PageableDto,
  QueryCondition,
  UpdateResult,
} from "../../common/interfaces/repository.interface";
import { BaseRepository } from "../../common/repositories/base-repository";

export abstract class BaseService<E extends BaseEntity, CreateDto, UpdateDto> {
  constructor(protected readonly repository: BaseRepository<E>) {}

  protected parseGetOneQuery(queryDto: GetOneQueryDto): {
    conditions: QueryCondition<E>;
    options: GetOneQuery<E>;
  } {
    return {
      conditions: queryDto.getParsedFilter() as QueryCondition<E>,
      options: {
        select: queryDto.getParsedSelect() as (keyof E)[],
        populate: queryDto.getParsedPopulate() as unknown as (keyof E)[],
      },
    };
  }

  protected parseGetManyQuery(queryDto: GetManyQueryDto): {
    conditions: QueryCondition<E>;
    options: GetManyQuery<E>;
  } {
    return {
      conditions: queryDto.getParsedFilter() as QueryCondition<E>,
      options: {
        sort: queryDto.getParsedSort() as { [K in keyof E]?: 1 | -1 },
        select: queryDto.getParsedSelect() as (keyof E)[],
        populate: queryDto.getParsedPopulate() as unknown as (keyof E)[],
        limit: queryDto.limit,
        offset: queryDto.offset,
      },
    };
  }

  protected parseGetPageQuery(queryDto: GetPageQueryDto): {
    conditions: QueryCondition<E>;
    options: GetPageQuery<E>;
  } {
    return {
      conditions: queryDto.getParsedFilter() as QueryCondition<E>,
      options: {
        page: queryDto.page,
        size: queryDto.size,
        sort: queryDto.getParsedSort() as { [K in keyof E]?: 1 | -1 },
        select: queryDto.getParsedSelect() as (keyof E)[],
        populate: queryDto.getParsedPopulate() as unknown as (keyof E)[],
      },
    };
  }

  async create(data: CreateDto): Promise<E> {
    return this.repository.create(data as Partial<E>);
  }

  async createMany(data: CreateDto[]): Promise<E[]> {
    return this.repository.createMany(data as Partial<E>[]);
  }
  async getById(id: number | string, query?: GetOneQuery<E>): Promise<E> {
    const entity = await this.repository.getById(id, query);
    if (!entity) {
      throw new NotFoundException(t("errors.base.notFoundId", { id: String(id) }));
    }
    return entity;
  }

  async getByMa(ma: string, query?: GetOneQuery<E>): Promise<E> {
    const entity = await this.repository.getByMa(ma, query);
    if (!entity) {
      throw new NotFoundException(t("errors.base.notFoundMa", { ma }));
    }
    return entity;
  }

  async getOne(queryDto: GetOneQueryDto): Promise<E | null> {
    const { conditions, options } = this.parseGetOneQuery(queryDto);
    return this.repository.getOne(conditions, options);
  }

  async getMany(queryDto: GetManyQueryDto): Promise<E[]> {
    const { conditions, options } = this.parseGetManyQuery(queryDto);
    return this.repository.getMany(conditions, options);
  }

  async getPage(queryDto: GetPageQueryDto): Promise<PageableDto<E>> {
    const { conditions, options } = this.parseGetPageQuery(queryDto);
    return this.repository.getPage(conditions, options);
  }

  async exists(queryDto: GetExistsQueryDto): Promise<boolean> {
    const conditions = queryDto.getParsedFilter() as QueryCondition<E>;
    return this.repository.exists(conditions);
  }

  async count(queryDto: GetCountQueryDto): Promise<number> {
    const conditions = queryDto.getParsedFilter() as QueryCondition<E>;
    return this.repository.count(conditions);
  }

  async distinct(
    field: keyof E,
    conditions?: QueryCondition<E>,
  ): Promise<unknown[]> {
    return this.repository.distinct(field, conditions);
  }

  private assertNonEmptyFilter(conditions: QueryCondition<E>): void {
    if (!conditions || Object.keys(conditions).length === 0) {
      throw new BadRequestException(t("errors.base.filterEmpty"));
    }
  }

  async update(id: number | string, data: UpdateDto): Promise<E> {
    if (!data || Object.keys(data).length === 0) {
      throw new BadRequestException(t("errors.base.updateEmpty"));
    }
    const entity = await this.repository.updateById(id, data as Partial<E>);

    if (!entity) {
      throw new NotFoundException(t("errors.base.notFoundId", { id: String(id) }));
    }
    return entity;
  }

  async updateOne(
    conditions: QueryCondition<E>,
    data: UpdateDto,
  ): Promise<UpdateResult> {
    return this.repository.updateOne(conditions, data as Partial<E>);
  }

  async updateMany(
    queryDto: GetExistsQueryDto,
    data: UpdateDto,
  ): Promise<UpdateResult> {
    const conditions = queryDto.getParsedFilter() as QueryCondition<E>;
    this.assertNonEmptyFilter(conditions);
    return this.repository.updateMany(conditions, data as Partial<E>);
  }

  async delete(id: number | string): Promise<DeleteResult> {
    const result = await this.repository.deleteById(id);
    if (result.affected === 0) {
      throw new NotFoundException(t("errors.base.notFoundId", { id: String(id) }));
    }
    return result;
  }

  async deleteOne(conditions: QueryCondition<E>): Promise<DeleteResult> {
    return this.repository.deleteOne(conditions);
  }

  async deleteMany(queryDto: GetExistsQueryDto): Promise<DeleteResult> {
    const conditions = queryDto.getParsedFilter() as QueryCondition<E>;
    this.assertNonEmptyFilter(conditions);
    return this.repository.deleteMany(conditions);
  }

  async softDelete(id: string): Promise<DeleteResult> {
    return this.repository.softDeleteById(id);
  }

  async restore(id: string): Promise<UpdateResult> {
    return this.repository.restoreById(id);
  }

  async transaction<T>(
    repositories: BaseRepository<BaseEntity>[],
    work: () => Promise<T>,
  ): Promise<T> {
    return this.repository.transaction(repositories, work);
  }

  async getEnumStats(query: GetDashBoardQueryDto) {
    const conditions = query.getParsedFilter() as QueryCondition<E>;
    const selectFields = query.getParsedSelect();

    if (!selectFields || selectFields.length === 0) {
      throw new BadRequestException(t("errors.base.selectRequired"));
    }
    if (selectFields.length > 1) {
      throw new BadRequestException(
        t("errors.base.enumSingle"),
      );
    }

    const field = selectFields[0] as keyof E;
    const column = this.repository.findMetadataColumn(field);

    if (!column) {
      throw new BadRequestException(t("errors.base.fieldMissing", { field: String(field) }));
    }
    if (!column.enum) {
      throw new BadRequestException(t("errors.base.fieldNotEnum", { field: String(field) }));
    }
    const enumValues = (
      Array.isArray(column.enum) ? column.enum : Object.values(column.enum)
    ) as string[];

    const counts: Record<string, number> = {};
    for (const value of enumValues) {
      const countCondition = { ...conditions };
      Object.assign(countCondition, { [field]: { $eq: value } });
      counts[value] = await this.repository.count(countCondition);
    }
    return {
      field,
      counts,
      total: Object.values(counts).reduce((sum, v) => sum + v, 0),
    };
  }
  async initData(number: number) {
    return this.repository.initData(number);
  }
}
