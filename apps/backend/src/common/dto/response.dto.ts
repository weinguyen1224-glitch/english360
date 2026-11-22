import { ApiProperty } from "@nestjs/swagger";

export class ResponseDto {
  @ApiProperty({ example: true })
  success: boolean;

  constructor(success: boolean) {
    this.success = success;
  }
}
