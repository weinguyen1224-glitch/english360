import { FileEntity } from "../entities/file.entity";
import {} from "class-validator";
import { PartialType } from "@nestjs/swagger";

export class FileConditionDto extends PartialType(FileEntity) {}
