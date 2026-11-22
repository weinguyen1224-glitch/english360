import { Injectable } from "@nestjs/common";
import { InjectRepository } from "@nestjs/typeorm";
import { DataSource, Repository } from "typeorm";
import { BaseRepository } from "@common/repositories/base-repository";
import { OauthEntity } from "@modules/oauth/entities/oauth.entity";

@Injectable()
export class OauthRepository extends BaseRepository<OauthEntity> {
  constructor(
    @InjectRepository(OauthEntity)
    protected oauthRepository: Repository<OauthEntity>,
    protected dataSource: DataSource,
  ) {
    super(oauthRepository, dataSource);
  }
}
