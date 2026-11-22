# AGENTS.md — Backend Index

NestJS + TypeORM + PostgreSQL, modular, base classes cho CRUD. Read the relevant doc BEFORE starting a task.
CRITICAL: never create/delete/rename modules manually. Use `npm run generate:module|delete:module|rename:module`.

## Core

| When to read | File |
|---|---|
| Create/delete/rename module | `docs/core/module-commands.md` |
| Layers, data flow, base classes, file layout, DTO, interfaces | `docs/core/architecture.md` |
| Env vars / config (never `process.env` directly) | `docs/core/environment.md` |
| BaseEntity fields, list query params (filter/sort/populate/page) | `docs/core/base-entity-and-query.md` |
| Code style, testing, common mistakes | `docs/core/code-style-and-testing.md` |
| Snippets (custom repo method, override service) | `docs/core/quick-reference.md` |
| Error/validation messages, thêm ngôn ngữ (i18n) | `docs/core/i18n.md` |

## Business

Read `../../docs/business/` before working on any business-domain feature. Do not copy business knowledge into the app.

