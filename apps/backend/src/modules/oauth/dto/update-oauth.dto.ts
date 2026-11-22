import { PartialType } from "@nestjs/swagger";
import { CreateOauthDto } from "@modules/oauth/dto/create-oauth.dto";

export class UpdateOauthDto extends PartialType(CreateOauthDto) {}
