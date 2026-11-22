import { REDIS_CLIENT } from "@common/redis/redis.constants";
import { Inject, Injectable } from "@nestjs/common";
import type Redis from "ioredis";
import { DataSource } from "typeorm";

@Injectable()
export class AppService {
  constructor(
    private readonly dataSource: DataSource,
    @Inject(REDIS_CLIENT) private readonly redis: Redis | null,
  ) {}

  getHello(): string {
    return "Hello World!";
  }

  async health(): Promise<{
    status: "ok";
    db: "up";
    redis: "up" | "disabled";
  }> {
    // nosemgrep: no-sql-in-service -- probe SELECT 1, không có nghiệp vụ
    await this.dataSource.query("SELECT 1"); // lỗi => 500 => probe fail
    if (this.redis) await this.redis.ping();
    return { status: "ok", db: "up", redis: this.redis ? "up" : "disabled" };
  }

  ping(): { message: string; timestamp: string } {
    return { message: "pong", timestamp: new Date().toISOString() };
  }

  echo(body: unknown): { received: unknown } {
    return { received: body };
  }
}
