# GitNexus Engineering Plan

> Task: Triển khai toàn bộ phần việc của Nguyễn Tiến Duy (D1–D8 trong `docs/index.html`): khung dự án, LlmService, chấm Writing, chấm Speaking, mobile Writing/Speaking, kiểm định MAE, game "Ai là triệu phú", ghép nối + release.
> Evidence verified at commit 16018babb4e4bc27140402ad43df1c5df786348c; GitNexus index not used (GitNexus MCP không có trong phiên — **fallback mode, mọi finding là source-derived**).
> Evidence provenance schema 2; global dirty digest 0a9c85780067d9afcd0764f307b60891e3cee927ee11eaeb5ec7826d10fd82cd; cited-path manifest 13 sorted entries; exact generated plan path excluded.
> Quyết định đã chốt (2026-11-26): LLM = **provider bất kỳ có API kiểu OpenAI** (`OpenAiCompatProvider`, env `LLM_BASE_URL`/`LLM_API_KEY`/`LLM_MODEL`/`LLM_JSON_MODE`; mặc định DeepSeek). Ban đầu chốt DeepSeek, sau đó đổi sang provider chung; **xóa** text-to-SQL `GET /ai/question`; deploy lên **Render**.

## 1. Objective

Giao các task D1–D8 trong `docs/index.html` mục 3 đến mức đạt hết cột "Hoàn thành khi". Ưu tiên tuyệt đối: **D1 + D2 xong sớm nhất** vì 4 người còn lại dựa vào khung module và `LlmService` (bản mock) để code song song.

Thứ tự giao: D1 (gồm D0 dọn text-to-SQL) → D2 → D3 → D4 → D5 → D6 → D8 → D7 (STRETCH, làm sau cùng).

## 2. Current Behaviour

- Backend đã có module `ai` nhưng chỉ làm text-to-SQL cho ADMIN: `AiController` `GET /ai/question` gắn `@Roles(VaiTro.ADMIN)`, `AiService.query()` gọi `DeepSeekProvider.generateSqlFromText()` [verified `apps/backend/src/modules/ai/services/ai.service.ts:26-58`].
- `ai-grading.service.ts` và `ai-exercise.service.ts` là file 1 dòng, trống [verified bằng `wc -l`].
- `DeepSeekProvider.generateJson<T>(system, user, temperature=0.7)` đã có sẵn: client OpenAI SDK, `baseURL https://api.deepseek.com`, `response_format: json_object`, có parse JSON và ném `InternalServerErrorException` khi lỗi. **Không** validate schema, **không** retry, **không** set timeout [verified `apps/backend/src/common/infrastructure/ai/deepseek.provider.ts:50-85`].
- Có thêm provider `openai`, `gemini`, `grok` trong `src/common/infrastructure/ai/`. Config có `apiKeys.openAiKey|deepSeekAiKey|geminiKey|xAiKey` và các model (`OPENAI_MODEL` mặc định `gpt-4o-mini`, `DEEPSEEK_MODEL` mặc định `deepseek-chat`) [verified `apps/backend/src/config/configuration.ts:87-97,147-156`].
- Guard toàn cục: `ThrottlerGuard`, `AuthGuard`, `RolesGuard` qua `APP_GUARD`. Endpoint mặc định cần JWT, có decorator `@Public()` để bỏ qua [verified `apps/backend/src/config/module/config.ts:39-53`, `src/common/decorators/public.decorator.ts`].
- `bun run gen:module:backend <name>` tự sinh module và **tự đăng ký vào `app.module.ts`** [verified `apps/backend/scripts/generate-module.ts:166-200`].
- `apps/backend/package.json` **chưa có** script `seed` hay `calibrate` [verified bằng grep].
- Dependencies đã cài: `openai ^6.9.1`, `@google/generative-ai`, `class-validator`, `class-transformer`, `multer`, `@nestjs/platform-express`, `jest`/`ts-jest` [verified `apps/backend/package.json`].
- Mobile vẫn là template weather. `FlavorValues.apiBaseUrl` đọc từ `OPEN_WEATHER_BASE_URL` [verified `apps/mobile/lib/flavors/flavor_values.dart:28`]. `provideDio()` chưa có interceptor JWT [verified `apps/mobile/lib/services/base/di/dio_provider.dart`]. Riêng `AuthRemoteService` tự đọc `BACKEND_BASE_URL` [verified `apps/mobile/lib/services/auth/auth_remote_service.dart:11-30`].
- Mobile đã có `auto_route`, `dio`, `flutter_riverpod`, `get_it`, `freezed`, `shared_preferences`, `path_provider`, `flutter_dotenv`. **Chưa có** `record`, `just_audio`, `fl_chart` [verified `apps/mobile/pubspec.yaml`]. `routes.dart` đang là `final autoRoutes = [];` [verified].

## 3. Relevant Architecture

- Backend: NestJS module-based, các base class CRUD, cấu hình đọc qua `ConfigService<Configuration>` (không dùng `process.env` trực tiếp, theo `apps/backend/AGENTS.md`). Lỗi trả qua `t("errors....")` (nestjs-i18n, `src/i18n/{vi,en}/errors.json`).
- Mobile: kiến trúc phân lớp `services → repository → domain/interactor → presentation`, DI bằng `get_it`, state bằng Riverpod, điều hướng bằng `auto_route` (sinh code qua `bun run generate:mobile`).
- Các module mới dùng AI chỉ cần `imports: [AiModule]` và inject `LlmService`. Đây là điểm nối duy nhất giữa phần của Duy và phần của Hiệp/Doanh.

## 4. GitNexus Findings

Không chạy được (MCP không có). Thay bằng grep/đọc file có mục tiêu. Các finding đã ghi ở §2 kèm `path:line`. Khuyến nghị chạy `npx gitnexus analyze --index-only` trước khi động vào code dùng chung, nếu muốn có phân tích blast radius.

## 5. Statement-Level PDG Findings

Không có PDG layer, cũng không cần: toàn bộ thay đổi là thêm mới. Phụ thuộc vào code cũ chỉ là gọi `DeepSeekProvider.generateJson()` (§2).

## 6. Proposed Changes

### D0. Xóa text-to-SQL (làm chung PR với D1a)

