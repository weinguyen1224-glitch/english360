import { i18nExceptionFactory } from "./validation-exception.factory";

describe("i18nExceptionFactory", () => {
  it("không crash với lỗi lồng nhau (constraints undefined)", () => {
    const ex = i18nExceptionFactory([
      {
        property: "a",
        children: [
          { property: "b", constraints: { isString: "b must be a string" } },
        ],
      } as any,
    ]);
    expect(ex.getStatus()).toBe(400);
    expect((ex.getResponse() as any).message).toEqual([
      "a.b: b must be a string",
    ]);
  });
});
