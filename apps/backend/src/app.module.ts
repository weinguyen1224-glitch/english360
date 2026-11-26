import { MillionaireModule } from '@modules/millionaire/millionaire.module';
import { DailyModule } from '@modules/daily/daily.module';
import { ChatModule } from '@modules/chat/chat.module';
import { GrammarModule } from '@modules/grammar/grammar.module';
import { VocabModule } from '@modules/vocab/vocab.module';
import { StatsModule } from '@modules/stats/stats.module';
import { PracticeModule } from '@modules/practice/practice.module';
import { AssessmentModule } from '@modules/assessment/assessment.module';
import { Module } from "@nestjs/common";
import { AppController } from "./app.controller";
import { AppService } from "./app.service";
import { ConfigModule, ConfigService } from "@nestjs/config";
import { ThrottlerModule } from "@nestjs/throttler";
import { ThrottlerStorageRedisService } from "@nest-lab/throttler-storage-redis";
import type Redis from "ioredis";
import { RedisModule } from "@common/redis/redis.module";
import { REDIS_CLIENT } from "@common/redis/redis.constants";
import { UserModule } from "@modules/user/user.module";
import { FileModule } from "@modules/file/file.module";
import { AiModule } from "@modules/ai/ai.module";
import { AuthModule } from "@modules/auth/auth.module";
import { DefaultModules, DefaultProviders } from "@config/module/config";
import configuration from "@config/configuration";
import { OauthModule } from "@modules/oauth/oauth.module";
import { join } from "node:path";
import {
  AcceptLanguageResolver,
  HeaderResolver,
  I18nModule,
  QueryResolver,
} from "nestjs-i18n";

@Module({
  imports: [
    ...DefaultModules,
    ConfigModule.forRoot({
      isGlobal: true,
      load: [configuration],
    }),
    // Thứ tự resolver: ?lang= > header x-lang > Accept-Language > fallback.
    I18nModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService) => ({
        fallbackLanguage: config.get<string>("i18n.defaultLanguage") ?? "vi",
        loaderOptions: {
          path: join(__dirname, "i18n"),
          watch: config.get<string>("server.env") === "development",
        },
      }),
      resolvers: [
        { use: QueryResolver, options: ["lang"] },
        new HeaderResolver(["x-lang"]),
        AcceptLanguageResolver,
      ],
    }),
    RedisModule,
    ThrottlerModule.forRootAsync({
      inject: [REDIS_CLIENT],
      // Có Redis: đếm chung giữa các instance. Không: in-memory (1 instance).
      useFactory: (redis: Redis | null) => ({
        throttlers: [
          { name: "short", ttl: 1000, limit: 10 },
          { name: "medium", ttl: 10000, limit: 50 },
          { name: "long", ttl: 60000, limit: 100 },
        ],
        storage: redis ? new ThrottlerStorageRedisService(redis) : undefined,
      }),
    }),
    UserModule,
    FileModule,
    AiModule,
    AuthModule,
    OauthModule,
    AssessmentModule,
    PracticeModule,
    StatsModule,
    VocabModule,
    GrammarModule,
    ChatModule,
    DailyModule,
    MillionaireModule,
  ],
  controllers: [AppController],
  providers: [...DefaultProviders, AppService],
})
export class AppModule {}
