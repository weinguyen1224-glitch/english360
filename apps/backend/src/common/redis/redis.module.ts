import {
  Global,
  Inject,
  Logger,
  Module,
  OnApplicationShutdown,
} from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import Redis from "ioredis";
import { REDIS_CLIENT } from "./redis.constants";

/**
 * Global Redis module. Provides `REDIS_CLIENT` (ioredis) or `null` khi
 * `REDIS_ENABLED` != true — consumer phải fallback (vd Throttler dùng in-memory).
 */
@Global()
@Module({
  providers: [
    {
      provide: REDIS_CLIENT,
      inject: [ConfigService],
      useFactory: (config: ConfigService): Redis | null => {
        if (!config.get<boolean>("redis.enabled")) return null;
        const logger = new Logger("Redis");
        const url = config.get<string>("redis.url");
        const options = {
          keyPrefix: config.get<string>("redis.keyPrefix"),
          maxRetriesPerRequest: 3,
          retryStrategy: (times: number) => Math.min(times * 200, 5000),
        };
        const client = url
          ? new Redis(url, options)
          : new Redis({
              ...options,
              host: config.get<string>("redis.host"),
              port: config.get<number>("redis.port"),
              password: config.get<string>("redis.password"),
              db: config.get<number>("redis.db"),
              tls: config.get<boolean>("redis.tls") ? {} : undefined,
            });
        client.on("error", (e) => logger.error(e.message));
        client.on("ready", () => logger.log("connected"));
        return client;
      },
    },
  ],
  exports: [REDIS_CLIENT],
})
export class RedisModule implements OnApplicationShutdown {
  constructor(@Inject(REDIS_CLIENT) private readonly client: Redis | null) {}

  async onApplicationShutdown() {
    await this.client?.quit();
  }
}
