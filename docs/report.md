---
status: draft
owner: Duy
last-reviewed: 2026-11-28
---

# BÁO CÁO ĐỒ ÁN: ENGLISH360

**Ứng dụng luyện thi IELTS có AI chấm điểm và gia sư ảo**

| Thành viên         | Vai trò                                                                                                                         |
| ------------------ | ------------------------------------------------------------------------------------------------------------------------------- |
| Nguyễn Tiến Duy    | Khung dự án, AI core, chấm Writing/Speaking, kiểm định, game "Ai là triệu phú", build release                                   |
| Vương Ngọc Hiệp    | Ngân hàng đề, làm/nộp bài, chấm Reading/Listening, giải thích, luyện quiz, gợi ý, thống kê, bài học hằng ngày, backend ngữ pháp |
| Nguyễn Hải Đăng    | Mobile: làm bài 4 kỹ năng, kết quả, luyện quiz; backend flashcard, chatbot                                                      |
| Vũ Đức Doanh       | Mobile: flashcard, ngữ pháp, chatbot gia sư                                                                                     |
| Nguyễn Quang Thắng | Dữ liệu, mobile Home/Lịch sử/Cài đặt, kiểm thử, tổng hợp báo cáo                                                                |

---

## 1. Giới thiệu, mục tiêu, phạm vi

### 1.1 Bài toán

Người học IELTS tại Việt Nam gặp ba vấn đề:

- Kỹ năng Writing và Speaking cần người chấm. Thuê giáo viên thì đắt, và phải chờ vài ngày mới có kết quả.
- Đề luyện miễn phí thường chỉ có đáp án, không giải thích vì sao đúng hay sai.
- Từ vựng học xong nhanh quên, vì không có lịch ôn lại.

English360 giải quyết bằng một ứng dụng di động gồm:

- thi thử đủ 4 kỹ năng, có quy đổi band IELTS;
- AI chấm Writing/Speaking theo rubric chính thức, mỗi lần gọi LLM có timeout 60 giây (chưa đo thời gian thực tế);
- AI giải thích từng câu và gợi ý 2 cấp, có hậu kiểm heuristic để hạn chế lộ đáp án;
- flashcard lặp lại ngắt quãng (SM-2) và bài học hằng ngày có chuỗi ngày học (streak);
- gia sư chat có ngữ cảnh và game "Ai là triệu phú" để tăng hứng thú.

### 1.2 Đối tượng

Học sinh, sinh viên đang luyện IELTS band 4.0–7.0, dùng điện thoại Android, học mỗi ngày 15–30 phút.

### 1.3 Phạm vi

| Có                                                             | Không có                                      |
| -------------------------------------------------------------- | --------------------------------------------- |
| 4 kỹ năng: Listening, Reading, Writing, Speaking               | Điểm IELTS chính thức (band chỉ là ước lượng) |
| AI chấm Writing (TR/CC/LR/GRA) và Speaking (FC/LR/GRA/Phát âm) | Thi trực tuyến có giám thị                    |
| Luyện quiz từ 3 nguồn: ngân hàng, AI sinh, điểm yếu            | Thanh toán, gói trả phí                       |
| Flashcard SM-2, AI sinh bộ từ theo chủ đề                      | Chế độ offline hoàn toàn                      |
| 40 chủ điểm ngữ pháp, chat gia sư                              | Ứng dụng iOS (chưa build, chưa kiểm thử)      |
| Bài học hằng ngày, streak, thống kê                            | Trang quản trị nội dung                       |
| Game "Ai là triệu phú" 15 câu                                  | Lớp học, giáo viên                            |

---

## 2. Kiến trúc hệ thống

### 2.1 Sơ đồ tổng thể

```mermaid
graph TD
    M[Mobile Flutter<br/>Riverpod, auto_route, Dio] -->|REST + SSE, JWT| B[Backend NestJS 11]
    B --> DB[(PostgreSQL<br/>TypeORM 0.3)]
    B --> L[LlmService]
    L --> P[OpenAiCompatProvider]
    P --> X[LLM: DeepSeek / OpenAI / Groq / Ollama]
    L -.LLM_MOCK.-> F[Fixtures JSON]
    B --> AZ[Azure Speech<br/>STT + Pronunciation]
    B --> FS[Lưu file audio]
```

