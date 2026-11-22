# MonoBase

NestJS backend and Flutter mobile app in one repository.

## Structure

```text
apps/backend/   NestJS + TypeORM + PostgreSQL
apps/mobile/    Flutter + Dart (Android, iOS, web, Linux)
docs/           Shared business knowledge and architecture decisions
.github/        GitHub CI and dependency updates
.gitlab-ci.yml  Backend pipeline
package.json    Bun workspace commands
bun.lock        JavaScript dependency lockfile
```

## Setup

Requires Bun >= 1.2, Node >= 20, PostgreSQL, and Flutter with its bundled Dart SDK. Mobile SDK constraints live in `apps/mobile/pubspec.yaml`. Android builds require Android SDK; iOS builds require macOS and Xcode.

```sh
bun install
bun run setup:mobile
bun run generate:mobile
```

Configure backend using `apps/backend/.env.example`. Create mobile `.env`, `.env.dev`, `.env.qa`, and `.env.test` locally as required by the template; see `apps/mobile/README.md` for configuration. These files are Flutter assets: never put secrets in them. Mobile apps cannot keep embedded credentials private.

## Commands

| Command                             | Behavior                                                     |
| ----------------------------------- | ------------------------------------------------------------ |
| `bun run dev`                       | Start backend watch mode and Flutter dev flavor concurrently |
| `bun run dev:backend`               | Start NestJS watch mode                                      |
| `bun run dev:mobile`                | Run Flutter dev flavor on an available device                |
| `bun run build`                     | Build backend and Android dev debug APK                      |
| `bun run build:backend`             | Build NestJS                                                 |
| `bun run build:mobile`              | Build Android dev debug APK                                  |
| `bun run --filter mobile build:ios` | Build unsigned iOS dev debug app on macOS                    |
| `bun run lint`                      | Run backend ESLint and Flutter analyzer                      |
| `bun run test`                      | Run backend Jest and Flutter tests                           |
| `bun run format`                    | Format backend and mobile source                             |
| `bun run setup:mobile`              | Resolve Dart dependencies                                    |
| `bun run generate:mobile`           | Generate Dart models, routes, database code and translations |
| `bun run semgrep`                   | Run backend Semgrep rules                                    |

App-specific commands also have `:backend` and `:mobile` root scripts where supported. Backend module generation commands remain backend-only.

## Dependency boundaries

Bun discovers `apps/*/package.json`. Mobile `package.json` only wraps Flutter commands; Dart dependencies stay in `pubspec.yaml` and `pubspec.lock`. `bun install` does not run `flutter pub get`. Run Flutter commands from `apps/mobile`, or use root wrappers so relative asset and configuration paths resolve correctly.

Business knowledge lives in `docs/business/`. API contract comes from `apps/backend/swagger.json`. No frontend-specific OpenAPI generator is configured for mobile.

GitHub workflows run from root `.github/workflows/`; workflows inside the imported template are reference material, not active monorepo workflows. GitLab pipeline remains backend-only.

The imported mobile template may contain its own `apps/mobile/.git`. Before staging mobile into the parent repository, back up any template history and deliberately remove that nested Git metadata if mobile should be a normal directory rather than a separate repository. Root scripts do not change Git metadata.

## Backend Docker

```sh
docker build -f apps/backend/Dockerfile .
```

Docker context is repository root. Mobile's command manifest participates in workspace resolution; Flutter source and SDK are not needed to build the backend image.
