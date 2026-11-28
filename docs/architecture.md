---
status: draft
owner: Duy
last-reviewed: 2026-11-28
---

# English360 Backend: ERD và luồng chức năng

Sinh từ `apps/backend/src/modules/*/entities` và `*/services` (nhánh `feature/full`). 22 bảng. Mọi bảng kế thừa BaseEntity (`id uuid`, `ma` unique, `stt`, `createdAt`, `updatedAt`, `deletedAt` soft delete), không vẽ lại. Đường nét đứt = quan hệ logic, không FK.

## 1. ERD

```mermaid
erDiagram
    user ||--o{ auth : "phiên đăng nhập"
    user ||--o{ oauth : "liên kết"
    user ||--o{ file : "upload"
    user ||--o{ attempt : "làm bài"
    user ||--o{ practice_session : "luyện"
    user ||--o{ practice_question : "AI sinh cho"
    user ||--o{ vocab_deck : "sở hữu (null = bộ hệ thống)"
    user ||--o{ vocab_card_review : "ôn"
    user ||--o{ chat_conversation : "chat"
    user ||--o{ daily_lesson : "mỗi ngày 1"
    user ||--o{ millionaire_game : "chơi"

    test ||--o{ test_section : "gồm"
    test_section ||--o{ test_question : "gồm"
    test ||--o{ attempt : ""
    attempt ||--o{ attempt_answer : "trả lời"
    test_question ||--o{ attempt_answer : ""
    test_question ||--o{ question_explanation : "cache giải thích"
    test_question ||..o{ question_hint : "logic, không FK (cả practice_question)"

    practice_session ||--o{ practice_item : "gồm"
    practice_question ||--o{ practice_item : ""

    vocab_deck ||--o{ vocab_card : "gồm"
    vocab_card ||--o{ vocab_card_review : "SM-2"

    chat_conversation ||--o{ chat_message : "gồm"

    user {
        string username UK
        string email UK
        string password "bcrypt"
        enum vaiTro
        enum tier
        int soNgayLienTuc
        timestamptz ngayHoatDongCuoi
    }
    auth {
        uuid userId FK
        string jti "refresh token id"
        int exp
        string ip
        json userAgent
    }
    oauth {
        uuid userId FK
        enum provider
        string email
        jsonb profileData
    }
    file {
        uuid uploadedById FK
        string filename
        string url
        enum type
        string module
    }
    test {
        string slug UK
        enum skill "listening reading writing speaking"
        enum level "CEFR"
        int durationMin
    }
    test_section {
        uuid testId FK
        int position "UK(testId,position)"
        text passage
        string audioUrl
    }
    test_question {
        uuid sectionId FK
        int position "UK(sectionId,position)"
        enum type "mcq gap essay speaking..."
        text prompt
        jsonb options
        jsonb answer
        string taskType "task1/task2"
        int part
    }
    attempt {
        uuid userId FK
        uuid testId FK
        enum status "in_progress grading submitted"
        timestamptz deadlineAt
        int raw
        int total
        real band
        enum cefr
    }
    attempt_answer {
        uuid attemptId FK
        uuid questionId FK "UK(attemptId,questionId)"
        text value
        bool correct
        jsonb grading "kết quả AI"
        int hintLevel
    }
    question_explanation {
        uuid questionId FK "UK(questionId,lang)"
        string lang
        text explanation
        bool aiGenerated
        string sourceHash
    }
    question_hint {
        uuid questionId FK "UK(questionId,level,lang)"
        int level "1..2"
        text hint
        string sourceHash
    }
    practice_question {
        enum origin "bank ai"
        string type
        text prompt
        jsonb options
        jsonb answer
        jsonb tags
        jsonb explanations "cache theo lang"
        string contentHash
        uuid createdById FK
    }
    practice_session {
        uuid userId FK
        enum source "bank ai weak"
        string topic
        int secondsPerQuestion
        jsonb focusTags
        uuid retryOfId "phiên gốc"
        timestamptz finishedAt
    }
    practice_item {
        uuid sessionId FK
        uuid questionId FK "UK(sessionId,questionId)"
        int position
        text value
        bool correct
        bool timedOut
        int hintLevel
    }
    vocab_deck {
        string slug UK
        string topic
        uuid ownerId FK "nullable"
    }
    vocab_card {
        uuid deckId FK
        string word
        string ipa
        string meaningVi
        string example
        enum cefr
    }
    vocab_card_review {
        uuid userId FK
        uuid cardId FK "UK(userId,cardId)"
        int repetitions
        int interval
        float easiness
        timestamptz nextReviewAt
    }
    grammar {
        string slug UK
        string group
        text formula
        jsonb examples
        jsonb commonMistakes
        jsonb suggestedQuestions
    }
    chat_conversation {
        uuid userId FK
        string title
    }
    chat_message {
        uuid conversationId FK
        enum role "user assistant"
        text content
    }
    daily_lesson {
        uuid userId FK
        string date "UK(userId,date)"
        jsonb words "snapshot thẻ"
        jsonb questions "snapshot câu"
        bool done
        int streak
    }
    millionaire_game {
        uuid userId FK
        jsonb questionIds "id trong file JSON"
        int index
        enum status "playing lost won walked"
        jsonb lifelinesUsed
        jsonb removed
        int prize
    }
```