Repo dạng monorepo:

- `apps/backend`: NestJS, gồm 13 module (`auth`, `oauth`, `user`, `file`, `ai`, `assessment`, `practice`, `stats`, `vocab`, `grammar`, `chat`, `daily`, `millionaire`).
- `apps/mobile`: Flutter, gồm 12 nhóm màn hình.
- `docs`: tài liệu nghiệp vụ và các quyết định kiến trúc (ADR).

Hợp đồng API lấy từ `apps/backend/swagger.json`. Mobile không tự định nghĩa format.

### 2.2 Lý do chọn công nghệ

| Thành phần | Lựa chọn                                             | Lý do                                                                                                        |
| ---------- | ---------------------------------------------------- | ------------------------------------------------------------------------------------------------------------ |
| Backend    | NestJS 11 + TypeScript                               | Module rõ ràng, có DI để thay mock khi test, Swagger tự sinh                                                 |
| CSDL       | PostgreSQL + TypeORM                                 | Cần quan hệ chặt (đề–phần–câu–bài làm) và JSONB cho dữ liệu linh hoạt (`grading`, `options`, snapshot daily) |
| Migration  | Viết tay                                             | Kiểm soát index và ràng buộc UNIQUE dùng để chống race condition                                             |
| LLM        | SDK `openai` gọi API tương thích `/chat/completions` | Đổi nhà cung cấp chỉ bằng biến môi trường. DeepSeek rẻ, Ollama chạy local khi demo                           |
| Speech     | Azure Speech                                         | Có sẵn Pronunciation Assessment (điểm độ chính xác, độ trôi chảy) mà LLM không làm được                      |
| Mobile     | Flutter + Riverpod + auto_route                      | Một codebase, ghi âm bằng `record`, phát audio bằng `just_audio`                                             |
| Xác thực   | JWT access + refresh xoay vòng                       | Refresh lưu theo `jti` trong bảng `auth` nên thu hồi được từng thiết bị                                      |

### 2.3 Sơ đồ ERD

Hệ thống có 22 bảng (22 file `*.entity.ts`). Mọi bảng kế thừa `BaseEntity`: `id uuid`, `ma` (unique), `stt`, `createdAt`, `updatedAt`, `deletedAt` (soft delete). Sơ đồ dưới chỉ vẽ quan hệ chính; `test`/`grammar`/`file` và cột chi tiết xem `docs/architecture.md`. `question_hint.questionId` là quan hệ logic (dùng chung cho câu đề thi và câu luyện), **không có FK**.

```mermaid
erDiagram
    user ||--o{ auth : ""
    user ||--o{ oauth : ""
    user ||--o{ attempt : ""
    user ||--o{ practice_session : ""
    user ||--o{ vocab_deck : "owner (null = hệ thống)"
    user ||--o{ vocab_card_review : ""
    user ||--o{ chat_conversation : ""
    user ||--o{ daily_lesson : ""
    user ||--o{ millionaire_game : ""
    test ||--o{ test_section : ""
    test_section ||--o{ test_question : ""
    test ||--o{ attempt : ""
    attempt ||--o{ attempt_answer : ""
    test_question ||--o{ attempt_answer : ""
    test_question ||--o{ question_explanation : "cache"
    test_question ||..o{ question_hint : "logic, không FK"
    user ||--o{ file : ""
    user ||--o{ practice_question : "AI sinh"
    practice_session ||--o{ practice_item : ""
    practice_question ||--o{ practice_item : ""
    vocab_deck ||--o{ vocab_card : ""
    vocab_card ||--o{ vocab_card_review : "SM-2"
    chat_conversation ||--o{ chat_message : ""
```

Một số điểm thiết kế đáng chú ý:

- **Ràng buộc UNIQUE thay cho khoá ứng dụng.** Ví dụ `attempt_answer(attemptId, questionId)`, `daily_lesson(userId, date)`, `vocab_card_review(userId, cardId)`. Hai request song song không thể tạo bản ghi trùng.
- **Cache AI nằm trong DB.** `question_explanation` và `question_hint` có cột `sourceHash`. Khi nội dung câu hỏi thay đổi thì hash đổi theo, và cache tự mất hiệu lực.
- **Snapshot JSONB.** `daily_lesson.words/questions` lưu snapshot, nên bài trong ngày giữ nguyên dù dữ liệu gốc bị sửa.

