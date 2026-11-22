import { Module } from "@nestjs/common";
import { TypeOrmModule } from "@nestjs/typeorm";
import { OauthController } from "@modules/oauth/controllers/oauth.controller";
import { OauthEntity } from "@modules/oauth/entities/oauth.entity";
import { OauthRepository } from "@modules/oauth/repositories/oauth.repository";
import { OauthService } from "@modules/oauth/services/oauth.service";

@Module({
  imports: [TypeOrmModule.forFeature([OauthEntity])],
  controllers: [OauthController],
  providers: [OauthService, OauthRepository],
  exports: [OauthService, OauthRepository],
})
export class OauthModule {}
