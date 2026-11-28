/** Dữ liệu tối thiểu để kiểm tra gợi ý có lộ đáp án không. */
export interface HintLeakSource {
  type: string;
  options: string[] | null;
  answer: string[] | null;
}

const escapeRe = (s: string): string => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/**
 * Các chuỗi không được xuất hiện trong gợi ý: đáp án được chấp nhận và, với mcq/matching
 * có đáp án dạng chữ cái (A, B, ...), nội dung lựa chọn tương ứng. Chuỗi < 2 ký tự bỏ qua.
 */
export function forbiddenHintTerms(q: HintLeakSource): string[] {
  const terms = new Set<string>();
  for (const raw of q.answer ?? []) {
    const a = raw.trim();
    if (a.length >= 2) terms.add(a.toLowerCase());
    if ((q.type === "mcq" || q.type === "matching") && q.options) {
      const byLetter = /^[A-Z]$/i.test(a)
        ? q.options[a.toUpperCase().charCodeAt(0) - 65]
        : undefined;
      const option = byLetter ?? q.options.find((o) => o.trim() === a);
      if (option && option.trim().length >= 2) {
        terms.add(option.trim().toLowerCase());
      }
    }
  }
  return [...terms];
}

/**
 * true nếu gợi ý chứa một đáp án (không phân biệt hoa thường, theo ranh giới từ để
 * "no" không khớp "not"/"know").
 */
export function hintLeaksAnswer(hint: string, q: HintLeakSource): boolean {
  const text = hint.toLowerCase();
  return forbiddenHintTerms(q).some((term) =>
    new RegExp(
      `(?<![\\p{L}\\p{N}])${escapeRe(term)}(?![\\p{L}\\p{N}])`,
      "u",
    ).test(text),
  );
}
