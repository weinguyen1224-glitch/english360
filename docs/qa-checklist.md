---
status: active
owner: Nguyễn Quang Thắng
last-reviewed: 2026-11-26
---

# English360 — Checklist Kiểm Thử Thủ Công (QA)

Tài liệu kiểm thử thủ công toàn bộ chức năng trước khi đóng gói release (Task **T7**).
Khi phát hiện lỗi, tạo **GitHub Issue** kèm:
1. Ảnh chụp màn hình / video ngắn
2. Các bước tái hiện (Steps to reproduce)
3. Thiết bị & phiên bản Android
4. Gán (Assign) cho **người sở hữu chức năng** tương ứng bên dưới.

## Bảng thiết bị kiểm thử

| Thiết bị | Model / Emulator | Android Version | Trạng thái |
|---|---|---|---|
| Thiết bị 1 | _(Điền tên máy thật / emulator 1)_ | _(VD: Android 13)_ | [ ] Chưa test |
| Thiết bị 2 | _(Điền tên máy thật / emulator 2)_ | _(VD: Android 14)_ | [ ] Chưa test |

---

## 1. Khung hệ thống, Auth & AI Core (Nguyễn Tiến Duy)

- [ ] **D1. Khung & Auth**: Đăng nhập thành công vào `MainShellPage`, token hết hạn tự refresh; refresh thất bại tự quay về màn Login.
- [ ] **D2. AI Core (`LLM_MOCK=false`)**: Gọi LLM trả về JSON hợp lệ theo schema, không crash khi mạng chậm.
- [ ] **D3. Chấm Writing (`POST /ai/grade/writing`)**:
  - [ ] Bài < 50 từ bị chặn (400), nút nộp bị khóa trên mobile.
  - [ ] Trả về đủ 4 tiêu chí `TR, CC, LR, GRA`, band làm tròn 0.5, lỗi trích đúng vị trí trong bài, có bản viết cải thiện.
  - [ ] Không sửa/làm mất bài nháp đang gõ khi quay lại.
- [ ] **D4. Chấm Speaking (`POST /ai/grade/speaking`)**:
  - [ ] Thu âm tối đa 130s, phát lại được trên Android.
  - [ ] Trả về `FC, LR, GRA, P`, transcript tô màu theo điểm phát âm từng từ; nếu Azure lỗi vẫn trả 3 tiêu chí AI kèm cảnh báo vàng.
- [ ] **D5. Mobile Writing/Speaking**: Đếm từ realtime, tự lưu nháp sau 1s, cảnh báo khi bấm Back lúc đang làm bài.
- [ ] **D6. Kiểm định MAE**: Kết quả chạy trên `seed/calibration/writing.json` đạt `MAE <= 1.0` và có log lưu kết quả.
- [ ] **D7. Game Ai là triệu phú** *(Stretch)*: Trả lời 15 câu, 3 quyền trợ giúp hoạt động đúng.

## 2. Ngân hàng đề, Làm bài & Thống kê (Vương Ngọc Hiệp & Phạm Hải Đăng)

- [ ] **H1 + A1. Danh sách đề**: Lọc theo kỹ năng (`reading`, `listening`, `writing`, `speaking`), tìm kiếm đúng đề seed.
- [ ] **H2 + A2. Làm bài Reading**: Có bộ đếm giờ, tô sáng đoạn văn, chuyển câu mượt; nộp bài tính đúng số câu, quy đổi band & CEFR chính xác.
- [ ] **H2 + A3. Làm bài Listening**: Phát audio không giật, tua/tạm dừng được, khóa/ẩn transcript khi đang làm bài thi thật.
- [ ] **H3 + A4. Màn kết quả & Giải thích**:
  - [ ] Câu đúng/sai tô xanh/đỏ rõ ràng.
  - [ ] Bấm "Giải thích" gọi AI, câu tự giải (`aiGenerated`) hiện cảnh báo vàng; đã tải rồi không gọi lại API.
  - [ ] Nút chuyển ngôn ngữ giải thích Việt/Anh hoạt động đúng.
- [ ] **H4 + A5. Luyện Quiz**:
  - [ ] Cấu hình nguồn câu, chủ đề, số câu, thời gian/câu.
  - [ ] Hết giờ tự chuyển câu và tính sai; chọn đáp án hiện đúng/sai + giải thích ngay; có nút "Luyện lại câu sai".