Chi tiết cột của từng bảng và flow đầy đủ của 9 chức năng nằm trong `docs/architecture.md`.

### 2.4 Kiến trúc lớp AI

Không dùng một định dạng JSON chung. Kiến trúc chia 3 lớp:

1. **Provider** (`OpenAiCompatProvider`): gửi tin nhắn, bật `response_format: json_object`, bỏ code fence, rồi parse.
2. **`LlmService`**: `generateJson({system, user, schema, fixture, temperature})` validate kết quả bằng DTO class-validator. Nếu sai schema thì gửi lại 1 lần kèm lỗi để LLM tự sửa. Timeout 60s. Chế độ `LLM_MOCK=true` đọc fixture và validate với cùng schema đó.
3. **Chức năng**: mỗi chức năng tự định nghĩa prompt và DTO output riêng.

| Chức năng            | Output                                          | Temperature |
| -------------------- | ----------------------------------------------- | ----------- |
| Chấm Writing         | `criteria[4]`, `errors[≤30]`, `improvedVersion` | 0.2         |
| Chấm Speaking        | `criteria[3]`, `feedback`                       | 0.2         |
| Giải thích câu       | `explanation`                                   | 0.2         |
| Gợi ý 2 cấp          | `hint`                                          | 0.4         |
| Sinh quiz            | `questions[1..60]`                              | 0.8         |
| Sinh bộ từ           | `cards[1..60]`                                  | 0.8         |
| Chat followup        | `suggestions[≤5]`, `quiz?`                      | 0.3         |
| Trợ giúp Millionaire | `hint ≤500`                                     | 0.4         |

Temperature thấp cho việc chấm điểm để kết quả ổn định. Temperature cao cho việc sinh nội dung để câu hỏi đa dạng.

---

## 3. Chấm điểm bằng AI và kiểm định

### 3.1 Chấm Writing

**Prompt.**

- System prompt chứa rubric 4 tiêu chí của IELTS: Task Response/Achievement, Coherence & Cohesion, Lexical Resource, Grammatical Range & Accuracy, với mô tả band từ 4 đến 9.
- Kèm 2 bài mẫu có điểm (few-shot) để neo thang điểm.
- Yêu cầu LLM trả JSON gồm:
  - band và nhận xét cho từng tiêu chí;
  - danh sách lỗi `{quote, type, fix, explanation}`;
  - một bản viết lại tốt hơn.

**Quy trình chấm.**

```mermaid
flowchart LR
    A[Bài viết] --> V{50–1000 từ}
    V -->|không| R[Từ chối, band 0 kèm lý do]
    V -->|có| S[3 lần gọi LLM song song]
    S --> MD[Median từng tiêu chí]
    MD --> RB[Làm tròn 0.5]
    RB --> LQ[locateQuote: bỏ lỗi không có trong bài]
    LQ --> O[Kết quả]
```

Ba kỹ thuật giảm sai lệch:

- **Lấy mẫu nhiều lần, chọn median** (`GRADING_SAMPLES=3`). Một lần chấm lệch không kéo điểm theo. Nhận xét lấy từ lần chấm gần median nhất, để lời nhận xét khớp với điểm.
- **Kiểm tra trích dẫn.** LLM đôi khi "bịa" ra câu sai không có trong bài. `locateQuote` tìm từng trích dẫn trong bài gốc và bỏ những lỗi không tìm thấy.
- **Validate và retry.** Output thiếu tiêu chí hoặc band ngoài khoảng 0–9 thì LLM được yêu cầu sửa 1 lần.

**Band của cả bài thi Writing:** `(Task1 + 2 × Task2) / 3`, làm tròn 0.5 theo quy ước IELTS. Bài bỏ trống tính 0.

### 3.2 Chấm Speaking

```mermaid
flowchart LR
    W[WAV ≤130s] --> C[Cắt đoạn ≤55s]
    C --> AZ[Azure: chuyển giọng nói thành text + chấm phát âm]
    AZ --> P[Điểm phát âm sang band P]
    AZ --> T[Transcript]
    T --> L[LLM chấm FC / LR / GRA]
    P --> O[Overall = trung bình 4 tiêu chí]
    L --> O
```