- Xóa `AiController` (`GET /ai/question`), `AiService`, `AiRepository`, `SchemaService`, `util/sql-guard.util.ts`, `common/prompt.ts` (prompt SQL), `ai-exercise.service.ts` (đang trống). Trong `common/constant.ts` xóa các interface `Database*Meta`, `CompactDatabaseSchemaMeta`, `GeneratedPreviewResult`, `GeneratedExerciseResult`, `AiQuery*` [verified: chỉ các file trong `modules/ai` và các provider tham chiếu tới chúng].
- Xóa `openai.provider.ts`, `gemini.provider.ts`, `grok.provider.ts`, `common/infrastructure/ai/constant.ts` [verified: không module nào inject 3 provider này, chỉ `AiModule` dùng `DeepSeekProvider`]. Gỡ package `@google/generative-ai`. **Giữ package `openai`** vì DeepSeek dùng OpenAI SDK.
- `DeepSeekProvider`: xóa `generateSqlFromText` (sau khi xóa `AiService` thì không còn ai gọi), giữ `generateJson`.
- `configuration.ts`: xóa `openAiKey`, `xAiKey`, `geminiKey`, `openAiModel`, `grokModel`, `geminiModel` [verified dòng 87-97, 147-156].
- `i18n/{vi,en}/errors.json`: xóa `ai.questionRequired`, `ai.unsafeSql`, `ai.sqlFailed`, giữ `keyMissing`, `invalidJson`, `providerFailed`.
- Sinh lại `apps/backend/swagger.json` (hiện có 1 chỗ `ai/question`).
- Kiểm tra: `grep -rn "generateSqlFromText\|AiService\|SchemaService\|sql-guard" apps/backend/src` không còn kết quả, `bun run build:backend` pass.

### D1. Khung dự án (làm trước, chặn cả nhóm)

- Backend: chạy `bun run gen:module:backend <name>` cho `assessment practice stats vocab grammar chat daily millionaire` [inferred: script tự đăng ký module vào `app.module.ts`, xem §2]. Mỗi module để nguyên controller rỗng, chủ module sẽ làm tiếp.
- Backend: thêm script `"seed": "bun run scripts/seed.ts"` vào `apps/backend/package.json`, file `scripts/seed.ts` chỉ là vòng lặp gọi các hàm seed mà các module đăng ký (Hiệp/Doanh viết phần thân). Tạo thư mục `apps/backend/seed/{tests,grammar,vocab,calibration}/` kèm `.gitkeep` cho Thắng.
- Backend `.env.example`: thêm `LLM_MOCK=false`, `GRADING_SAMPLES=3`, `AZURE_SPEECH_KEY=`, `AZURE_SPEECH_REGION=southeastasia`. Giữ `DEEPSEEK_API_KEY`. Không cần `LLM_PROVIDER` vì chỉ dùng DeepSeek (YAGNI).
- Mobile: chạy `bun run setup:mobile` theo README. Thêm `BACKEND_BASE_URL` vào `FlavorValues` (thay `OPEN_WEATHER_BASE_URL`), để `provideDio()` dùng chung base URL với `AuthRemoteService`.
- Mobile: `AuthInterceptor` (Dio) gắn `Authorization: Bearer`. Gặp 401 thì gọi `POST /auth/refresh` [verified route có tại `AuthController.ts:30`], refresh hỏng thì đưa về màn login.
- Mobile: `MainShellPage` dùng `AutoTabsScaffold` 5 tab (Home, Luyện thi, Từ vựng, Chat, Hồ sơ), mỗi tab là một page trống đặt đúng thư mục của người sở hữu (bảng "Thư mục" trong `docs/index.html`). Khai báo trước route cho mọi màn đã biết tên (A1–A5, O2/O4/O5, T4–T6, D5, D7) để sau này không ai phải sửa `app_router.dart`.
- Mobile: thêm sẵn vào `pubspec.yaml` các package cả nhóm sẽ dùng: `record`, `just_audio`, `permission_handler`, `fl_chart`, `flutter_tts`, `flutter_local_notifications`, `flutter_markdown`. Duy giữ file này nên thêm một lần cho xong.
- Xóa feature weather của template (domain, interactor, navigation, repository, services, presentation) **sau khi** các tab đã lên, để luôn build được.

### D2. `LlmService` + `MockLlmService`

- File mới `apps/backend/src/modules/ai/services/llm.service.ts`:
  ```ts
  generateJson<T>(opts: { system: string; user: string; schema?: ZodType<T>|((x:unknown)=>T); temperature?: number }): Promise<T>
  chat(messages, opts): AsyncIterable<string> // cho chat stream của Doanh (O5)
  ```
  Bên trong bọc `DeepSeekProvider.generateJson()` có sẵn [verified]. Validate output bằng hàm guard thuần TS (`(x: unknown) => T`, ném lỗi nếu sai). **Không thêm zod** vì project đã có `class-validator`, dùng `plainToInstance` + `validateOrReject` cho DTO. Sai schema thì retry 1 lần (nối thêm message lỗi vào prompt). Timeout 60 giây bằng `AbortSignal.timeout(60_000)`, truyền qua option của OpenAI SDK.
- `DeepSeekProvider` hiện không nhận `signal` hoặc `messages[]`. Cách ít xâm lấn nhất: thêm tham số tuỳ chọn cuối `opts?: { signal?: AbortSignal }` vào `generateJson`, và thêm method mới `streamChat(messages, opts)`. `generateSqlFromText` bị xóa ở D0 nên không còn ràng buộc tương thích. `generateJson` hiện không có caller nào [verified bằng grep].
- `MockLlmService` (cùng file hoặc `llm.mock.ts`): trả fixture JSON theo `schemaName` trong `apps/backend/src/modules/ai/fixtures/*.json`. Bật bằng `LLM_MOCK=true` qua `useFactory` trong `AiModule`.
- `AiModule.exports` thêm `LlmService` [verified hiện chỉ export `AiService`, `ai.module.ts:11`].
- Fixture tối thiểu: `writing-grade.json`, `speaking-grade.json`, `explain.json`, `quiz.json`, `flashcards.json`, `chat.txt`. Hiệp/Doanh được thêm fixture của họ vào đây.

### D3. Chấm Writing — `POST /ai/grade/writing`

