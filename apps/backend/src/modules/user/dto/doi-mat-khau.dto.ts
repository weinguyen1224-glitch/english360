import { ApiProperty } from "@nestjs/swagger";
import { IsString, MinLength } from "class-validator";

export class DoiMatKhauDto {
  @ApiProperty()
  @IsString()
  matKhauCu: string;

  @ApiProperty()
  @IsString()
  @MinLength(8)
  matKhauMoi: string;
}
