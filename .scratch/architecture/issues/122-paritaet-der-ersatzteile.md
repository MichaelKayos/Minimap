# 122: Ersatzteile bestehen die Suite ihres Adapters

**Früher:** `architecture/122`

**What to build:** Ein Lint-Test erzwingt, dass jedes Ersatzteil unter `tests/fakes/` die Konformitätssuite seines Adapters besteht; fehlende Suiten stehen mit Namen in einer Liste, die nur schrumpfen darf, je fehlender Suite ein Ticket.

**Type:** task

**Status:** ready-for-agent

Plan: [12-Factor](../specs/twelve-factor.md), [docs/twelve-factor.md](../../../docs/twelve-factor.md).

## Abnahmekriterien

- [ ] Test unter `tests/lint/` nach dem Muster von `ergebnisformen.test.ts`.
- [ ] Liste der heutigen Lücken mit je einem Ticket in `technik`.
- [ ] `docs/architecture.md` (Abschnitt Tests) nennt die Regel.

## Comments
