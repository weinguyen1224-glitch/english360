# Nguồn dữ liệu và Giấy phép (Seed Sources & Licenses)

Tất cả dữ liệu seed trong `apps/backend/seed/` được biên soạn mới hoặc tổng hợp từ nguồn mở có giấy phép cho phép sử dụng học thuật / phi thương mại, **không sao chép đề thi bản quyền của Cambridge Assessment English hoặc ETS**.

## 1. Đề thi (`seed/tests/`)

| Loại dữ liệu                   | Tệp                                                              | Nguồn & Phương pháp tạo                                                                                                                                 | Giấy phép                     |
| ------------------------------ | ---------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------- |
| Reading (3 đề)                 | `reading-01.json` .. `reading-03.json`                           | Nội dung bài đọc & câu hỏi do nhóm biên soạn gốc theo chuẩn dạng bài IELTS Academic Reading (MCQ, True/False/Not Given, Fill-in-the-blank).             | CC BY 4.0 (Nội bộ English360) |
| Listening (3 đề)               | `listening-01.json` .. `listening-03.json`, `audio/*.mp3`        | Kịch bản hội thoại và bài giảng do nhóm biên soạn gốc; file audio tổng hợp bằng Text-to-Speech (TTS) phục vụ kiểm thử và học tập.                       | CC BY 4.0 (Nội bộ English360) |
| Writing (6 đề)                 | `writing-01.json` .. `writing-06.json`                           | Đề bài Task 1 (Academic charts/processes) & Task 2 (Opinion, Discussion, Problem-Solution, Advantages-Disadvantages) tự biên soạn theo chủ đề phổ biến. | CC BY 4.0 (Nội bộ English360) |
| Speaking (23 đề, mỗi đề 1 câu) | `speaking-p1-*.json`, `speaking-p2-*.json`, `speaking-p3-*.json` | Bộ câu hỏi Part 1, Part 2 (Cue card), Part 3 tự biên soạn theo chủ đề giao tiếp học thuật và đời sống.                                                  | CC BY 4.0 (Nội bộ English360) |
| Quiz Bank (200+ câu)           | `quiz-bank.json`                                                 | Ngân hàng câu hỏi trắc nghiệm ngữ pháp, từ vựng, đọc hiểu ngắn tự biên soạn, có gắn `answer` và `tags` để luyện tập theo chủ đề / điểm yếu.             | CC BY 4.0 (Nội bộ English360) |

## 2. Ngữ pháp & Từ vựng (`seed/grammar/`, `seed/vocab/`)

| Loại dữ liệu            | Tệp                               | Nguồn tham khảo                                                                                                                                                                 | Giấy phép                     |
| ----------------------- | --------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------- |
| Ngữ pháp (40 cấu trúc)  | `grammar/grammar-structures.json` | Hệ thống chủ điểm ngữ pháp tiếng Anh phổ thông & IELTS tham khảo cấu trúc từ _English Grammar in Use_ (Raymond Murphy) — ví dụ và giải thích được viết mới hoàn toàn.           | CC BY 4.0 (Nội bộ English360) |
| Từ vựng (10 bộ × 20 từ) | `vocab/vocab-decks.json`          | Danh sách từ vựng cốt lõi tham chiếu từ danh sách từ phổ thông _Oxford 3000_ (CEFR A1–C1), chia theo 10 chủ đề IELTS; phiên âm IPA, nghĩa tiếng Việt và câu ví dụ tự biên soạn. | CC BY 4.0 (Nội bộ English360) |

## 3. Bộ kiểm định Writing (`seed/calibration/writing.json`)

| Loại dữ liệu                   | Tệp                        | Nguồn tham khảo                                                                                                                                                                                                                                                     | Giấy phép                                                     |
| ------------------------------ | -------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------- |
| 30 bài luận mẫu (Band 4.0–8.0) | `calibration/writing.json` | Tổng hợp và chuẩn hóa từ các bài luận mẫu công khai kèm nhận xét tiêu chí IELTS (TR, CC, LR, GRA) từ nguồn tài liệu luyện thi mở (British Council TakeIELTS sample materials & IELTS Liz / IELTS Buddy public samples, được ghi rõ từng mục trong trường `source`). | Mục đích nghiên cứu & kiểm định nội bộ (Educational Fair Use) |
