/**
 * Tự động sinh mã theo format: {PREFIX}{TIMESTAMP}{RANDOM}
 * - PREFIX: 2-3 ký tự viết hoa
 * - TIMESTAMP: 10 chữ số cuối của timestamp
 * - RANDOM: 3 ký tự ngẫu nhiên (chữ + số)
 *
 * @param prefix - Tiền tố mã (VD: 'TL', 'XG', 'KH')
 * @example
 * @AutoGenerateCode('TL')
 * export class TaiLieuEntity extends BaseEntity {}
 * // Sinh mã: TL1731423456A2B
 */
export function AutoGenerateCode(prefix: string) {
  return function <T extends { new (...args: unknown[]): object }>(
    constructor: T,
  ) {
    (constructor as { __autoGeneratePrefix?: string }).__autoGeneratePrefix =
      prefix;
    return constructor;
  };
}