Ghi chú:
- `grammar` đứng riêng, chat chỉ tham chiếu qua `grammarSlug`, không có FK.
- Câu hỏi Millionaire nằm trong file JSON (`difficulty` 1–15), không có bảng. `questionIds` lưu id dạng `"<difficulty>-<index>"`.
- `daily_lesson` lưu snapshot JSON, nên bài trong ngày không đổi dù thẻ hay câu gốc bị sửa.
- `practice_question.createdById` dùng `SET NULL`. Còn lại đều `CASCADE` khi xoá user.

## 2. Luồng chức năng

### 2.1 Xác thực (`/auth`, `/oauth`, `/user`)

```mermaid
sequenceDiagram
    participant M as Mobile
    participant A as AuthController
    participant DB
    M->>A: POST /auth/register | /auth/login
    A->>DB: tìm user, so bcrypt
    A->>DB: INSERT auth(jti, exp, ip, userAgent)
    A-->>M: accessToken + refreshToken(jti)
    M->>A: POST /auth/refresh (refreshToken)
    A->>DB: kiểm tra jti còn trong auth, xoay jti mới
    A-->>M: cặp token mới
    M->>A: POST /auth/logout
    A->>DB: DELETE auth theo jti
```

### 2.2 Thi thử (`/tests`, `/attempts`)

```mermaid
flowchart TD
    A[POST /attempts testId] --> B{Đã có attempt in_progress?}
    B -- còn hạn --> R[Trả bài cũ để làm tiếp]
    B -- quá hạn --> F0[finalize bài cũ] --> C
    B -- không --> C[Tạo attempt, deadlineAt = now + durationMin]
    C --> D[PUT /attempts/:id/answers: lưu từng câu]
    D --> D2[Speaking: POST .../audio, chấm ngay từng câu bằng Azure + LLM, lưu grading]
    D --> H[POST /questions/:id/hint level 1..2: cache question_hint, chặn lộ đáp án]
    D --> S[POST /attempts/:id/submit]
    S --> CL{claimForGrading: in_progress → grading}
    CL -- đã có request khác giữ --> W[409 đang chấm]
    CL -- ok --> SC[score]
    SC --> O[Câu khách quan: isCorrect, ra raw/total]
    SC --> E[Essay: AiGradingService.gradeWriting song song]
    O --> BAND{skill}
    E --> BAND
    BAND -- listening/reading --> B1[objectiveBand theo bảng raw → band]
    BAND -- writing --> B2[writingResult: Task2 nặng gấp đôi Task1]
    BAND -- speaking --> B3[speakingResult: trung bình overall các câu]
    B1 & B2 & B3 --> FIN[finalize: status submitted, band, cefr]
    SC -- lỗi AI --> REL[releaseClaim: về in_progress để nộp lại]
    FIN --> X[POST /questions/:id/explain: cache question_explanation]
```

Bài khách quan quá hạn sẽ tự nộp khi đọc lại (`autoSubmitIfOverdue`).

### 2.3 Chấm AI Writing / Speaking (`/ai/grade/*`)

```mermaid
flowchart TD
    W[Bài viết] --> V{50–1000 từ?}
    V -- không --> E400[400, band 0 kèm lý do]
    V -- có --> P[Prompt rubric IELTS + few-shot]
    P --> N[Gọi LLM N lần song song, GRADING_SAMPLES=3]
    N --> MED[Median từng tiêu chí TR/CC/LR/GRA, làm tròn 0.5]
    MED --> Q[locateQuote: bỏ lỗi trích dẫn không có trong bài]
    Q --> OUT[criteria, errors, improvedVersion, overall]

    S[WAV ≤130s] --> CH[Cắt đoạn ≤55s]
    CH --> AZ[Azure: transcribe + pronunciation]
    AZ --> PB[Map điểm phát âm sang band P]
    AZ --> LT[LLM chấm transcript FC/LR/GRA]
    PB & LT --> OUT2[overall + feedback; Azure lỗi phát âm thì chỉ cảnh báo]
```

### 2.4 Luyện quiz (`/practice`)

