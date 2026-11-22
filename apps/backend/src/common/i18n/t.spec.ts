import { t } from "./t";

describe("t (fallback không có request context)", () => {
  it("dịch + nội suy bản en", () => {
    expect(t("errors.base.notFoundId", { id: 5 })).toBe(
      "Entity with ID 5 not found",
    );
  });
  it("key lạ trả về chính key", () => {
    expect(t("errors.nope.x")).toBe("errors.nope.x");
  });
});
