import { APP_GUARD } from "@nestjs/core/constants";
import { DynamicModule, Provider } from "@nestjs/common";
import { AuthGuard } from "@common/guards/auth.guard";
import { RolesGuard } from "@common/guards/role.guard";
import { ThrottlerGuard } from "@nestjs/throttler";
import { TypeOrmModule } from "@nestjs/typeorm";
import { ConfigModule, ConfigService } from "@nestjs/config";
import { AutoGenerateCodeSubscriber } from "@common/subscribers/auto-generate-code.subscriber";
import { SttSubscriber } from "@common/subscribers/stt.subscriber";
export const DefaultModules: DynamicModule[] = [
  TypeOrmModule.forRootAsync({
    imports: [ConfigModule],
    inject: [ConfigService],
    useFactory: (config: ConfigService) => {
      return {
        type: config.get<string>("database.type") as unknown as "postgres",
        host: config.get<string>("database.host"),
        port: config.get<number>("database.port"),
        username: config.get<string>("database.username"),
        password: config.get<string>("database.password"),
        database: config.get<string>("database.name"),
        autoLoadEntities: true,
        ssl: config.get<boolean>("database.ssl")
          ? {
              rejectUnauthorized: config.get<boolean>(
                "database.sslRejectUnauthorized",
              ),
            }
          : false,
        // ponytail: synchronize chỉ dev. Production dùng migration (bun run migration:run).
        synchronize: config.get<boolean>("database.synchronize"),
        migrations: [__dirname + "/../../migrations/*{.ts,.js}"],
        migrationsRun: config.get<boolean>("database.migrationsRun"),
        subscribers: [AutoGenerateCodeSubscriber, SttSubscriber],
      };
    },
  }),
];
export const DefaultProviders: Provider[] = [
  {
    provide: APP_GUARD,
    useClass: ThrottlerGuard,
  },
  {
    provide: APP_GUARD,
    useClass: AuthGuard,
  },
  {
    provide: APP_GUARD,
    useClass: RolesGuard,
  },
];
