# Docs — Index

Single source for documentation shared across the whole system. App-specific rules live in `apps/*/docs/core/`.

| Directory | Content |
|---|---|
| `business/` | Business: glossary, roles/permissions, per-domain docs |
| `decisions/` | ADRs — architecture decisions (immutable; supersede instead of editing) |
| `../apps/backend/docs/core/` | NestJS/TypeORM rules |
| `../apps/mobile/README.md` | Flutter template documentation |
| `../apps/mobile/AGENTS.md` | Mobile monorepo rules |

API contract: generated from `apps/backend/swagger.json`, never hand-written.

## Conventions

- All docs are written in English.
- Each doc should have front matter: `status: draft|active|deprecated`, `owner`, `last-reviewed`.
- Docs change in the same PR as the code.
- Never copy business knowledge into apps; link here instead.

