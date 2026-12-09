# 73: Schnelle Schleife: `check:fast`, `test:watch`, Lint-Tests als eigenes Projekt

**What to build:** Eine Prüfung für die innere Schleife unter 90 s (`check:fast`), `test:watch` und die Lint-Tests als eigenes Vitest-Projekt; Coverage nur noch in `check`.

**Type:** task

**Blocked by:** 72

**Status:** ready-for-agent

Plan: [Politur](../../technik/specs/politur.md), Paket 0.2. Belege im [Review](../../../docs/review/foundation-review-2.md).

## Entwurf

Bezug: Review 7. **Was:** `npm run check:fast` (Typprüfung, oxlint, betroffene Unit-Tests ohne Coverage), `npm run test:watch`, die Tests unter `tests/lint/` als eigenes Vitest-Projekt `lint` (sie starten ESLint und dauern lange). Coverage nur noch in `check`. In CLAUDE.md unter „Commands“ steht, wann welcher Befehl gilt; `check` bleibt die Bedingung vor der Prüfspalte.

## Abnahmekriterien

- [ ] `check:fast` läuft auf diesem Rechner unter 90 s; Zeit im Ticket.
- [ ] `npx vitest run --project lint` und `--project node`/`dom` laufen einzeln.
- [ ] `npm run check` prüft denselben Umfang wie vorher (Zahl der Testdateien vorher und nachher im Ticket).

## Comments

- 2026-12-09, angelegt aus dem Plan Politur, Welle 0.
