import { OmitType } from "@nestjs/swagger";
import { OauthEntity } from "@modules/oauth/entities/oauth.entity";

export class CreateOauthDto extends OmitType(OauthEntity, [
  "id",
  "createdAt",
  "updatedAt",
  "deletedAt",
  "stt",
  "ma",
  "user",
] as const) {}
