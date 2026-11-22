---
status: accepted
date: 2026-10-25
---
# 0001 — Record architecture decisions with ADRs

## Context
Architecture decisions are scattered across chats/PRs, making the reasoning hard to trace.

## Decision
Every significant architecture decision gets an ADR in `docs/decisions/` with sections: Context, Decision, Consequences.

## Consequences
- Reasoning is traceable; one small extra step when changing architecture.
- ADRs are never edited in place, only superseded.