- Azure chỉ nhận đoạn ngắn, nên audio được cắt thành từng đoạn ≤55s, chấm riêng rồi gộp lại.
- Điểm phát âm (0–100) quy đổi sang band qua bảng trong `pronunciation-map.ts`.
- Nếu Azure lỗi phần phát âm, bài vẫn được chấm 3 tiêu chí kèm cảnh báo, không làm hỏng cả bài.
- Câu được chấm ngay khi người học nộp audio, nên lúc nộp cả bài chỉ cần cộng điểm.

### 3.3 Kiểm định độ chính xác (D6)

**Phương pháp.**

- Bộ `seed/calibration/writing.json` gồm 30 bài luận đã có band chuẩn (4.0–8.0).
- Cho AI chấm từng bài, rồi tính MAE (sai số tuyệt đối trung bình) giữa band AI và band chuẩn, cho từng tiêu chí và cho overall.
- Ngưỡng chấp nhận: MAE overall ≤ 0.5 band.

**Trạng thái:** **chưa chạy.** Script `scripts/calibrate.ts` chưa được viết, và nguồn band chuẩn của bộ 30 bài cần được rà lại trước khi dùng. Bảng dưới để trống, chưa có số liệu.

| Tiêu chí | MAE        | Tỉ lệ lệch ≤ 0.5 |
| -------- | ---------- | ---------------- |
| TR       | _chờ chạy_ | _chờ chạy_       |
| CC       | _chờ chạy_ | _chờ chạy_       |
| LR       | _chờ chạy_ | _chờ chạy_       |
| GRA      | _chờ chạy_ | _chờ chạy_       |
| Overall  | _chờ chạy_ | _chờ chạy_       |

### 3.4 Hạn chế

- Band AI là **ước lượng**, không thay thế điểm IELTS chính thức. Ứng dụng ghi rõ điều này trên màn kết quả.
- LLM có xu hướng chấm dồn về giữa thang (5.5–7.0): bài rất yếu bị chấm cao, bài rất tốt bị chấm thấp. Few-shot chỉ giảm được một phần.
- Chấm 3 lần làm tăng chi phí và thời gian lên khoảng 3 lần. Có thể chỉnh qua `GRADING_SAMPLES`.
- Speaking phụ thuộc chất lượng micro. Transcript sai thì điểm LR/GRA cũng sai theo.

---

## 4. Thi thử và luyện tập

### 4.1 Luồng làm bài

```mermaid
stateDiagram-v2
    [*] --> in_progress: POST /attempts (deadline = now + durationMin)
    in_progress --> in_progress: PUT answers / POST audio
    in_progress --> grading: submit (claimForGrading)
    grading --> submitted: chấm xong, lưu band + CEFR
    grading --> in_progress: AI lỗi (releaseClaim), nộp lại được
    submitted --> [*]
```

- **Làm tiếp.** Mỗi người chỉ có 1 bài đang làm cho mỗi đề (index UNIQUE có điều kiện). Mở lại đề thì vào tiếp bài cũ.
- **Hết giờ.** Đề khách quan quá hạn sẽ tự nộp ở lần đọc kế tiếp. Có khoảng ân hạn để bù độ trễ mạng.
- **Chống nộp hai lần.** Bước `in_progress → grading` là một câu UPDATE có điều kiện. Hai request nộp cùng lúc thì chỉ một request gọi AI.
- **Không mất bài.** Nếu AI lỗi khi chấm, bài được trả về `in_progress` thay vì bị khoá ở trạng thái lỗi.

### 4.2 Quy đổi band

Listening và Reading: điểm thô được quy về thang 40 rồi tra bảng (trích):

| Đúng /40 | 39  | 35  | 30  | 26 (L) / 27 (R) | 23  | 18 (L) / 19 (R) | 16 (L) / 15 (R) | 10  |
| -------- | --- | --- | --- | --------------- | --- | --------------- | --------------- | --- |
| Band     | 9.0 | 8.0 | 7.0 | 6.5             | 6.0 | 5.5             | 5.0             | 4.0 |

Band sang CEFR: ≥8.5 C2 · ≥7.0 C1 · ≥5.5 B2 · ≥4.0 B1 · ≥3.0 A2.