- `controllers/grading.controller.ts` (controller mới, **không** gắn `@Roles(ADMIN)` như `AiController`), quyền USER.
- `dto/grade-writing.dto.ts`: `taskType: 'task1'|'task2'`, `prompt: string` (≤ 2000 ký tự), `essay: string` (50–1000 từ, kiểm tra trong service để trả lỗi i18n), `explainLang: 'vi'|'en'`.
- `common/rubric/ielts-writing.ts`: hằng số chứa nguyên văn IELTS Writing Band Descriptors (public version) cho task 1/2, 4 tiêu chí, band 4–9.
- `common/prompt.ts` thêm `writingGradePrompt(taskType, lang)`: rubric + 2 bài mẫu few-shot (band 5.5 và 7.0, lấy từ bộ T3 của Thắng, **loại 2 bài này khỏi bộ đo MAE**) + yêu cầu trả JSON.
- `ai-grading.service.ts` (đang trống) `gradeWriting(dto)`:
  1. Đếm từ, dưới 50 thì `BadRequestException(t("errors.ai.essayTooShort"))`.
  2. Gọi `llm.generateJson` với temperature 0.2, chạy **3 lần song song**, lấy trung vị từng tiêu chí (ổn định điểm hơn). Có config `GRADING_SAMPLES` mặc định 3, demo rẻ thì đặt 1.
  3. Làm tròn band về 0.5. `overall` = trung bình 4 tiêu chí, làm tròn theo quy tắc IELTS (.25 lên .5, .75 lên số nguyên).
  4. Lọc `errors[]`: giữ lỗi nào có `quote` thật sự nằm trong `essay` (so sau khi chuẩn hoá khoảng trắng), thêm `start`/`end` offset để mobile tô màu.
- Response: `{ overall, criteria:[{name,band,comment}], errors:[{quote,start,end,type,fix,explanation}], improvedVersion }` đúng `docs/index.html` D3.
- Hiệp (H2) gọi trực tiếp `AiGradingService.gradeWriting()` qua DI. Vì vậy `AiModule` export thêm `AiGradingService`.

### D4. Chấm Speaking — `POST /ai/grade/speaking`

- Multipart qua `FileInterceptor("file")` [verified có sẵn trong `src/common/decorators/file.decorator.ts`, nhưng decorator `UploadFile()` còn gắn `FileCustomInterceptor` upload lên R2. **Dùng thẳng `FileInterceptor` với `memoryStorage`, giới hạn 10 MB**, không dùng `UploadFile()`].
- Kiểm tra MIME `audio/mp4|m4a|wav|webm|mpeg`. File > 10 MB hoặc dài > 130 giây thì trả 400.
- `common/infrastructure/ai/speech.provider.ts` (mới):
  - `transcribe(buf)`: **DeepSeek không có STT**, nên dùng **Azure Speech-to-Text REST** (cùng key/region với chấm phát âm, 1 nhà cung cấp duy nhất, free tier F0). Endpoint short-audio `.../speech/recognition/conversation/cognitiveservices/v1?language=en-US&format=detailed`. Phương án dự phòng khi cần độ chính xác cao hơn: OpenAI Whisper qua package `openai` có sẵn, cần thêm `OPENAI_API_KEY`.
  - `assessPronunciation(buf, referenceText)`: gọi Azure Speech REST short-audio endpoint với header `Pronunciation-Assessment` (base64 JSON, `GradingSystem: HundredMark`, `Granularity: Word`, `EnableProsodyAssessment`). Dùng `fetch` thuần, **không thêm SDK**. Short-audio REST chỉ nhận ≤ 60 giây, bài dài hơn thì cắt thành đoạn 55 giây rồi lấy trung bình theo số từ [assumed, xem §12].
  - Azure cần WAV PCM 16 kHz mono. Mobile ghi âm thẳng định dạng `wav 16k mono` (`record` hỗ trợ `AudioEncoder.wav`) để backend **không phải cài ffmpeg** [inferred].
- `gradeSpeaking()`:
  1. Gọi `transcribe`. Transcript < 5 từ thì 400 `errors.ai.audioTooShort`.
  2. `assessPronunciation(buf, transcript)` (unscripted: reference chính là transcript). Có thể gộp bước 1 và 2 thành **1 request Azure**: gửi header `Pronunciation-Assessment` kèm `ReferenceText` rỗng + `EnableMiscue: false` để lấy transcript và điểm cùng lúc [assumed, xem §12].
  - Thiếu key Azure thì không chuyển được giọng nói, trả 503 `errors.ai.speechUnavailable`. (Fallback `pronunciation: null` ở bước 5 chỉ áp dụng khi riêng bước chấm phát âm lỗi.)
  3. LLM chấm FC/LR/GRA từ transcript + câu hỏi theo IELTS Speaking descriptors.
  4. `P` = map điểm Azure (0–100) sang band. `strict`: `P = 0.6*accuracy + 0.4*prosody`, `casual`: `P = 0.3*accuracy + 0.7*fluency`. Bảng map 100→band nằm trong `rubric/pronunciation-map.ts`, có unit test.
  5. Chấm phát âm lỗi (hết quota, timeout) nhưng đã có transcript thì vẫn chấm 3 tiêu chí, trả `pronunciation: null` kèm `warning`.
- `Promise.all` cho bước 2 và 3 để đạt mục tiêu dưới 30 giây.

### D5. Mobile Writing + Speaking

- `presentation/destinations/exam/writing/`: `writing_page.dart`, `writing_view_model.dart`. Ô soạn thảo có đếm từ live, đồng hồ (20/40 phút). Lưu nháp vào `shared_preferences` theo key `draft:writing:<attemptId>:<questionId>`, debounce 1 giây.
- `exam/speaking/`: màn chuẩn bị (đếm ngược `prepSec`), ghi âm (`record`, wav 16k mono, tự dừng khi đủ `speakSec`), sóng âm từ `onAmplitudeChanged`, nghe lại (`just_audio`), ghi lại. Xin quyền micro bằng `permission_handler`, bị từ chối vĩnh viễn thì mở cài đặt. Thêm `RECORD_AUDIO` vào `AndroidManifest.xml`.
- `exam/writing_result/`: band từng tiêu chí, bài viết hiển thị bằng `RichText` tô màu theo `start`/`end`, bấm vào đoạn lỗi thì mở bottom sheet `{type, fix, explanation}`, có tab "Bản cải thiện".
- `exam/speaking_result/`: transcript tô màu từng từ theo `pronunciation.words[].score` (dưới 60 đỏ, 60–80 vàng, trên 80 xanh), band FC/LR/GRA/P, feedback.
- Các tầng dưới: `services/grading/grading_remote_service.dart`, `repository/grading/`, model `freezed` cho 2 response. Trước khi D3/D4 xong thì đọc fixture `test/fixtures/writing_grade.json`, `speaking_grade.json`.

### D6. Kiểm định MAE

