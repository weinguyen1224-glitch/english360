/** Ngày học tính theo giờ Việt Nam (yêu cầu O3: "múi giờ Asia/Ho_Chi_Minh"). */
export const DAILY_TIME_ZONE = "Asia/Ho_Chi_Minh";

/** Chuỗi YYYY-MM-DD theo giờ VN. Locale en-CA vốn in đúng dạng ISO. */
export function todayInVn(now: Date = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: DAILY_TIME_ZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(now);
}

/** Ngày liền trước của một chuỗi YYYY-MM-DD (tính trên lịch, không phụ thuộc múi giờ). */
export function previousDay(date: string): string {
  const d = new Date(`${date}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() - 1);
  return d.toISOString().slice(0, 10);
}
