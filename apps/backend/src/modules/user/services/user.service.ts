import { t } from "@common/i18n/t";
import { BaseService } from "@config/service/base-service";
import { AdminInitDto } from "../dto/admin-init.dto";
import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import { InjectRepository } from "@nestjs/typeorm";
import { Repository } from "typeorm";
import { AuthEntity } from "@modules/auth/entities/auth.entity";
import { GetExistsQueryDto } from "@common/dto/common-query.dto";
import * as bcrypt from "bcrypt";
import { UpdateResult } from "@common/interfaces/repository.interface";
import { VaiTro } from "../common/constant";
import { CreateUserDto } from "../dto/create-user.dto";
import { DoiMatKhauDto } from "../dto/doi-mat-khau.dto";
import { UpdateProfileDto } from "../dto/update-profile.dto";
import { UpdateUserDto } from "../dto/update-user.dto";
import { UserEntity } from "../entities/user.entity";
import { UserRepository } from "../repositories/user.repository";

@Injectable()
export class UserService extends BaseService<
  UserEntity,
  CreateUserDto,
  UpdateUserDto
> {
  constructor(
    private readonly userRepository: UserRepository,
    @InjectRepository(AuthEntity)
    private readonly authRepo: Repository<AuthEntity>,
  ) {
    super(userRepository);
  }

  async create(
    data: Partial<UserEntity>,
    user?: UserEntity,
  ): Promise<UserEntity> {
    if (user?.vaiTro !== VaiTro.ADMIN) {
      throw new ForbiddenException(t("errors.user.forbiddenCreate"));
    }
    if (!data.username || !data.password) {
      throw new BadRequestException(
        t("errors.user.credentialsRequired"),
      );
    }
    const ma = `${data.vaiTro === VaiTro.ADMIN ? "ADMIN" : "KH"}-${Date.now()}`;
    data.password = await bcrypt.hash(data.password, 10);
    return this.userRepository.create({ ...data, ma });
  }

  async update(
    id: number | string,
    data: Partial<UserEntity>,
  ): Promise<UserEntity> {
    if (data.password) {
      data.password = await bcrypt.hash(data.password, 10);
    }
    return this.userRepository.updateById(id, data);
  }

  async updateMany(
    queryDto: GetExistsQueryDto,
    data: UpdateUserDto,
  ): Promise<UpdateResult> {
    if (data.password) {
      data.password = await bcrypt.hash(data.password, 10);
    }
    return super.updateMany(queryDto, data);
  }

  /** Đọc lại từ DB: payload token chỉ là bản chụp lúc đăng nhập, cũ ngay sau PUT /user/me. */
  async getMe(account: UserEntity): Promise<UserEntity> {
    const user = await this.userRepository.getById(account.id);
    if (!user) {
      throw new NotFoundException(
        t("errors.base.notFoundId", { id: account.id }),
      );
    }
    return user;
  }

  async updateProfile(
    account: UserEntity,
    data: UpdateProfileDto,
  ): Promise<UserEntity> {
    return this.userRepository.updateById(account.id, data);
  }

  async doiMatKhau(account: UserEntity, data: DoiMatKhauDto): Promise<void> {
    const currentUser = await this.userRepository.getById(account.id);
    const isMatch =
      !!currentUser.password &&
      (await bcrypt.compare(data.matKhauCu, currentUser.password));
    if (!isMatch) {
      throw new BadRequestException(t("errors.user.wrongOldPassword"));
    }
    const hashedPassword = await bcrypt.hash(data.matKhauMoi, 10);
    await this.userRepository.updateById(account.id, {
      password: hashedPassword,
    });
    // thu hồi mọi phiên refresh cũ
    await this.authRepo.delete({ userId: account.id });
  }

  async adminInit(data: AdminInitDto) {
    const { username, password } = data;
    const existedAdmin = await this.userRepository.getOne(
      { vaiTro: VaiTro.ADMIN },
      {},
    );
    if (existedAdmin) {
      throw new BadRequestException(t("errors.user.adminExists"));
    }

    return this.userRepository.create({
      ma: "ADMIN9999",
      username,
      password: await bcrypt.hash(password, 10),
      hoTen: "Quản trị hệ thống",
      ngaySinh: new Date("1990-01-01"),
      vaiTro: VaiTro.ADMIN,
    });
  }
}