- `apps/backend/scripts/calibrate.ts` + script `"calibrate": "bun run scripts/calibrate.ts"`. Bootstrap Nest bằng `NestFactory.createApplicationContext(AppModule)`, lấy `AiGradingService` ra dùng, đọc `seed/calibration/writing.json`, chấm tuần tự (tránh rate limit), ghi `reports/calibration-<date>.csv` (`id,trueBand,aiBand,diff,TR,CC,LR,GRA`), in MAE, tỉ lệ |diff| ≤ 0.5, hệ số Pearson.
- Loại 2 bài few-shot khỏi tập đo (match theo `id`).
- Vòng chỉnh prompt: nếu MAE > 0.75 thì xem các bài lệch nhiều nhất, chỉnh rubric/few-shot rồi chạy lại. Ghi mỗi lần chạy (phiên bản prompt + MAE) vào `reports/calibration-log.md`, báo cáo phần 3 cần bảng này.

### D7. "Ai là triệu phú" (STRETCH)

- Module `millionaire`: entity `MillionaireGame { id, userId, questions jsonb, currentIndex, lifelinesUsed text[], status, prize }`.
- `POST /millionaire/games` sinh 15 câu bằng 1 lần gọi LLM (5 dễ, 5 vừa, 5 khó), lưu server, trả câu 1 **không kèm đáp án**.
- `POST /millionaire/games/:id/answer { choice }` trả `{ correct, answer, next?, prize }`, sai thì về mốc an toàn (câu 5, câu 10).
- `POST /millionaire/games/:id/lifeline { type: "fifty"|"audience"|"hint" }`. `fifty`: server bỏ 2 đáp án sai. `audience`: phân bố phần trăm nghiêng về đáp án đúng, độ nghiêng giảm theo độ khó. `hint`: LLM viết gợi ý, được kiểm tra không chứa chuỗi đáp án. Mỗi loại dùng 1 lần, server kiểm tra.
- Mobile `millionaire/`: màn câu hỏi, thang tiền thưởng, 3 nút trợ giúp, đồng hồ 20 giây cho `hint`.

### D8. Ghép nối + release

- Thêm `render.yaml` ở gốc repo (Render Blueprint):
  - Web service `english360-api`: `runtime: docker`, `dockerfilePath: ./apps/backend/Dockerfile`, `dockerContext: .` [verified: Dockerfile yêu cầu build context là gốc repo, `apps/backend/Dockerfile:2-3`], `plan: free`, `healthCheckPath` trỏ vào route GET public (kiểm tra route thật khi làm).
  - Postgres `english360-db` (free). `DB_HOST`/`DB_PORT`/`DB_USERNAME`/`DB_PASSWORD`/`DB_NAME` lấy bằng `fromDatabase`, đặt `DB_SSL=true`.
  - `envVars`: `NODE_ENV=production`, `DB_SYNCHRONIZE=false`, `DB_MIGRATIONS_RUN=true`, `REDIS_ENABLED=false` (throttler dùng in-memory, 1 instance là đủ), `CORS_ORIGIN`. JWT secret dùng `generateValue: true`. `DEEPSEEK_API_KEY`, `AZURE_SPEECH_KEY`, `AZURE_SPEECH_REGION` đặt `sync: false` (nhập tay trên dashboard, **không commit**).
- Giới hạn của Render free tier: web service ngủ sau 15 phút không có request, lần đầu gọi lại mất khoảng 50 giây. Phải đánh thức trước giờ demo, mobile đặt timeout Dio 90 giây. Postgres free có hạn dùng [assumed, xem §12]. Filesystem không lưu lâu dài: audio chấm xong thì bỏ, audio đề Listening để trên R2 (`CLOUDFLARE_R2_*` đã có).
- Seed: chạy `bun run seed` từ máy local, trỏ vào External Database URL của Render.
- Mobile: build `prod` flavor với `BACKEND_BASE_URL` https [verified: release bắt buộc https, `auth_remote_service.dart`], ký APK.
- Chạy trọn luồng trên máy thật bằng 4G. Sinh `swagger.json` mới (quy tắc trong `AGENTS.md`).

## 7. Implementation Sequence

Mỗi bước là một PR riêng, đặt tên branch `feat/<module>-<việc>`.

1. **D1a backend:** D0 xóa text-to-SQL + 3 provider thừa, sinh 8 module, thêm script `seed` + thư mục `seed/`, cập nhật `.env.example`. Kiểm tra bằng `bun run build:backend` và `bun run test:backend`. Merge ngay, báo cả nhóm.
2. **D2:** viết `LlmService` + `MockLlmService` + fixtures, export từ `AiModule`. Merge ngay sau D1a. Từ lúc này Hiệp/Doanh code được H3/H4/O1/O5.
3. **D1b mobile:** đổi sang `BACKEND_BASE_URL`, thêm `AuthInterceptor`, shell 5 tab, khai báo route rỗng, thêm package vào `pubspec.yaml`, chạy `bun run generate:mobile`. Merge. Sau đó PR riêng xóa weather. _Rủi ro: `app_router.gr.dart` là file sinh ra, ai đổi route đều conflict. Vì vậy khai báo đủ route ngay ở bước này._
4. **D3:** rubric + prompt + `gradeWriting` + controller + unit test (mock LLM). Thử với key thật bằng 3 bài. Không phải chờ T3: few-shot tạm lấy 2 bài mẫu công khai, sau này thay bằng bài trong T3.
5. **D4:** `SpeechProvider` + `gradeSpeaking` + map phát âm + test. _Rủi ro: cần tài khoản Azure free tier F0 (5 giờ/tháng). Tạo tài khoản trước khi bắt đầu bước này._
6. **D5:** mobile Writing trước (không cần quyền hệ thống), rồi đến Speaking. Dùng fixture nếu D3/D4 chưa deploy.
7. **D6:** khi T3 của Thắng xong thì chạy `calibrate`, lặp lại đến khi MAE ≤ 0.75. _Rủi ro: 3 lần chấm × 30 bài = 90 lần gọi LLM mỗi vòng. DeepSeek rẻ nên chấp nhận được, chạy tuần tự._
8. **D8:** viết `render.yaml` và deploy thử ngay sau D2 (phát hiện sớm lỗi Docker/env, để Hiệp/Doanh có URL staging). Khi cả nhóm đã merge CORE thì deploy bản cuối, tắt `LLM_MOCK`, seed, chạy trọn luồng, build APK.
9. **D7** (nếu còn thời gian), sau đó viết phần 2, 3, 7 của báo cáo.

