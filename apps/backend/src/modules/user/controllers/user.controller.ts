import { Body, Controller, Get, Post, Put } from "@nestjs/common";
import { ApiBody, ApiTags } from "@nestjs/swagger";
import { BaseControllerFactory } from "@config/controller/base-controller";
import { UserEntity } from "../entities/user.entity";
import { UserService } from "../services/user.service";
import { CreateUserDto } from "../dto/create-user.dto";
import { UpdateUserDto } from "../dto/update-user.dto";
import { CurrentAccount } from "@common/decorators/account.decorator";
import { Public } from "@common/decorators/public.decorator";
import { UpdateProfileDto } from "../dto/update-profile.dto";
import { DoiMatKhauDto } from "../dto/doi-mat-khau.dto";
import { AdminInitDto } from "../dto/admin-init.dto";
import { Roles } from "@common/decorators/roles.decorator";
import { VaiTro } from "../common/constant";

const BaseController = BaseControllerFactory<
  UserEntity,
  CreateUserDto,
  UpdateUserDto
>(UserEntity, CreateUserDto, UpdateUserDto);

@ApiTags("user")
@Roles(VaiTro.ADMIN)
@Controller("user")
export class UserController extends BaseController {
  constructor(private readonly userService: UserService) {
    super(userService);
  }
  @Post()
  @ApiBody({ type: CreateUserDto })
  async create(
    @Body() data: CreateUserDto,
    @CurrentAccount() user: UserEntity,
  ): Promise<UserEntity> {
    return this.userService.create(data, user);
  }
  @Roles(VaiTro.USER)
  @Get("me")
  getMe(@CurrentAccount() account: UserEntity): Promise<UserEntity> {
    return this.userService.getMe(account);
  }
  @Roles(VaiTro.USER)
  @Put("me")
  async updateProfile(
    @Body() data: UpdateProfileDto,
    @CurrentAccount() account: UserEntity,
  ): Promise<UserEntity> {
    return this.userService.updateProfile(account, data);
  }
  @Roles(VaiTro.USER)
  @Put("doi-mat-khau")
  async doiMatKhau(
    @Body() data: DoiMatKhauDto,
    @CurrentAccount() account: UserEntity,
  ): Promise<void> {
    return this.userService.doiMatKhau(account, data);
  }
  @Public()
  @Roles()
  @Post("admin-init")
  adminInit(@Body() data: AdminInitDto) {
    return this.userService.adminInit(data);
  }
}
