import { Injectable } from "@nestjs/common";
import { BaseService } from "@config/service/base-service";
import { CreateOauthDto } from "@modules/oauth/dto/create-oauth.dto";
import { UpdateOauthDto } from "@modules/oauth/dto/update-oauth.dto";
import { OauthEntity } from "@modules/oauth/entities/oauth.entity";
import { OauthRepository } from "@modules/oauth/repositories/oauth.repository";
import { OauthProvider } from "../common/constant";

@Injectable()
export class OauthService extends BaseService<
  OauthEntity,
  CreateOauthDto,
  UpdateOauthDto
> {
  constructor(private readonly oauthRepository: OauthRepository) {
    super(oauthRepository);
  }

  async getByProviderAndEmail(
    provider: OauthProvider,
    email: string,
  ): Promise<OauthEntity | null> {
    return this.oauthRepository.getOne({ provider, email });
  }
}