Trong lúc làm bước 4–9, review PR của người khác trong ngày (Hiệp review PR của Duy).

## 8. Test Strategy

Backend (jest, `rootDir: src`, `*.spec.ts` [verified `apps/backend/package.json:97-106`]):

- `modules/ai/services/llm.service.spec.ts`:
  - provider trả JSON đúng guard → trả object.
  - Lần 1 sai schema, lần 2 đúng → gọi provider 2 lần, trả kết quả lần 2.
  - Sai cả 2 lần → ném `InternalServerErrorException`.
- `modules/ai/services/ai-grading.service.spec.ts` (inject `MockLlmService` / stub):
  - Bài 30 từ → `BadRequestException`.
  - 3 mẫu band TR = 6, 7, 6.5 → TR = 6.5 (trung vị).
  - Trung bình 4 tiêu chí 6.25 → `overall` 6.5. Trung bình 6.125 → 6.0. Trung bình 6.75 → 7.0.
  - Lỗi có `quote` không nằm trong bài → bị loại. Quote có trong bài → có `start`/`end` đúng.
  - Speaking: transcript 3 từ → 400. Thiếu key Azure → `pronunciation: null` + `warning`. `strict` và `casual` cùng input cho P khác nhau.
- `modules/ai/common/rubric/pronunciation-map.spec.ts`: các mốc biên 0, 50, 70, 85, 100.
- `modules/millionaire/...spec.ts` (D7): response câu hỏi không có field `answer`. Dùng một lifeline 2 lần → 400. Sai câu 7 → prize bằng mốc câu 5.

Mobile (`flutter test`):

- `test/presentation/exam/writing_result_test.dart`: fixture có 2 lỗi → render 2 span được tô màu. Tap vào span → hiện bottom sheet.
- `test/presentation/exam/writing_draft_test.dart`: gõ chữ, rebuild page → nội dung còn nguyên.
- Ghi âm: test tay trên thiết bị thật (plugin không chạy được trong unit test).

E2E tay (D8): đăng nhập → Writing → Speaking → xem kết quả, chạy trên mạng 4G.

## 9. Risk and Impact Analysis

| Rủi ro | Mức | Cách xử lý |
|---|---|---|
| D1/D2 trễ làm cả nhóm phải chờ | Cao | Làm trước mọi thứ, PR nhỏ, merge trong ngày |
| Xóa text-to-SQL làm gãy code còn tham chiếu | Thấp | Đã grep: chỉ nằm trong `modules/ai` + `infrastructure/ai`. `app.module.ts` vẫn import `AiModule` (giữ module). Chạy `build:backend` để xác nhận |
| LLM chấm dao động giữa các lần | TB | Temperature 0.2, lấy trung vị 3 mẫu, few-shot |
| DeepSeek `json_object` trả thiếu field | TB | Validate output + retry 1 lần (D2) |
| LLM bịa `quote` không có trong bài | TB | Lọc theo substring (§6 D3 bước 4) |
| Azure hết quota / không có key | TB | STT và phát âm cùng dùng Azure, nên mất key thì Speaking ngừng hoạt động (503). Chuẩn bị 2 tài khoản F0. Riêng chấm phát âm lỗi thì vẫn trả `pronunciation: null` |
| Định dạng audio không khớp Azure | TB | Mobile ghi WAV 16 kHz mono, backend kiểm tra MIME |
| Render free ngủ sau 15 phút, lần đầu chậm khoảng 50 giây | TB | Đánh thức trước demo, timeout Dio 90 giây |
| Postgres free của Render hết hạn | TB | Tạo DB gần ngày nộp, hoặc dùng Neon free |
| Rate limit / chi phí LLM | Thấp | Throttler có sẵn, endpoint chấm đặt 5 req/phút/user bằng `@Throttle` |
| Conflict file sinh `app_router.gr.dart` | TB | Khai báo đủ route ở D1b |
| Bản quyền Band Descriptors | Thấp | Bản public do IELTS công bố, ghi nguồn trong báo cáo |

## 10. Files Expected to Change

| File | Symbols | Reason |
|---|---|---|
| `apps/backend/src/modules/ai/{controllers/ai.controller.ts,services/ai.service.ts,services/schema.service.ts,services/ai-exercise.service.ts,repositories/ai.repository.ts,util/sql-guard.util.ts,common/prompt.ts}` | xóa | D0 |
| `apps/backend/src/common/infrastructure/ai/{openai,gemini,grok}.provider.ts`, `constant.ts` | xóa | D0 |
| `apps/backend/src/modules/ai/common/constant.ts` | xóa interface SQL | D0 |
| `apps/backend/src/modules/{assessment,practice,stats,vocab,grammar,chat,daily,millionaire}/**` | *Module | D1, sinh bằng script |
| `apps/backend/src/app.module.ts` | imports | D1, script tự sửa |
| `apps/backend/package.json` | scripts `seed`, `calibrate`; gỡ `@google/generative-ai` | D0, D1, D6 |
| `apps/backend/.env.example` | `LLM_MOCK`, `GRADING_SAMPLES`, `AZURE_SPEECH_*` | D1 |
| `apps/backend/src/config/configuration.ts` | xóa key OpenAI/Gemini/Grok; thêm `llmMock`, `azureSpeech{key,region}`, `gradingSamples` | D0, D2, D4 |
| `apps/backend/src/common/infrastructure/ai/deepseek.provider.ts` | xóa `generateSqlFromText`; `generateJson` (+opts), `streamChat` (mới) | D0, D2 |
| `apps/backend/src/common/infrastructure/ai/speech.provider.ts` | `SpeechProvider` (mới, Azure REST) | D4 |
| `apps/backend/src/modules/ai/ai.module.ts` | providers/exports | D0–D4 |
| `apps/backend/src/modules/ai/services/llm.service.ts` | `LlmService`, `MockLlmService` (mới) | D2 |
| `apps/backend/src/modules/ai/services/ai-grading.service.ts` | `AiGradingService` | D3, D4 |
| `apps/backend/src/modules/ai/controllers/grading.controller.ts` | mới | D3, D4 |
| `apps/backend/src/modules/ai/dto/grade-*.dto.ts` | mới | D3, D4 |
| `apps/backend/src/modules/ai/common/{prompt.ts,rubric/*}` | prompt chấm + rubric (thay prompt SQL) | D3, D4 |
| `apps/backend/src/modules/ai/fixtures/*.json` | mới | D2 |
| `apps/backend/src/i18n/{vi,en}/errors.json` | xóa `ai.questionRequired/unsafeSql/sqlFailed`; thêm `ai.essayTooShort`, `ai.audioTooShort`, `ai.audioInvalid`, `ai.speechUnavailable` | D0, D3, D4 |
| `apps/backend/scripts/{seed,calibrate}.ts` | mới | D1, D6 |
| `apps/backend/swagger.json` | sinh lại | D0, D8 |
| `render.yaml` | mới | D8 |
| `apps/mobile/pubspec.yaml`, `android/app/src/main/AndroidManifest.xml` | deps, `RECORD_AUDIO` | D1b, D5 |
| `apps/mobile/lib/flavors/flavor_values.dart` | `apiBaseUrl` | D1b |
| `apps/mobile/lib/services/base/di/dio_provider.dart` | interceptor, timeout 90s | D1b |
| `apps/mobile/lib/navigation/base/{app_router.dart,routes.dart}` | routes | D1b |
| `apps/mobile/lib/presentation/destinations/{shell,exam/writing*,exam/speaking*,millionaire}/**` | mới | D1b, D5, D7 |
| `apps/mobile/lib/{services,repository}/grading/**` | mới | D5 |
| `apps/mobile/lib/**/weather/**` | xóa | D1b |

