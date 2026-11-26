# AI module — cách dùng `LlmService`

```ts
// your.module.ts
@Module({ imports: [AiModule], ... })

// your.service.ts
class ExplainResult { @IsString() explanation!: string; }

constructor(private readonly llm: LlmService) {}

const res = await this.llm.generateJson({
  system: "You are an IELTS tutor...",
  user: JSON.stringify({ question, answer }),
  schema: ExplainResult,   // class-validator DTO; sai schema => retry 1 lần rồi 500
  fixture: "explain",      // file fixtures/explain.json dùng khi LLM_MOCK=true
  temperature: 0.3,
});

for await (const chunk of this.llm.chat(messages)) res.write(chunk); // stream (chat O5)
```

- `LLM_MOCK=true` trong `.env`: không gọi LLM, đọc `fixtures/<fixture>.json`. Fixture cũng bị validate theo `schema`, nên mock và thật luôn cùng format.
- Thêm fixture mới: tạo file trong `fixtures/`, đặt tên theo tính năng của mình (vd `hint.json`).
- Prompt yêu cầu **JSON object** ở root (`response_format: json_object`; provider không hỗ trợ thì đặt `LLM_JSON_MODE=false`); muốn trả mảng thì bọc lại: `{ "questions": [...] }`.
- Timeout 60 giây mỗi lần gọi.
