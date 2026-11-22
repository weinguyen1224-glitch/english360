import { Controller } from "@nestjs/common";
import { ApiTags } from "@nestjs/swagger";
import { BaseControllerFactory } from "@config/controller/base-controller";
import { OauthEntity } from "@modules/oauth/entities/oauth.entity";
import { OauthService } from "@modules/oauth/services/oauth.service";
import { CreateOauthDto } from "@modules/oauth/dto/create-oauth.dto";
import { UpdateOauthDto } from "@modules/oauth/dto/update-oauth.dto";
import { Roles } from "@common/decorators/roles.decorator";
import { VaiTro } from "@modules/user/common/constant";

const BaseController = BaseControllerFactory<
  OauthEntity,
  CreateOauthDto,
  UpdateOauthDto
>(OauthEntity, CreateOauthDto, UpdateOauthDto);

@ApiTags("oauth")
@Roles(VaiTro.ADMIN)
@Controller("oauth")
export class OauthController extends BaseController {
  constructor(private readonly oauthService: OauthService) {
    super(oauthService);
  }
}
