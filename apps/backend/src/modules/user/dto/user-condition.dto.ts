import { UserEntity } from "../entities/user.entity";
import { PartialType } from "@nestjs/swagger";

export class UserConditionDto extends PartialType(UserEntity) {}