## 11. Reusable Implementation Context

```yaml
implementation_context:
  task_summary: "Nguyễn Tiến Duy D1–D8: khung module + mobile shell, LlmService/Mock, chấm Writing/Speaking (backend + mobile), calibrate MAE, millionaire, release"
  acceptance_criteria:
    - 'docs/index.html mục 3, cột "Hoàn thành khi" của D1–D8 đều đạt'
    - "bun run build:backend, bun run test:backend, bun run lint:mobile, bun run test:mobile đều pass"
    - "MAE Writing <= 0.75 trên bộ calibration (trừ bài few-shot)"
  evidence_provenance:
    schema_version: 2
    head_commit: "16018babb4e4bc27140402ad43df1c5df786348c"
    generated_plan_path: "docs/plans/2026-11-26-gitnexus-plan-duy-ai-grading-core.md"
    global_dirty_digest:
      algorithm: "sha256"
      canonicalization: "gitnexus-evidence-provenance-v2 NUL-framed UTF-8 records"
      value: "0a9c85780067d9afcd0764f307b60891e3cee927ee11eaeb5ec7826d10fd82cd"
    cited_path_manifest:
      - path: "apps/backend/Dockerfile"
        object_kind: { head: "regular", index: "regular", worktree: "regular", untracked: "absent" }
        state: "clean"
        rename_from: null
        rename_to: null
        head_digest: "sha256:2cde500e30c08999513fdd1264d90e3efaf1baa8a0624119a0a5ca34309bdb72"
        index_digest: "sha256:2cde500e30c08999513fdd1264d90e3efaf1baa8a0624119a0a5ca34309bdb72"
        worktree_digest: "sha256:2cde500e30c08999513fdd1264d90e3efaf1baa8a0624119a0a5ca34309bdb72"
        untracked_digest: "absent"
      - path: "apps/backend/package.json"
        object_kind: { head: "regular", index: "regular", worktree: "regular", untracked: "absent" }
        state: "clean"
        rename_from: null
        rename_to: null
        head_digest: "sha256:8d27833a36bb5ec2a28d5da15fbef491e250ecbb6a00a6b5af5016b8a19b0373"
        index_digest: "sha256:8d27833a36bb5ec2a28d5da15fbef491e250ecbb6a00a6b5af5016b8a19b0373"
        worktree_digest: "sha256:8d27833a36bb5ec2a28d5da15fbef491e250ecbb6a00a6b5af5016b8a19b0373"
        untracked_digest: "absent"
      - path: "apps/backend/src/app.module.ts"
        object_kind: { head: "regular", index: "regular", worktree: "regular", untracked: "absent" }
        state: "clean"
        rename_from: null
        rename_to: null
        head_digest: "sha256:4af18d716556d319b6698e46d6b682dbf6e0e5455a542a0f37e015678fb80b2f"
        index_digest: "sha256:4af18d716556d319b6698e46d6b682dbf6e0e5455a542a0f37e015678fb80b2f"
        worktree_digest: "sha256:4af18d716556d319b6698e46d6b682dbf6e0e5455a542a0f37e015678fb80b2f"
        untracked_digest: "absent"
      - path: "apps/backend/src/common/infrastructure/ai/deepseek.provider.ts"
        object_kind: { head: "regular", index: "regular", worktree: "regular", untracked: "absent" }
        state: "clean"
        rename_from: null
        rename_to: null
        head_digest: "sha256:c66fa330a35f5e740c1fa875fab2461efd722cb7958b9df998e5656c0dd4e41d"
        index_digest: "sha256:c66fa330a35f5e740c1fa875fab2461efd722cb7958b9df998e5656c0dd4e41d"
        worktree_digest: "sha256:c66fa330a35f5e740c1fa875fab2461efd722cb7958b9df998e5656c0dd4e41d"
        untracked_digest: "absent"
      - path: "apps/backend/src/config/configuration.ts"
        object_kind: { head: "regular", index: "regular", worktree: "regular", untracked: "absent" }
        state: "clean"
        rename_from: null
        rename_to: null
        head_digest: "sha256:932089f456e7fd0b77fb1a456a72a49578405c0022b373fb874660acbb41fcf2"
        index_digest: "sha256:932089f456e7fd0b77fb1a456a72a49578405c0022b373fb874660acbb41fcf2"
        worktree_digest: "sha256:932089f456e7fd0b77fb1a456a72a49578405c0022b373fb874660acbb41fcf2"
        untracked_digest: "absent"
      - path: "apps/backend/src/config/module/config.ts"
        object_kind: { head: "regular", index: "regular", worktree: "regular", untracked: "absent" }
        state: "clean"
        rename_from: null
        rename_to: null
        head_digest: "sha256:e59a1eeda89229ff70a259444c1e877d5ecec472965ba9f3e0e196945fc0b91f"
        index_digest: "sha256:e59a1eeda89229ff70a259444c1e877d5ecec472965ba9f3e0e196945fc0b91f"
        worktree_digest: "sha256:e59a1eeda89229ff70a259444c1e877d5ecec472965ba9f3e0e196945fc0b91f"
        untracked_digest: "absent"
      - path: "apps/backend/src/i18n/vi/errors.json"
        object_kind: { head: "regular", index: "regular", worktree: "regular", untracked: "absent" }
        state: "clean"
        rename_from: null
        rename_to: null
        head_digest: "sha256:2641b12c3e41fdd0024db87e72150e778c48b746809788415fba99a0b460317f"
        index_digest: "sha256:2641b12c3e41fdd0024db87e72150e778c48b746809788415fba99a0b460317f"
        worktree_digest: "sha256:2641b12c3e41fdd0024db87e72150e778c48b746809788415fba99a0b460317f"
        untracked_digest: "absent"
      - path: "apps/backend/src/modules/ai/ai.module.ts"
        object_kind: { head: "regular", index: "regular", worktree: "regular", untracked: "absent" }
        state: "clean"
        rename_from: null
        rename_to: null
        head_digest: "sha256:71c0f470cf6c4d6a36714da127cceb63ff7f23ac81baaffc81eda8e8deb0c73f"
        index_digest: "sha256:71c0f470cf6c4d6a36714da127cceb63ff7f23ac81baaffc81eda8e8deb0c73f"
        worktree_digest: "sha256:71c0f470cf6c4d6a36714da127cceb63ff7f23ac81baaffc81eda8e8deb0c73f"
        untracked_digest: "absent"
      - path: "apps/backend/src/modules/ai/controllers/ai.controller.ts"
        object_kind: { head: "regular", index: "regular", worktree: "regular", untracked: "absent" }
        state: "clean"
        rename_from: null
        rename_to: null
        head_digest: "sha256:c59d532947c7ab2ea6fd414c10d77c6ee5a64f1c2164cacfe370e869ae6397e1"
        index_digest: "sha256:c59d532947c7ab2ea6fd414c10d77c6ee5a64f1c2164cacfe370e869ae6397e1"
        worktree_digest: "sha256:c59d532947c7ab2ea6fd414c10d77c6ee5a64f1c2164cacfe370e869ae6397e1"
        untracked_digest: "absent"
      - path: "apps/backend/src/modules/ai/services/ai.service.ts"
        object_kind: { head: "regular", index: "regular", worktree: "regular", untracked: "absent" }
        state: "clean"
        rename_from: null
        rename_to: null
        head_digest: "sha256:646d9440aa9d8c659086b963f0962e62c4ed8a955cb6e61694c6de580763a6cd"
        index_digest: "sha256:646d9440aa9d8c659086b963f0962e62c4ed8a955cb6e61694c6de580763a6cd"
        worktree_digest: "sha256:646d9440aa9d8c659086b963f0962e62c4ed8a955cb6e61694c6de580763a6cd"
        untracked_digest: "absent"
      - path: "apps/mobile/lib/services/auth/auth_remote_service.dart"
        object_kind: { head: "regular", index: "regular", worktree: "regular", untracked: "absent" }
        state: "clean"
        rename_from: null
        rename_to: null
        head_digest: "sha256:9c72e3b82e1732f6f6e672903b6f65a378d2bbd8be547cb88751e5362e15ea92"
        index_digest: "sha256:9c72e3b82e1732f6f6e672903b6f65a378d2bbd8be547cb88751e5362e15ea92"
        worktree_digest: "sha256:9c72e3b82e1732f6f6e672903b6f65a378d2bbd8be547cb88751e5362e15ea92"
        untracked_digest: "absent"
      - path: "apps/mobile/pubspec.yaml"
        object_kind: { head: "regular", index: "regular", worktree: "regular", untracked: "absent" }
        state: "clean"
        rename_from: null
        rename_to: null
        head_digest: "sha256:45fcd6b7d11fa515139459f67b50b51c55b52b3d373a502914afea98d47fa1a7"
        index_digest: "sha256:45fcd6b7d11fa515139459f67b50b51c55b52b3d373a502914afea98d47fa1a7"
        worktree_digest: "sha256:45fcd6b7d11fa515139459f67b50b51c55b52b3d373a502914afea98d47fa1a7"
        untracked_digest: "absent"
      - path: "docs/index.html"
        object_kind: { head: "regular", index: "regular", worktree: "regular", untracked: "absent" }
        state: "clean"
        rename_from: null
        rename_to: null
        head_digest: "sha256:278f64f59e3766cdb645422edd0a06eb1e1a4b967285fb527610cbcf87ac4a3f"
        index_digest: "sha256:278f64f59e3766cdb645422edd0a06eb1e1a4b967285fb527610cbcf87ac4a3f"
        worktree_digest: "sha256:278f64f59e3766cdb645422edd0a06eb1e1a4b967285fb527610cbcf87ac4a3f"
        untracked_digest: "absent"
  primary_symbols:
    - {
        symbol: "DeepSeekProvider.generateJson",
        file: "apps/backend/src/common/infrastructure/ai/deepseek.provider.ts",
        lines: "50-85",
        role: "LLM call dùng lại; thêm opts.signal",
      }
    - {
        symbol: "AiModule",
        file: "apps/backend/src/modules/ai/ai.module.ts",
        lines: "1-13",
        role: "đăng ký/export LlmService, AiGradingService",
      }
    - {
        symbol: "AiGradingService",
        file: "apps/backend/src/modules/ai/services/ai-grading.service.ts",
        lines: "1",
        role: "file trống, nơi viết gradeWriting/gradeSpeaking",
      }
    - {
        symbol: "provideDio",
        file: "apps/mobile/lib/services/base/di/dio_provider.dart",
        lines: "4-21",
        role: "gắn AuthInterceptor",
      }
    - {
        symbol: "FlavorValues.fromEnvironment",
        file: "apps/mobile/lib/flavors/flavor_values.dart",
        lines: "26-32",
        role: "apiBaseUrl -> BACKEND_BASE_URL",
      }
  related_symbols:
    - symbol: "AiController/AiService/AiRepository/SchemaService"
      relationship: "text-to-SQL, bị xóa ở D0"
      relevance: "xóa hết, không giữ tương thích"
    - symbol: "DefaultProviders"
      relationship: "APP_GUARD Auth/Roles/Throttler"
      relevance: "endpoint mới mặc định cần JWT"
    - symbol: "UploadFile"
      relationship: "decorator upload lên R2"
      relevance: "KHÔNG dùng cho audio chấm điểm, dùng FileInterceptor memoryStorage"
    - symbol: "AuthRemoteService.fromEnvironment"
      relationship: "đọc BACKEND_BASE_URL"
      relevance: "hợp nhất base URL"
  execution_path:
    - "Mobile POST multipart/JSON -> GradingController -> AiGradingService -> LlmService(DeepSeek) [+ SpeechProvider Azure STT + Pronunciation] -> JSON kết quả"
    - "H2 của Hiệp inject AiGradingService để chấm câu essay/speaking trong attempt"
  pdg_constraints: []
  architectural_patterns:
    - {
        pattern: "module sinh bằng script",
        example_location: "apps/backend/scripts/generate-module.ts",
        usage_guidance: "bun run gen:module:backend <name>; không tạo tay",
      }
    - {
        pattern: "config qua ConfigService<Configuration>",
        example_location: "apps/backend/src/common/infrastructure/ai/deepseek.provider.ts:getClient",
        usage_guidance: "thêm key vào configuration.ts, không đọc process.env",
      }
    - {
        pattern: "lỗi i18n",
        example_location: "apps/backend/src/modules/ai/services/ai.service.ts:28",
        usage_guidance: 'throw new XException(t("errors.ai.<key>")) + thêm key vào vi/en errors.json',
      }
  files_to_modify: "xem §10"
  tests:
    - {
        file: "apps/backend/src/modules/ai/services/llm.service.spec.ts",
        scenarios:
          [
            "JSON hợp lệ -> object",
            "sai rồi đúng -> 2 lần gọi",
            "sai 2 lần -> InternalServerErrorException",
          ],
      }
    - {
        file: "apps/backend/src/modules/ai/services/ai-grading.service.spec.ts",
        scenarios:
          [
            "<50 từ -> 400",
            "trung vị 3 mẫu",
            "làm tròn overall .25/.75",
            "lọc quote bịa + offset",
            "speaking <5 từ -> 400",
            "thiếu Azure -> pronunciation null",
            "strict vs casual",
          ],
      }
    - {
        file: "apps/backend/src/modules/ai/common/rubric/pronunciation-map.spec.ts",
        scenarios: ["mốc 0/50/70/85/100"],
      }
    - {
        file: "apps/mobile/test/presentation/exam/writing_result_test.dart",
        scenarios: ["2 lỗi -> 2 span highlight", "tap -> bottom sheet"],
      }
  verification_commands:
    - "bun run build:backend"
    - "bun run test:backend"
    - "bun run lint:backend"
    - "bun run generate:mobile"
    - "bun run lint:mobile"
    - "bun run test:mobile"
    - "cd apps/backend && bun run calibrate   # script mới ở D6"
  risks: ["xem §9"]
  assumptions:
    - "Azure short-audio REST giới hạn 60s: kiểm tra docs Azure trước D4"
    - "Azure trả transcript + điểm phát âm trong 1 request unscripted: thử bằng curl trước D4"
    - "record plugin xuất wav 16k mono trên Android: kiểm tra README package record trước D5"
    - "bun run setup:mobile và generate:mobile chạy được: chạy thử ở đầu D1b"
    - "Render free Postgres có hạn dùng: kiểm tra trang pricing trước D8"
  open_questions: []
  avoid:
    - "Do not repeat full repository discovery"
    - "Do not replace established patterns without evidence"
    - "Không giữ lại code text-to-SQL hoặc provider OpenAI/Gemini/Grok"
    - "Không thêm zod hay Azure SDK; dùng class-validator và fetch"
    - "Không commit DEEPSEEK_API_KEY/AZURE_SPEECH_KEY vào render.yaml (dùng sync: false)"
    - "Không dùng UploadFile() cho audio chấm điểm (nó upload lên R2)"
    - "Không đặt API key vào app mobile hoặc file .env của mobile"
    - "Không tạo module backend bằng tay"
```

