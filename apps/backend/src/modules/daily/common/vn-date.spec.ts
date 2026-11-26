import { previousDay, todayInVn } from "./vn-date";

describe("vn-date", () => {
  it("todayInVn tính theo Asia/Ho_Chi_Minh (UTC+7)", () => {
    // 2026-11-26 16:59 UTC = 23:59 giờ VN => vẫn ngày 26
    expect(todayInVn(new Date("2026-11-26T16:59:00Z"))).toBe("2026-11-26");
    // 2026-11-26 17:00 UTC = 00:00 ngày 27 giờ VN
    expect(todayInVn(new Date("2026-11-26T17:00:00Z"))).toBe("2026-11-27");
  });

  it("previousDay qua ranh giới tháng và năm", () => {
    expect(previousDay("2026-12-01")).toBe("2026-11-30");
    expect(previousDay("2027-01-01")).toBe("2026-12-31");
    expect(previousDay("2028-03-01")).toBe("2028-02-29");
  });
});
