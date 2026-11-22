import { UnauthorizedException } from "@nestjs/common";
import { JwtService } from "@nestjs/jwt";
import type { Request } from "express";
import { AuthService } from "./auth.service";

describe("AuthService session", () => {
  const config = {
    getOrThrow: (key: string) =>
      ({
        "jwt.secret": "access-secret",
        "jwt.refreshSecret": "refresh-secret",
        "jwt.refreshExpiresIn": "7d",
      })[key],
  };
  const user = { id: "u1", username: "a", ma: "U1", vaiTro: "USER" };
  const req = { ip: "1.1.1.1", headers: {} } as unknown as Request;
  let sessions: Record<string, any>[];
  let service: AuthService;

  beforeEach(() => {
    sessions = [];
    const userRepository = { getOne: jest.fn().mockResolvedValue(user) };
    const authRepository = {
      create: jest.fn(async (row) => {
        const saved = { id: `s${sessions.length}`, ...row };
        sessions.push(saved);
        return saved;
      }),
      getOne: jest.fn(async ({ jti, userId }) =>
        sessions.find((s) => s.jti === jti && s.userId === userId) ?? null,
      ),
      updateOne: jest.fn(async ({ id, jti }, data) => {
        const s = sessions.find((x) => x.id === id && x.jti === jti);
        if (s) Object.assign(s, data);
        return { affected: s ? 1 : 0 };
      }),
      deleteOne: jest.fn(async ({ jti, userId }) => {
        sessions = sessions.filter(
          (s) => !(s.jti === jti && s.userId === userId),
        );
      }),
    };
    service = new AuthService(
      userRepository as any,
      new JwtService({ secret: "access-secret", signOptions: { expiresIn: "1h" } }),
      authRepository as any,
      config as any,
    );
  });

  const loginUser = () => service["startSession"](req, user as any);

  it("rotates refresh token and rejects the old one", async () => {
    const first = await loginUser();
    const second = await service.refresh(first.refreshToken);
    expect(second.refreshToken).not.toBe(first.refreshToken);
    await expect(service.refresh(first.refreshToken)).rejects.toThrow(
      UnauthorizedException,
    );
    await expect(service.refresh(second.refreshToken)).resolves.toBeDefined();
  });

  it("concurrent refresh with same token: only one wins", async () => {
    const { refreshToken } = await loginUser();
    const results = await Promise.allSettled([
      service.refresh(refreshToken),
      service.refresh(refreshToken),
    ]);
    expect(results.filter((r) => r.status === "fulfilled")).toHaveLength(1);
  });

  it("logout revokes the session", async () => {
    const { refreshToken } = await loginUser();
    await service.logout(refreshToken);
    await expect(service.refresh(refreshToken)).rejects.toThrow(
      UnauthorizedException,
    );
  });

  it("rejects garbage token", async () => {
    await expect(service.logout("nope")).rejects.toThrow(UnauthorizedException);
  });
});
