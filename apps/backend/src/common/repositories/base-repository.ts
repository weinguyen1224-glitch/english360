import { BaseEntity } from "@config/entity/base-entity";
import { DataSource, Repository } from "typeorm";
import { TypeOrmBaseRepository } from "./typeorm-base.repository";

export class BaseRepository<
  E extends BaseEntity,
> extends TypeOrmBaseRepository<E> {
  constructor(
    protected readonly repository: Repository<E>,
    protected readonly dataSource?: DataSource,
  ) {
    super(repository, dataSource);
  }
}
