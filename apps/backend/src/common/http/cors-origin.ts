/**
 * Kiểm tra Origin theo danh sách CORS_ORIGIN. Mỗi mục là một origin đầy đủ, hoặc mẫu có cổng
 * "*" (vd "http://localhost:*") cho web chạy local: Flutter web/Vite đổi cổng mỗi lần chạy.
 * Chỉ cho phép "*" ở vị trí cổng, không cho wildcard tên miền. Riêng mục "*" đứng một mình
 * = cho mọi origin (chỉ nên dùng cho máy dev/test, người cấu hình chủ động đặt).
 */
export function corsOriginMatcher(
  allowed: readonly string[],
): (origin: string) => boolean {
  if (allowed.some((e) => e.trim() === "*")) return () => true;
  const exact = new Set<string>();
  const portPatterns: RegExp[] = [];
  for (const entry of allowed) {
    const m = /^(https?:\/\/[^/:*]+):\*$/.exec(entry);
    if (m) {
      const base = m[1].replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      portPatterns.push(new RegExp(`^${base}(:\\d{1,5})?$`));
    } else {
      exact.add(entry.replace(/\/$/, ""));
    }
  }
  return (origin) =>
    exact.has(origin) || portPatterns.some((re) => re.test(origin));
}

/** Hàm `origin` cho app.enableCors: request không có Origin (app mobile, curl) luôn được qua. */
export function corsOriginOption(
  allowed: readonly string[],
): (
  origin: string | undefined,
  cb: (err: Error | null, allow?: boolean) => void,
) => void {
  const matches = corsOriginMatcher(allowed);
  return (origin, cb) => cb(null, !origin || matches(origin));
}
