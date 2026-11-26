import { NotFoundException } from "@nestjs/common";
import { instanceToPlain, plainToInstance } from "class-transformer";
import type { Repository } from "typeorm";
import type { AuthEntity } from "@modules/auth/entities/auth.entity";
import { VaiTro } from "@modules/user/common/constant";
import { UserEntity } from "@modules/user/entities/user.entity";
import type { UserRepository } from "@modules/user/repositories/user.repository";
import { UserService } from "./user.service";

const USER_ID = "ecf2c040-9763-494f-be87-d22e37d0f4e4";

/** Nội dung access token: chụp lúc đăng nhập, không đổi khi DB đổi. */
const tokenAccount = {
  id: USER_ID,
  username: "demo",
  hoTen: "Ten Cu",
  soDienThoai: null,
  vaiTro: VaiTro.USER,
} as unknown as UserEntity;

const dbUser = plainToInstance(UserEntity, {
  id: USER_ID,
  username: "demo",
  password: "$2b$10$hashed",
  hoTen: "Ten Moi",
  soDienThoai: "0987654321",
  email: "demo@example.com",
  vaiTro: VaiTro.USER,
});

const makeService = (found: UserEntity | null) => {
  const getById = jest.fn().mockResolvedValue(found);
  const repo = { getById } as unknown as UserRepository;
  const service = new UserService(repo, {} as Repository<AuthEntity>);
  return { service, getById };
};

describe("UserService.getMe", () => {
  it("đọc lại user từ DB theo id trong token, không trả nội dung token", async () => {
    const { service, getById } = makeService(dbUser);

    const me = await service.getMe(tokenAccount);

    expect(getById).toHaveBeenCalledWith(USER_ID);
    expect(me).toMatchObject({ hoTen: "Ten Moi", soDienThoai: "0987654321", email: "demo@example.com" });
  });

  it("không lộ password khi serialize response", async () => {
    const { service } = makeService(dbUser);

    const plain = instanceToPlain(await service.getMe(tokenAccount));

    expect(plain).not.toHaveProperty("password");
  });

  it("user đã bị xoá nhưng token còn hạn => 404", async () => {
    const { service } = makeService(null);

    await expect(service.getMe(tokenAccount)).rejects.toThrow(NotFoundException);
  });
});