## 12. Assumptions and Open Questions

**Quyết định đã chốt (2026-11-26):** LLM dùng DeepSeek · xóa text-to-SQL · deploy lên Render.

**Assumptions** (kiểm tra trước khi làm bước tương ứng):
- [assumed] Azure Speech REST short-audio giới hạn khoảng 60 giây, bài Part 2 dài 2 phút phải cắt đoạn. Kiểm tra docs Azure trước D4.
- [assumed] Một request Azure có `Pronunciation-Assessment` không kèm reference text vẫn trả về transcript + điểm (chế độ unscripted). Nếu không được thì tách 2 lần gọi: STT trước, sau đó chấm phát âm với reference là transcript.
- [assumed] Package `record` ghi được WAV 16 kHz mono trên Android. Kiểm tra trước D5.
- [assumed] Script `setup:mobile`/`generate:mobile` chạy được (AGENTS.md cảnh báo `scripts/run.sh` đã lỗi thời).
- [assumed] Postgres free của Render có hạn dùng (khoảng 30 ngày). Kiểm tra trang pricing Render trước D8.

**Open questions:** không còn.

**Hoãn lại (ngoài phạm vi):** hàng đợi chấm bất đồng bộ (chỉ thêm khi gặp timeout), cache kết quả chấm theo hash bài viết, chấm Speaking theo thời gian thực, OpenAI Whisper (chỉ dùng khi STT của Azure không đủ tốt).

