import { Test } from "@nestjs/testing";
import { ConfigModule } from "@nestjs/config";
import configuration from "@config/configuration";
import { RedisModule } from "../redis.module";
import { REDIS_CLIENT } from "../redis.constants";

const build = async (env: Record<string, string>) => {
  Object.assign(process.env, env);
  return Test.createTestingModule({
    imports: [
      ConfigModule.forRoot({ isGlobal: true, load: [configuration] }),
      RedisModule,
    ],
  }).compile();
};

describe("RedisModule", () => {
  afterEach(() => {
    delete process.env.REDIS_ENABLED;
    delete process.env.REDIS_HOST;
  });

  it("provides null when REDIS_ENABLED != true (fallback in-memory)", async () => {
    const mod = await build({ REDIS_ENABLED: "false" });
    expect(mod.get(REDIS_CLIENT)).toBeNull();
    await mod.close();
  });

  it("provides ioredis client with key prefix when enabled", async () => {
    // lazyConnect không có trong factory; trỏ host không tồn tại, chỉ kiểm tra khởi tạo
    const mod = await build({ REDIS_ENABLED: "true", REDIS_HOST: "127.0.0.1" });
    const client = mod.get(REDIS_CLIENT);
    expect(client).not.toBeNull();
    expect(client.options.keyPrefix).toBe("app:");
    client.disconnect();
    await mod.close().catch(() => undefined);
  });
});
