import { SetMetadata } from "@nestjs/common";
import { VaiTro } from "src/modules/user/common/constant";

export const ROLES_KEY = "roles";
export const Roles = (...roles: VaiTro[]) => SetMetadata(ROLES_KEY, roles);