## 13. Definition of Done

- [ ] D1: clone repo, chạy `bun run dev:backend` + `bun run dev:mobile` là lên. 8 module rỗng đã đăng ký, app có 5 tab + đăng nhập được trên máy thật, weather đã xóa.
- [ ] D2: `LLM_MOCK=true` trả fixture. Key thật gọi được. Retry + timeout có test.
- [ ] D3: `POST /ai/grade/writing` trả đúng schema, quote đúng với bài, giải thích đúng `explainLang`, bài dưới 50 từ trả 400.
- [ ] D4: `POST /ai/grade/speaking` với bài 1 phút chấm xong dưới 30 giây. `strict` và `casual` cho kết quả khác nhau. Audio im lặng trả lỗi rõ.
- [ ] D5: kill app giữa chừng không mất nháp. Highlight lỗi bấm được. Xin quyền micro đúng cách.
- [ ] D6: `reports/calibration-*.csv` có MAE ≤ 0.75, có log các vòng chỉnh prompt.
- [ ] D8: có APK release + URL backend https. Chạy trọn luồng trên máy thật bằng 4G.
- [ ] D7 (STRETCH): đáp án không bao giờ gửi xuống client trước khi trả lời. Mỗi lifeline dùng 1 lần.
- [ ] Tất cả lệnh trong `verification_commands` đều pass.
