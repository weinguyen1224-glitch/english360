import { Module } from "@nestjs/common";
import { AuthController } from "./controller/AuthController";
import { AuthService } from "./services/auth.service";

import { JwtModule } from "@nestjs/jwt";
import { TypeOrmModule } from "@nestjs/typeorm";
import { UserModule } from "src/modules/user/user.module";
import { ConfigService } from "@nestjs/config";
import { AuthEntity } from "./entities/auth.entity";
import { AuthRepository } from "./repositories/auth.repository";

@Module({
  imports: [
    TypeOrmModule.forFeature([AuthEntity]),
    UserModule,
    JwtModule.registerAsync({
      global: true,
      inject: [ConfigService],
      useFactory: (config: ConfigService) => ({
        secret: config.getOrThrow<string>("jwt.secret"),
        signOptions: { expiresIn: config.getOrThrow("jwt.expiresIn") },
      }),
    }),
  ],
  controllers: [AuthController],
  providers: [AuthService, AuthRepository],
})
export class AuthModule {}
