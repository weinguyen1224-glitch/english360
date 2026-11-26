# English360

Ứng dụng luyện 4 kỹ năng tiếng Anh (Reading, Listening, Writing, Speaking). AI chấm điểm theo IELTS band descriptors và quy đổi CEFR.
Đồ án cuối kỳ môn lập trình ứng dụng. Kế hoạch và phân công công việc: [`docs/index.html`](docs/index.html).

- **Writing:** AI chấm 4 tiêu chí TR, CC, LR, GRA, chỉ ra từng lỗi kèm giải thích bằng tiếng Việt hoặc tiếng Anh, và gợi ý bản viết tốt hơn.
- **Speaking:** Azure Speech chuyển giọng nói thành chữ và chấm phát âm từng từ. AI chấm 3 tiêu chí FC, LR, GRA; điểm phát âm P lấy từ Azure.
- **Reading/Listening:** trắc nghiệm có đáp án, giải thích từng câu.
- **Khác:** flashcard, tra ngữ pháp, chatbot gia sư, bài tập mỗi ngày, game "Ai là triệu phú".

## Cấu trúc

```text
apps/backend/   NestJS + TypeORM + PostgreSQL. Module nghiệp vụ trong src/modules/:
                ai (LLM, chấm Writing/Speaking), assessment, practice, stats,
                vocab, grammar, chat, daily, millionaire, auth, user, file
apps/backend/seed/   Dữ liệu seed (đề thi, từ vựng, ngữ pháp, bài kiểm định)
apps/mobile/    Flutter (Android, iOS, Linux, web)
docs/           index.html (phân công), business/ (nghiệp vụ), decisions/ (ADR), plans/
```

## Yêu cầu

Bun ≥ 1.2, Node ≥ 20, PostgreSQL, Flutter (stable). Build Android cần Android SDK và JDK 17. Build iOS cần macOS và Xcode.

## Cài đặt

```sh
bun install
bun run setup:mobile       # flutter pub get
bun run generate:mobile    # sinh route, model, translations (chạy lại khi đổi route/page)
cp apps/backend/.env.example apps/backend/.env
```

### Backend `.env`

| Biến                                       | Ý nghĩa                                                                                                                                         |
| ------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------- |
| `DB_*`                                     | Kết nối PostgreSQL. Khi dev đặt `DB_SYNCHRONIZE=true` để tự tạo bảng                                                                            |
| `JWT_SECRET`, `JWT_REFRESH_SECRET`         | Chuỗi ngẫu nhiên dài                                                                                                                            |
| `LLM_BASE_URL`, `LLM_API_KEY`, `LLM_MODEL` | Dùng được mọi LLM có API kiểu OpenAI: DeepSeek, OpenAI, Groq, Gemini, OpenRouter, Ollama. Giá trị mẫu cho từng provider có trong `.env.example` |
| `LLM_JSON_MODE`                            | Đặt `false` nếu provider báo lỗi `response_format`                                                                                              |
| `LLM_MOCK`                                 | `true`: trả dữ liệu giả từ `src/modules/ai/fixtures/`, không cần key, không tốn tiền                                                            |
| `GRADING_SAMPLES`                          | Số lần chấm Writing song song rồi lấy trung vị (mặc định 3; muốn tiết kiệm đặt 1)                                                               |
| `AZURE_SPEECH_KEY`, `AZURE_SPEECH_REGION`  | Azure Speech (gói free F0). Thiếu key thì chấm Speaking trả 503                                                                                 |
| `REDIS_ENABLED`                            | Đặt `false` để không cần Redis                                                                                                                  |

### Mobile `.env*`

Flavor `dev` đọc `apps/mobile/.env.dev`, `prod` đọc `.env`, test đọc `.env.test`. Các file này **không commit**, mỗi người tự tạo (danh sách file nằm trong `pubspec.yaml` mục assets):

```env
BACKEND_BASE_URL=          # để trống = http://localhost:3000 (Android emulator: 10.0.2.2)
SHOW_LOGS=true
```

Máy thật thì điền `http://<IP-LAN>:3000`. Bản release bắt buộc dùng `https`. Mọi thứ trong các file này bị đóng gói vào app, nên **không đặt secret** ở đây.

