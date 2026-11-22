# Mobile — Flutter/Dart

- Read `README.md` and `pubspec.yaml` before mobile changes.
- Use root Bun scripts to run Flutter in this directory. `package.json` only wraps commands; keep Dart dependencies in `pubspec.yaml` and commit `pubspec.lock`.
- Entry point is `lib/main.dart`. Select `dev`, `qa`, or `prod` with both `--flavor` and `--dart-define=flavor=...` for Android/iOS. Web uses only the Dart define.
- Existing `scripts/run.sh` refers to missing `lib/entrypoints/` files; use workspace scripts instead.
- Generated files use build_runner and easy_localization; run `bun run generate:mobile` from repository root after dependency setup.
- Follow `analysis_options.yaml` and existing Dart code. Validate with `bun run lint:mobile` and `bun run test:mobile`.
- Business knowledge stays in `../../docs/business/`. API contract comes from `../backend/swagger.json`; do not assume template weather API already integrates with backend.
- Environment files are bundled assets, not secret storage. Never put private credentials in them.
- Root `.github/workflows/mobile.yml` owns mobile CI. Nested template workflows do not execute in the monorepo.
- Do not run template Git-hook setup or alter nested `.git` without explicit approval.
