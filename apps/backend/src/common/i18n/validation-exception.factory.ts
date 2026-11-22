import { BadRequestException } from "@nestjs/common";
import type { ValidationError } from "class-validator";
import { I18nContext } from "nestjs-i18n";

// Lấy tham số (min/max/danh sách enum) từ message mặc định của class-validator.
function argsOf(name: string, defaultMsg: string): Record<string, string> {
  if (name === "isEnum") {
    return { values: defaultMsg.split("following values:")[1]?.trim() ?? "" };
  }
  const n = defaultMsg.match(/-?\d+(\.\d+)?/)?.[0] ?? "";
  return { min: n, max: n };
}

function flatten(errors: ValidationError[], parent = ""): string[] {
  const ctx = I18nContext.current();
  return errors.flatMap((err) => {
    const path = parent ? `${parent}.${err.property}` : err.property;
    const own = Object.entries(err.constraints ?? {}).map(([name, msg]) => {
      if (!ctx) return `${path}: ${msg}`;
      const key = `validation.${name}`;
      const out = ctx.t(key, {
        args: { property: path, ...argsOf(name, msg) },
      });
      // key chưa có bản dịch => dùng message mặc định
      return out === key ? `${path}: ${msg}` : (out as string);
    });
    return [...own, ...flatten(err.children ?? [], path)];
  });
}

// ponytail: dịch theo tên constraint (isString, min, ...) nên không cần sửa 122 decorator.
// Muốn message riêng cho 1 field thì thêm `message` vào decorator đó.
export function i18nExceptionFactory(errors: ValidationError[]) {
  const messages = flatten(errors);
  return new BadRequestException(
    messages.length ? messages : ["invalid value"],
  );
}
