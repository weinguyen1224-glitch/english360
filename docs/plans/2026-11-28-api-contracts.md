# Hợp đồng API cho các module còn thiếu (2026-11-28)

Mọi response JSON bọc `{ success, data }` (ResponseTransformInterceptor) — mobile đọc `res.data['data']`.
Lỗi: `{ message: { message: string | string[] } }` — mobile dùng `GradingRemoteService.errorMessage(e)`.
Tất cả cần JWT (guard global). Field id = uuid string.

`Card = { id, word, ipa, pos, meaningVi, example, cefr }`

## Vocab (O1a backend / O2 mobile)
| Method | Path | Body/Query | Response |
|---|---|---|---|
| GET | /vocab/decks | – | `[{ id, slug, title, topic, description, cardCount, dueCount, newCount }]` (bộ seed dùng chung + bộ user tự tạo) |
| GET | /vocab/decks/:id | – | `{ id, slug, title, topic, description, cards: Card[] }` |
| POST | /vocab/decks/generate | `{ topic?: string, count: 5..30 }` | deck như GET /vocab/decks/:id (AI sinh, không trùng từ đã có của user) |
| GET | /vocab/due | `?deckId=&limit=` | `{ total, cards: Card[] }` — thẻ đến hạn ôn trước, rồi thẻ mới |
| POST | /vocab/cards/:id/review | `{ grade: 0..5 }` | `{ cardId, nextReviewAt, interval, easiness, repetitions }` (SM-2) |

Mobile map nút: Again=1, Hard=3, Good=4, Easy=5.
`VocabService.pickNew(userId, count): Promise<Card[]>` được export cho daily.

## Daily (O3a / O3b) — giữ nguyên swagger hiện có
`GET /daily/today?words=&questions=` → `{ date, words: Card[], questions: [{ id, type, prompt, options?, answer: string[], explanation?, tags }], done, streak }`
`POST /daily/today/complete` → `{ streak }`. Streak lưu DB.

## Grammar (O4a / O4b) — giữ nguyên swagger hiện có
`GET /grammar?q=&group=` → `[{ slug, title, group }]`
`GET /grammar/:slug` → `{ slug, title, group, formula, usage, examples[], commonMistakes[], suggestedQuestions[] }`
Dữ liệu: `seed/grammar/grammar-structures.json`.

## Chat (O5a, O6a / O5b, O6b)
| Method | Path | Body | Response |
|---|---|---|---|
| POST | /chat/conversations | `{ title? }` | `{ id, title, createdAt, updatedAt }` |
| GET | /chat/conversations | – | `[{ id, title, createdAt, updatedAt }]` mới nhất trước |
| GET | /chat/conversations/:id/messages | – | `[{ id, role: "user"\|"assistant", content, createdAt }]` cũ nhất trước |
| POST | /chat/conversations/:id/messages | `{ content, context?: { grammarSlug?, questionId? }, explainLang: "vi"\|"en" }` | **SSE** `text/event-stream`, KHÔNG bọc `data` |

SSE events (mỗi event 1 dòng `data: <json>\n\n`):
- `{"delta":"..."}` nhiều lần
- cuối: `{"done":true,"messageId":"...","suggestions":["..","..",".."],"quiz":{"topic":"...","count":10}}` (`quiz` chỉ có khi user xin tạo quiz)
- lỗi: `{"error":"..."}` rồi đóng.
Giới hạn 30 tin/giờ/người (429).

## Hint (H5 / A6)
| Method | Path | Body | Response |
|---|---|---|---|
| POST | /questions/:id/hint | `{ level: 1\|2, attemptId? }` | `{ hint, level }` — có attemptId thì đánh dấu |
| POST | /practice/sessions/:id/hint | `{ questionId, level: 1\|2 }` | `{ hint, level }` |

Item trong attempt (`GET /attempts/:id`) và phiên luyện (`GET /practice/sessions/:id`) thêm `hintLevel: number | null`.

## Millionaire (D7)
Question gửi xuống: `{ id, prompt, options: [4 string] }` — KHÔNG có đáp án.
| Method | Path | Body | Response |
|---|---|---|---|
| POST | /millionaire/games | `{}` | `Game` |
| GET | /millionaire/games/:id | – | `Game` |
| POST | /millionaire/games/:id/answer | `{ questionId, value }` | `{ correct, answer, game: Game }` |
| POST | /millionaire/games/:id/lifeline | `{ type: "fifty"\|"audience"\|"ai" }` | fifty `{ remove: [string, string] }`, audience `{ percents: { [option]: number } }`, ai `{ hint }` |
| POST | /millionaire/games/:id/walk-away | – | `Game` |

`Game = { id, status: "playing"|"won"|"lost"|"walked", index (0..14), question: Question|null, prize, ladder: number[15], safeIndexes: [4, 9], lifelines: { fifty: bool, audience: bool, ai: bool } }` (lifeline true = còn dùng được). AI gợi ý: client đếm 20 giây.
