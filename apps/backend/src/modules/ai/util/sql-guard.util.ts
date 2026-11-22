const FORBIDDEN =
  /\b(update|delete|insert|drop|alter|truncate|create|execute|exec|into|grant|revoke|copy|call|vacuum|lock|pg_\w+|lo_\w+|dblink\w*)\b/;

export function isSafeSql(sql: string): boolean {
  if (!sql) return false;
  const normalized = sql.trim().toLowerCase();
  if (normalized.includes(";") || normalized.includes("--")) return false;
  if (normalized.includes("/*")) return false;
  if (!/^(select|with)\b/.test(normalized)) return false;
  return !FORBIDDEN.test(normalized);
}

export function sanitizeSqlForLogging(sql: string): string {
  return sql.replace(/\s+/g, " ").trim();
}