### 4.3 Giải thích câu hỏi

- `POST /questions/:id/explain` sinh lời giải thích bằng tiếng Việt hoặc tiếng Anh.
- Kết quả được cache theo `(questionId, lang)` kèm `sourceHash`.
- Nhiều người hỏi cùng một câu cùng lúc thì chỉ gọi LLM 1 lần (gộp request đang chạy).
- Câu không có đáp án chính thức thì AI tự giải, kết quả gắn cờ `aiGenerated` và hiện cảnh báo.

### 4.4 Gợi ý 2 cấp (H5)

| Cấp | Nội dung                                                          | Dữ liệu gửi cho LLM                                                |
| --- | ----------------------------------------------------------------- | ------------------------------------------------------------------ |
| 1   | Chiến lược chung cho dạng câu: cần tìm gì, loại trừ gì            | Câu hỏi, phương án                                                 |
| 2   | Chỉ ra câu/đoạn chứa đáp án và từ khoá hoặc từ đồng nghĩa cần tìm | Thêm đoạn văn và đáp án (để biết chỗ cần chỉ, nhưng bị cấm nói ra) |

- Kết quả cache trong bảng `question_hint` theo `(questionId, level, lang)`.
- `hintLeaksAnswer` kiểm tra gợi ý có chứa đáp án hay tên phương án đúng hay không. Nếu lộ thì sinh lại với yêu cầu gián tiếp hơn. LLM lỗi thì trả một gợi ý mẫu chung.
- Cấp gợi ý đã dùng được lưu vào `hintLevel` để thống kê.

### 4.5 Luyện quiz

**Ba nguồn câu hỏi:**

- `bank`: 200 câu có sẵn, lọc theo chủ đề.
- `ai`: LLM sinh câu mới kèm lời giải. Trùng nội dung thì loại theo `contentHash`.
- `weak`: lấy các tag người học sai nhiều nhất từ thống kê, rồi chọn câu cùng tag.

**Khi trả lời một câu:**

1. Chấm đúng/sai bằng code, không dùng AI.
2. Lấy lời giải thích từ cache. Chưa có thì gọi AI, chờ tối đa 15s. Quá hạn thì AI vẫn chạy nền và lưu cho lần sau.
3. Trả kết quả ngay.

**Sau phiên:** "Luyện lại câu sai" tạo phiên mới chỉ gồm các câu sai (`retryOfId`).

Mobile có hiệu ứng rung khi chọn đúng hoặc sai, đồng hồ đếm ngược cho từng câu, và màn tổng kết có danh sách câu mở rộng được.

---

## 5. Từ vựng, ngữ pháp, chatbot

### 5.1 Thuật toán SM-2

Mỗi cặp (người dùng, thẻ) lưu `repetitions`, `interval` (ngày), `easiness` (EF, khởi đầu 2.5). Người học tự đánh giá mức nhớ `q` từ 0 đến 5:

```
EF' = max(1.3, EF + 0.1 − (5 − q) × (0.08 + (5 − q) × 0.02))
q < 3  : repetitions = 0, interval = 1
q ≥ 3  : interval = 1 (lần 1), 6 (lần 2), round(interval × EF) (từ lần 3)
nextReviewAt = now + interval ngày
```

Ví dụ: một thẻ nhớ tốt liên tục (q=5) sẽ được ôn lại sau 1, 6, 16, 45 ngày. Quên (q<3) thì quay lại ôn sau 1 ngày.

- `GET /vocab/due` trả các thẻ đến hạn cộng thẻ mới.
- Header màn từ vựng hiện tổng số thẻ đến hạn, kèm nút "Ôn ngay".

**AI sinh bộ từ.**

- Người học nhập chủ đề và số thẻ (5–30).
- Chủ đề phải khớp regex `TOPIC_PATTERN` (chữ, số, khoảng trắng, độ dài giới hạn) để giảm rủi ro prompt injection (heuristic, không tuyệt đối).
- Prompt gửi kèm danh sách từ người học đã có, để AI không sinh trùng.

### 5.2 Bài học hằng ngày