- [ ] **H5 + A6. Nút gợi ý** *(Should)*: Ẩn ở chế độ thi; ở chế độ luyện bấm lần 1/lần 2 hiện gợi ý mức 1/2.
- [ ] **H6. Thống kê (`GET /stats/me`, `GET /attempts?mine=true`)**: Cập nhật ngay sau khi nộp bài.

## 3. Từ vựng, Ngữ pháp, Daily & Chatbot (Vũ Đức Doanh)

- [ ] **O1 + O2. Flashcard (SRS)**:
  - [ ] Nạp đủ 10 bộ từ seed (200 từ).
  - [ ] Lật thẻ có animation, nút phát âm (`flutter_tts`) đọc rõ, đánh giá `Again/Hard/Good/Easy` cập nhật `nextReviewAt` theo SM-2.
  - [ ] Hiển thị số thẻ cần ôn hôm nay; ôn hết hiện màn chúc mừng.
- [ ] **O3. Bài học hằng ngày (`GET /daily/today`)**:
  - [ ] Trong cùng ngày (múi giờ `Asia/Ho_Chi_Minh`) trả đúng bộ cũ; ưu tiên câu thuộc `weakTags`.
  - [ ] Hoàn thành tăng `streak`; bỏ 1 ngày reset về 0; có nhắc học lúc 20:00.
- [ ] **O4. Tra cứu ngữ pháp (`GET /grammar`)**:
  - [ ] Đủ >= 40 cấu trúc; tìm không dấu, không phân biệt hoa thường, tìm cả tiếng Việt và tiếng Anh.
  - [ ] Nút "Hỏi AI về cấu trúc này" mở Chat kèm ngữ cảnh & 3 câu gợi ý.
- [ ] **O5. Chatbot gia sư**:
  - [ ] Stream SSE từng đoạn, render Markdown đẹp, hiện 3 chip gợi ý tiếp theo.
  - [ ] Từ chối lịch sự câu hỏi ngoài việc học tiếng Anh; giới hạn 30 tin/giờ.

## 4. Dữ liệu, Home, Lịch sử & Cài đặt (Nguyễn Quang Thắng)

- [ ] **T1–T3. Dữ liệu Seed**: `bun run seed` chạy không lỗi; đủ 3 Reading, 3 Listening (+ MP3), 6 Writing, 6 Speaking, >= 200 câu Quiz, >= 40 cấu trúc ngữ pháp, 10 bộ × 20 từ vựng, 30 bài kiểm định Writing.
- [ ] **T4. Mobile Home**:
  - [ ] Thẻ "Hôm nay" hiện đúng số từ, số câu, chuỗi ngày học.
  - [ ] Hiện band 4 kỹ năng; 4 lối tắt (Thi thử, Quiz, Flashcard, Chat AI) điều hướng đúng màn.
  - [ ] Có trạng thái loading, lỗi (+ Thử lại), kéo để làm mới (`RefreshIndicator`).
- [ ] **T5. Mobile Lịch sử + Tiến độ**:
  - [ ] Biểu đồ band theo thời gian & radar 4 kỹ năng (`fl_chart`) hiển thị đúng số liệu API.
  - [ ] Bấm bài đã làm mở lại đúng màn kết quả (`ExamResult` / `WritingResult` / `SpeakingResult`).
  - [ ] Mục "Điểm yếu" có nút "Luyện ngay" mở Quiz với `source=weak`.
  - [ ] Khi chưa có dữ liệu hiện trạng thái trống có hướng dẫn.
- [ ] **T6. Mobile Cài đặt**:
  - [ ] Đổi ngôn ngữ giải thích (Việt/Anh), mục tiêu band, `x` từ / `y` câu mỗi ngày, giờ nhắc học, Sáng/Tối.
  - [ ] Tắt app mở lại vẫn giữ nguyên mọi cài đặt; đồng bộ `PATCH /users/me`.
  - [ ] Đăng xuất quay về màn Login và xóa session.

---

## Tiêu chí nghiệm thu QA (T7)

- [ ] Test xong **100%** các mục CORE trên **2 thiết bị Android** khác nhau.
- [ ] **0 bug mức độ Nặng (Critical/Blocker)**: không crash app, không mất bài đang làm, không chấm sai logic khách quan.
