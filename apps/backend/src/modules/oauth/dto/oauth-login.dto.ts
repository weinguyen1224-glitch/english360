import { ApiProperty } from "@nestjs/swagger";
import { IsEnum, IsString } from "class-validator";
import { OauthProvider } from "../common/constant";

export class OauthLoginDto {
  @ApiProperty({ enum: OauthProvider })
  @IsEnum(OauthProvider)
  provider: OauthProvider;

  @ApiProperty()
  @IsString()
  code: string;
}