- Lần mở đầu tiên trong ngày, hệ thống chọn thẻ mới cùng câu hỏi ngân hàng và lưu snapshot. Các lần mở sau trong ngày trả lại đúng bộ đó.
- Hoàn thành bài: `streak = streak hôm qua + 1`. Gọi lại không tăng thêm (idempotent).
- Hôm qua không học thì streak về 0.

### 5.3 Ngữ pháp

- 40 chủ điểm, chia nhóm.
- Mỗi chủ điểm có công thức, cách dùng, ví dụ, lỗi thường gặp, và các câu hỏi gợi ý.
- Bấm một câu hỏi gợi ý thì chuyển sang tab Chat, gửi kèm `grammarSlug` để gia sư trả lời đúng ngữ cảnh.

### 5.4 Chatbot gia sư

**Prompt gia sư.** Vai trò là gia sư IELTS thân thiện:

- trả lời ngắn, có ví dụ;
- sửa lỗi người học đã mắc;
- trả lời bằng ngôn ngữ người học dùng;
- từ chối các chủ đề ngoài việc học tiếng Anh.

**Kỹ thuật.**

- **Stream qua SSE:** chữ hiện dần khi AI đang viết, không phải chờ cả câu trả lời.
- **Ngữ cảnh:** 20 tin gần nhất, cộng thông tin chủ điểm ngữ pháp hoặc câu hỏi đề thi nếu mở chat từ màn đó.
- **Followup:** sau mỗi câu trả lời, một lần gọi LLM ngắn sinh 3 câu hỏi gợi ý tiếp. Nếu phát hiện người học muốn làm quiz (regex và LLM), app hiện nút mở quiz theo chủ đề.
- **Giới hạn:** 30 tin mỗi giờ cho mỗi người dùng.

### 5.5 Game "Ai là triệu phú"

- 15 câu, độ khó tăng dần từ 1 đến 15. Thưởng từ 200.000đ đến 150.000.000đ. Mốc an toàn ở câu 5 và câu 10.
- Ba quyền trợ giúp, mỗi loại dùng 1 lần:

| Quyền        | Cách hoạt động                                               |
| ------------ | ------------------------------------------------------------ |
| 50:50        | Bỏ 2 phương án sai                                           |
| Hỏi khán giả | Tỉ lệ phần trăm lệch về đáp án đúng, câu càng khó càng nhiễu |
| Hỏi AI       | LLM gợi ý (≤500 ký tự), không nói thẳng đáp án               |

- Dừng cuộc chơi thì giữ tiền thưởng của câu vừa trả lời đúng.

---

## 6. Dữ liệu và kiểm thử

### 6.1 Nguồn dữ liệu

Toàn bộ dữ liệu do nhóm tự biên soạn hoặc tổng hợp từ nguồn mở. Không sao chép đề có bản quyền của Cambridge (chi tiết trong `seed/SOURCES.md`).

| Dữ liệu           | Số lượng (đã nạp vào DB)                                             | Nguồn                                                          |
| ----------------- | -------------------------------------------------------------------- | -------------------------------------------------------------- |
| Đề thi            | 21 đề (3 Reading, 3 Listening, 6 Writing, 6 Speaking, 3 mẫu), 68 câu | Tự biên soạn theo dạng bài IELTS. Audio Listening tạo bằng TTS |
| Ngân hàng quiz    | 200 câu                                                              | Tự biên soạn, gắn tag chủ đề                                   |
| Từ vựng           | 10 bộ × 20 thẻ                                                       | Tham chiếu Oxford 3000, có IPA, nghĩa, ví dụ                   |
| Ngữ pháp          | 40 chủ điểm                                                          | Tham khảo _English Grammar in Use_                             |
| Millionaire       | 60 câu, độ khó 1–15                                                  | Tự biên soạn                                                   |
| Kiểm định Writing | 30 bài, band 4.0–8.0                                                 | Tổng hợp bài mẫu công khai (cần rà lại)                        |

### 6.2 Kiểm thử

