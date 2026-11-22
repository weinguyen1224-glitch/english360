import { ExecutionContext, UnauthorizedException } from "@nestjs/common";
import { AuthGuard } from "../auth.guard";
import { RolesGuard } from "../role.guard";
import { IS_PUBLIC_KEY } from "../../decorators/public.decorator";
import { ROLES_KEY } from "../../decorators/roles.decorator";
import { VaiTro } from "src/modules/user/common/constant";

const ctx = (req: any = {}): ExecutionContext =>
  ({
    getHandler: () => "h",
    getClass: () => "c",
    switchToHttp: () => ({ getRequest: () => req }),
  }) as any;

const reflector = (meta: Record<string, unknown>) =>
  ({ getAllAndOverride: (k: string) => meta[k] }) as any;

describe("AuthGuard", () => {
  const config = { getOrThrow: jest.fn(() => "secret") } as any;
  const jwt = { verifyAsync: jest.fn() } as any;
  const make = (meta = {}) => new AuthGuard(jwt, reflector(meta), config);
  beforeEach(() => jwt.verifyAsync.mockReset());

  it("allows @Public without token", async () => {
    await expect(make({ [IS_PUBLIC_KEY]: true }).canActivate(ctx())).resolves.toBe(true);
    expect(jwt.verifyAsync).not.toHaveBeenCalled();
  });

  it.each([undefined, "Basic abc", "Bearer"])("rejects header %p", async (h) => {
    await expect(
      make().canActivate(ctx({ headers: { authorization: h } })),
    ).rejects.toThrow(UnauthorizedException);
  });

  it("rejects invalid token", async () => {
    jwt.verifyAsync.mockRejectedValue(new Error("bad"));
    await expect(
      make().canActivate(ctx({ headers: { authorization: "Bearer x" } })),
    ).rejects.toThrow(UnauthorizedException);
  });

  it("sets request.account and verifies with config secret", async () => {
    jwt.verifyAsync.mockResolvedValue({ id: 1 });
    const req: any = { headers: { authorization: "Bearer tok" } };
    await expect(make().canActivate(ctx(req))).resolves.toBe(true);
    expect(req.account).toEqual({ id: 1 });
    expect(jwt.verifyAsync).toHaveBeenCalledWith("tok", { secret: "secret" });
  });
});

describe("RolesGuard", () => {
  const make = (roles?: string[]) => new RolesGuard(reflector({ [ROLES_KEY]: roles }));

  it("allows when no roles required", () => {
    expect(make().canActivate(ctx())).toBe(true);
    expect(make([]).canActivate(ctx())).toBe(true);
  });
  it("allows matching role and admin", () => {
    expect(make([VaiTro.USER]).canActivate(ctx({ account: { vaiTro: VaiTro.USER } }))).toBe(true);
    expect(make([VaiTro.USER]).canActivate(ctx({ account: { vaiTro: VaiTro.ADMIN } }))).toBe(true);
  });
  it("denies other role and missing account", () => {
    expect(make([VaiTro.ADMIN]).canActivate(ctx({ account: { vaiTro: VaiTro.USER } }))).toBe(false);
    expect(make([VaiTro.ADMIN]).canActivate(ctx({}))).toBe(false);
  });
});
