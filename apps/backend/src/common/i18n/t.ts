import { I18nContext } from "nestjs-i18n";
import * as en from "../../i18n/en/errors.json";

type Args = Record<string, string | number>;

/**
 * Dịch message lỗi theo ngôn ngữ của request hiện tại (AsyncLocalStorage của nestjs-i18n).
 * Key dạng "errors.<nhóm>.<tên>" (file src/i18n/<lang>/errors.json).
 * Ngoài request (unit test, cron, bootstrap) không có context => dùng bản en.
 */
export function t(key: string, args: Args = {}): string {
  const ctx = I18nContext.current();
  if (ctx) return ctx.t(key, { args });
  const text = key
    .replace(/^errors\./, "")
    .split(".")
    .reduce<unknown>(
      (o, k) => (o as Record<string, unknown> | undefined)?.[k],
      en,
    );
  return typeof text === "string"
    ? text.replace(/\{(\w+)\}/g, (m, k: string) =>
        k in args ? String(args[k]) : m,
      )
    : key;
}

