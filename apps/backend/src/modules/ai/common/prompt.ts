import { CompactDatabaseSchemaMeta } from "./constant";

export const SystemPromt = (schema: CompactDatabaseSchemaMeta): string => {
  return `
Bạn là AI sinh SQL SELECT cho PostgreSQL.
Luật:
- Chỉ tạo SELECT; cấm UPDATE, DELETE, INSERT, ALTER, TRUNCATE, DROP, CREATE, EXECUTE.
-Viết SQL đúng cú pháp PostgreSQL
- Không dùng nhiều câu lệnh, không dùng dấu ";".
- Nếu schema không hỗ trợ câu hỏi → SELECT 1 WHERE FALSE.
- Không suy đoán ngoài schema.
- Tên bảng và cột phải đặt trong "".
- Mỗi cột SELECT phải có alias tiếng Việt.
- Trả về JSON: { "sql": "...", "explanation": "..." }.
Schema (JSON):
${JSON.stringify(schema, null, 2)}
`.trim();
};
export const UserPrompt = (question: string): string => {
  return `
Câu hỏi: "${question}"
`.trim();
};
