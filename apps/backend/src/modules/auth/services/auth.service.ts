import { t } from "@common/i18n/t";
import {
  BadRequestException,
  Injectable,
  UnauthorizedException,
} from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { JwtService } from "@nestjs/jwt";

import * as bcrypt from "bcrypt";
import { randomUUID } from "node:crypto";
import { UserEntity } from "src/modules/user/entities/user.entity";
import { UAParser } from "ua-parser-js";

import { VaiTro } from "@modules/user/common/constant";
import { UserRepository } from "@modules/user/repositories/user.repository";
import type { Request } from "express";
import { LoginDto } from "../dto/login.dto";
import { RegisterDto } from "../dto/register.dto";
import { AuthRepository } from "../repositories/auth.repository";
export interface AuthResult {
  payload: Partial<UserEntity>;
  accessToken: string;
  accessExpireAt: number;
  refreshToken: string;
}

@Injectable()
export class AuthService {
  constructor(
    private userRepository: UserRepository,
    private jwtService: JwtService,
    private readonly authRepository: AuthRepository,
    private readonly config: ConfigService,
  ) {}

  async refresh(refreshToken: string): Promise<AuthResult> {
    const { sub, jti } = await this.verifyRefreshToken(refreshToken);
    const session = await this.authRepository.getOne({ jti, userId: sub });
    const user = session && (await this.userRepository.getOne({ id: sub }));
    if (!session || !user || user.active === false) {
      throw new UnauthorizedException(t("errors.auth.sessionExpired"));
    }
    const result = await this.issueTokens(user, randomUUID());
    const { jti: newJti, exp } = this.jwtService.decode(result.refreshToken);
    // Compare-and-swap theo jti cũ: 2 request refresh song song chỉ 1 request thắng.
    const { affected } = await this.authRepository.updateOne(
      { id: session.id, jti },
      { jti: newJti, exp },
    );
    if (!affected) {
      throw new UnauthorizedException(t("errors.auth.sessionExpired"));
    }
    return result;
  }

  async logout(refreshToken: string): Promise<void> {
    const { sub, jti } = await this.verifyRefreshToken(refreshToken);
    await this.authRepository.deleteOne({ jti, userId: sub });
  }

  private async verifyRefreshToken(
    refreshToken: string,
  ): Promise<{ sub: string; jti: string }> {
    try {
      return await this.jwtService.verifyAsync(refreshToken, {
        secret: this.config.getOrThrow<string>("jwt.refreshSecret"),
      });
    } catch {
      throw new UnauthorizedException(t("errors.auth.invalidRefresh"));
    }
  }

  private async startSession(
    req: Request,
    user: UserEntity,
  ): Promise<AuthResult> {
    const result = await this.issueTokens(user, randomUUID());
    const { jti, exp } = this.jwtService.decode(result.refreshToken);
    await this.authRepository.create({
      userId: user.id,
      ip: req.ip,
      userAgent: new UAParser(req.headers["user-agent"]).getResult(),
      origin: req.headers.origin,
      jti,
      exp,
    });
    return result;
  }

  private async issueTokens(
    user: UserEntity,
    jti: string,
  ): Promise<AuthResult> {
    const payload: Partial<UserEntity> = {
      id: user.id,
      username: user.username,
      vaiTro: user.vaiTro,
      soDienThoai: user.soDienThoai,
      hoTen: user.hoTen,
      ma: user.ma,
      avatarUrl: user.avatarUrl,
    };
    const accessToken = await this.jwtService.signAsync(payload);
    const refreshToken = await this.jwtService.signAsync(
      { sub: user.id },
      {
        secret: this.config.getOrThrow<string>("jwt.refreshSecret"),
        expiresIn: this.config.getOrThrow("jwt.refreshExpiresIn"),
        jwtid: jti,
      },
    );
    const { exp } = this.jwtService.decode(accessToken);
    return { payload, accessToken, accessExpireAt: exp, refreshToken };
  }

  async login(req: Request, data: LoginDto): Promise<AuthResult> {
    const user = await this.userRepository.getOne({ username: data.username });
    const isMatch =
      !!user?.password && (await bcrypt.compare(data.password, user.password));
    if (!user || !isMatch || user.active === false) {
      throw new UnauthorizedException(t("errors.auth.invalidCredentials"));
    }
    return this.startSession(req, user);
  }

  async register(req: Request, data: RegisterDto): Promise<AuthResult> {
    const existedUsername = await this.userRepository.getOne(
      { username: data.username },
      {},
    );
    if (existedUsername) {
      throw new BadRequestException(t("errors.auth.usernameTaken"));
    }
    if (data.email) {
      const existedEmail = await this.userRepository.getOne(
        { email: data.email },
        {},
      );
      if (existedEmail) {
        throw new BadRequestException(t("errors.auth.emailTaken"));
      }
    }
    const vaiTro = VaiTro.USER;

    const hashedPassword = await bcrypt.hash(data.password, 10);
    const user = await this.userRepository.create({
      username: data.username,
      password: hashedPassword,
      hoTen: data.hoTen,
      soDienThoai: data.soDienThoai,
      email: data.email,
      diaChi: data.diaChi,
      ngaySinh: data.ngaySinh,
      vaiTro,
      ma: `USER-${Date.now()}-${randomUUID().slice(0, 6)}`,
    });

    return this.startSession(req, user);
  }
}
