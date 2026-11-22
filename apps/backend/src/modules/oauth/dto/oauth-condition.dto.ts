import { PartialType } from "@nestjs/swagger";
import { OauthEntity } from "@modules/oauth/entities/oauth.entity";

export class OauthConditionDto extends PartialType(OauthEntity) {}