## Chạy

```sh
bun run dev:backend                       # http://localhost:3000, Swagger: /api
bun run --filter backend seed             # nạp dữ liệu seed vào DB
cd apps/mobile && flutter run -d linux --flavor dev --dart-define=flavor=dev
```

`bun run dev` chạy backend và mobile cùng lúc, nhưng log của hai bên bị trộn lẫn. Khi làm mobile nên chạy riêng từng bên để dùng được phím `r`/`R` (hot reload/restart).

Test nhanh API chấm bài (tự đăng ký user, chấm Writing; truyền thêm file WAV thì chấm cả Speaking):

```sh
cd apps/backend && sh scripts/smoke-grading.sh [file.wav]
```

File audio phải là WAV PCM 16 kHz mono, dài tối đa 130 giây. Tự thu bằng lệnh: `arecord -f S16_LE -r 16000 -c 1 me.wav`.

## Lệnh

| Lệnh                                     | Tác dụng                                                  |
| ---------------------------------------- | --------------------------------------------------------- |
| `bun run dev:backend` / `dev:mobile`     | Chạy backend ở chế độ watch / chạy app Flutter flavor dev |
| `bun run build:backend` / `build:mobile` | Build NestJS / build APK dev debug                        |
| `bun run lint`                           | ESLint backend + `flutter analyze`                        |
| `bun run test`                           | Jest backend + `flutter test`                             |
| `bun run format`                         | Format code backend + mobile                              |
| `bun run generate:mobile`                | Sinh route, model, translations                           |
| `bun run semgrep`                        | Quét bảo mật backend                                      |

## Quy ước

- Mỗi người làm trong module của mình (phân công tại `docs/index.html`). Không sửa code của người khác mà không báo trước.
- Hợp đồng API lấy từ `apps/backend/swagger.json`. Đổi API thì sinh lại file này: chạy backend, gọi `curl localhost:3000/api/json`, rồi pretty-print trước khi commit.
- Nghiệp vụ chỉ ghi trong `docs/business/`. Lý do chọn kiến trúc và công nghệ ghi trong `docs/decisions/`.
- Commit theo Conventional Commits (husky + commitlint kiểm tra). Lint: `npx eslint --fix <file của mình>`. Đừng chạy `bun run lint` ở gốc repo vì lệnh này `--fix` toàn bộ repo.
- Trong `apps/mobile`, chỉ `dart format` file của mình. Không dùng tham số route kiểu object, vì route sinh qua `auto_route` chỉ nhận kiểu nguyên thủy.

## Deploy

- Backend chạy Docker trên Render. Build context là gốc repo:

  ```sh
  docker build -f apps/backend/Dockerfile .
  ```

- Gói free của Render: web service ngủ sau 15 phút không có request, lần gọi đầu tiên mất khoảng 50 giây. Trước giờ demo nhớ gọi để đánh thức.
- Secret (`LLM_API_KEY`, `AZURE_SPEECH_KEY`, JWT) nhập trên dashboard của Render, không commit.
- CI: GitHub Actions `.github/workflows/backend.yml` và `.gitlab-ci.yml` (chỉ cho backend).

## Lỗi thường gặp

| Lỗi                                             | Cách sửa                                                                                                                              |
| ----------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------- |
| Cửa sổ app không hiện (Linux)                   | `main()` lỗi trước khi vẽ frame đầu. Chạy file trong `build/linux/x64/dev/debug/bundle/` để xem lỗi, thường do `BACKEND_BASE_URL` sai |
| CMake: `CMakeCache.txt ... different directory` | `rm -rf apps/mobile/build/linux`                                                                                                      |
| Build APK lỗi do JDK                            | `flutter config --jdk-dir=/usr/lib/jvm/java-17-openjdk`                                                                               |
| Ghi âm trên Linux không chạy                    | Cần `parecord` (PulseAudio/PipeWire) và `ffmpeg`. Trên Linux không có nút nghe lại                                                    |
| Chấm Speaking trả 503 `speechUnavailable`       | Chưa đặt `AZURE_SPEECH_KEY`                                                                                                           |