| Loại                              | Kết quả                                                                                                                                                                   |
| --------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Unit test backend                 | 37 file `*.spec.ts` (đã đếm, chưa chạy lại để báo kết quả), nhắm vào các phần: tính band, SM-2, chấm AI (dùng mock), attempt (race, hết giờ), daily streak, explain cache |
| Phân tích tĩnh                    | `tsc`, `flutter analyze` sạch lỗi ở lần chạy gần nhất trong đợt ghép nối; chưa chạy lại khi viết báo cáo                                                                  |
| Checklist QA thủ công             | 53 mục trong `docs/qa-checklist.md`, **chưa chạy**                                                                                                                        |
| Kiểm thử trọn luồng trên thiết bị | Chưa thực hiện, do build release lỗi (mục 7.2)                                                                                                                            |

Một số lỗi đã phát hiện và sửa trong quá trình ghép nối:

- Mobile hiện thông báo lỗi chung chung. Đã sửa: `mapDioError` lấy thông báo do backend trả về.
- Nút "Hỏi AI" ở màn ngữ pháp không mở được chat, vì Chat là một tab trong `MainShellRoute`. Đã sửa: điều hướng qua root router.
- Header từ vựng đếm sai số thẻ đến hạn. Đã sửa: dùng `GET /vocab/due` lấy `total`.

---

## 7. Kết luận và hướng phát triển

### 7.1 Đã làm được

- Backend 13 module, khoảng 50 endpoint, 22 bảng, 9 migration.
- Mobile 12 nhóm màn hình: đăng nhập, Home, thi thử 4 kỹ năng, kết quả, luyện quiz, flashcard, bài học hằng ngày, ngữ pháp, chat, Millionaire, lịch sử, cài đặt.
- 8 chức năng dùng AI, dùng chung một gateway có validate, retry và mock.
- Xử lý đồng thời bằng ràng buộc DB (nộp bài, refresh token, streak, cache AI).

### 7.2 Chưa làm được

| Hạng mục                                    | Trạng thái                                           | Việc cần làm                                                          |
| ------------------------------------------- | ---------------------------------------------------- | --------------------------------------------------------------------- |
| D6: kiểm định MAE                           | Chưa chạy                                            | Viết `scripts/calibrate.ts`, rà nguồn band chuẩn, điền bảng ở mục 3.3 |
| D8: build APK release                       | Lỗi do AGP 9 không tương thích Flutter Gradle plugin | Hạ AGP xuống 8.x hoặc tắt `android.newDsl`, rồi build lại             |
| `swagger.json`                              | Chưa sinh lại sau khi thêm endpoint mới              | Chạy server ở chế độ sinh tài liệu                                    |
| Checklist QA, video demo, ảnh chụp màn hình | Chưa làm                                             | Làm sau khi có APK                                                    |
| D7 (STRETCH)                                | Chưa làm                                             | Theo kế hoạch, ưu tiên thấp                                           |

### 7.3 Trạng thái theo phạm vi phân công

| Thành viên | Phạm vi theo kế hoạch                    | Trạng thái kỹ thuật trong code      |
| ---------- | ---------------------------------------- | ----------------------------------- |
| Duy        | Kiến trúc, lớp AI, chấm Writing/Speaking | Có code. Còn D6 (MAE), D8 (APK)     |
| Hiệp       | Gợi ý, daily, ngữ pháp, slide            | Có code                             |
| Thắng      | Dữ liệu, QA, ghép báo cáo                | Đã nạp seed. Checklist QA chưa chạy |
| Đăng       | Thi thử, kết quả, quiz                   | Có code                             |
| Doanh      | Flashcard, ngữ pháp, chat                | Có code                             |

Bảng chỉ phản ánh chức năng đã có trong code, không phải mức đóng góp cá nhân (git author không đủ để quy công). Nhóm tự thống nhất tỉ lệ đóng góp.

### 7.4 Hướng phát triển

- **Đa ngôn ngữ:** giao diện và lời giải thích đã hỗ trợ `vi` và `en`. Có thể mở rộng thêm ngôn ngữ khác.
- **Gợi ý nội dung:** gợi ý video hoặc bài đọc theo tag yếu.
- **Nâng độ chính xác chấm AI:** dùng MAE để điều chỉnh prompt, thêm few-shot cho các band ở hai đầu thang, thử mô hình lớn hơn cho Writing.
- **Học offline:** cache flashcard và ngân hàng quiz trên máy.
- **Trang quản trị:** cho giáo viên thêm đề và duyệt câu hỏi do AI sinh trước khi đưa vào ngân hàng.
