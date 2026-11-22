import { Test, TestingModule } from "@nestjs/testing";
import { AppController } from "./app.controller";
import { AppService } from "./app.service";
import { DataSource } from "typeorm";
import { REDIS_CLIENT } from "@common/redis/redis.constants";

describe("AppController", () => {
  let appController: AppController;

  beforeEach(async () => {
    const app: TestingModule = await Test.createTestingModule({
      controllers: [AppController],
      providers: [
        AppService,
        { provide: DataSource, useValue: { query: jest.fn() } },
        { provide: REDIS_CLIENT, useValue: null },
      ],
    }).compile();

    appController = app.get<AppController>(AppController);
  });

  describe("root", () => {
    it('should return "Hello World!"', () => {
      expect(appController.getHello()).toBe("Hello World!");
    });
  });

  describe("health", () => {
    it("returns ok when DB reachable", async () => {
      await expect(appController.health()).resolves.toEqual({
        status: "ok",
        db: "up",
        redis: "disabled",
      });
    });
  });
});