```mermaid
sequenceDiagram
    participant M as Mobile
    participant P as PracticeService
    participant L as LLM
    participant DB
    M->>P: POST /practice/sessions {source, topic, count}
    alt source = bank
        P->>DB: pickBankIds ngẫu nhiên theo tag
    else source = weak
        P->>DB: tag sai nhiều nhất (stats) → câu cùng tag
    else source = ai
        P->>L: QuizGenerator sinh câu + lời giải
        P->>DB: INSERT practice_question origin=ai (dedupe contentHash)
    end
    P->>DB: INSERT session + items (không kèm đáp án)
    loop từng câu
        M->>P: POST .../answer {questionId, value}
        P->>P: quá secondsPerQuestion? timedOut. isCorrect()
        P->>DB: explanations[lang] có sẵn?
        opt chưa có
            P->>L: explain (chờ tối đa 15s, quá hạn chạy nền rồi lưu cache)
        end
        P-->>M: correct, answer, explanation
        opt cần gợi ý
            M->>P: POST .../hint level 1..2
        end
    end
    M->>P: POST .../retry: phiên mới chỉ gồm câu sai, retryOfId
```

### 2.5 Từ vựng SM-2 (`/vocab`)

```mermaid
flowchart TD
    D[GET /vocab/decks] --> DK[Bộ hệ thống + bộ của user, kèm newCount/dueCount]
    G[POST /vocab/decks/generate topic,count] --> T{TOPIC_PATTERN hợp lệ, 5–30 thẻ?}
    T -- không --> E[400]
    T -- có --> AI[LLM sinh thẻ, loại từ user đã có] --> SAVE[INSERT vocab_deck ownerId=user + cards]
    DU[GET /vocab/due?deckId] --> Q[review.nextReviewAt ≤ now + thẻ mới]
    Q --> RV[POST /vocab/cards/:id/review quality 0..5]
    RV --> SM{quality ≥ 3?}
    SM -- không --> R0[repetitions=0, interval=1]
    SM -- có --> R1[interval: 1 → 6 → interval × EF]
    R0 & R1 --> EF[EF += 0.1 − (5−q)(0.08 + (5−q)·0.02), tối thiểu 1.3]
    EF --> UP[UPSERT vocab_card_review, nextReviewAt = now + interval ngày]
```

### 2.6 Bài học hằng ngày (`/daily`)

```mermaid
flowchart TD
    A[GET /daily/today] --> B{Có daily_lesson userId+date?}
    B -- có --> R[Trả snapshot]
    B -- không --> C[vocab.pickNew + pickBankQuestions, thiếu thẻ thì bù pickAny]
    C --> I[INSERT snapshot, UK chống trùng khi gọi song song]
    I --> R
    R --> S[streak hiển thị = done ? streak : streak hôm qua nếu hôm qua done, không thì 0]
    D[POST /daily/today/complete] --> E{done?}
    E -- rồi --> K[trả streak cũ, idempotent]
    E -- chưa --> F[streak = streak hôm qua + 1, markDone có điều kiện]
```

### 2.7 Ngữ pháp + Chat tutor (`/grammar`, `/chat`)

```mermaid
sequenceDiagram
    participant M as Mobile
    participant C as ChatService
    participant L as LLM
    participant DB
    M->>DB: GET /grammar, /grammar/:slug (formula, examples, suggestedQuestions)
    M->>C: Bấm "Hỏi AI": chuyển sang tab Chat với grammarSlug + q
    M->>C: POST /chat/conversations/:id/messages {content, context}
    C->>C: rate limit 30 tin/giờ
    C->>DB: lưu tin user, đặt title nếu là tin đầu
    C->>DB: 20 tin gần nhất + ngữ cảnh grammar/question
    C->>L: streamChat (temp 0.5)
    L-->>M: SSE từng đoạn text
    C->>DB: lưu tin assistant
    C->>L: followup: suggestions ≤3, quiz nếu phát hiện ý định "cho tôi quiz"
    C-->>M: SSE event done {messageId, suggestions, quiz}
```

### 2.8 Ai là triệu phú (`/millionaire/games`)

```mermaid
stateDiagram-v2
    [*] --> playing: POST / chọn 15 câu, mỗi độ khó 1 câu
    playing --> playing: answer đúng, index++
    playing --> won: đúng câu 15, prize 150tr
    playing --> lost: answer sai, prize = mốc an toàn đã qua (câu 5 / câu 10)
    playing --> walked: walk-away, prize = câu vừa qua
    playing --> playing: lifeline (mỗi loại 1 lần)
    note right of playing
        fifty: bỏ 2 phương án sai
        audience: % lệch về đáp án, độ khó càng cao càng nhiễu
        ai: LLM gợi ý ≤500 ký tự, không nói thẳng đáp án
    end note
```

### 2.9 Thống kê (`/stats/me`)

```mermaid
flowchart LR
    A[attempt submitted] --> S[StatsRepository]
    P[practice_item] --> S
    S --> O[band theo kỹ năng, lịch sử, tag yếu dùng cho source=weak]
```
