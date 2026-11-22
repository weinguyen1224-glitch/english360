import { Allow } from "class-validator";
import { ApiProperty, PickType } from "@nestjs/swagger";
import { FileEntity } from "../entities/file.entity";

export class CreateFileDto extends PickType(FileEntity, ["module"] as const) {
  @ApiProperty({ type: "string", format: "binary" })
  @Allow()
  file: string;
}
