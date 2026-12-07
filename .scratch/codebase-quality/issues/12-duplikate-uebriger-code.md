# 12: Duplikate im übrigen Code auflösen

**What to build:** Die 7 kleinen Klon-Gruppen außerhalb von Vue und Tests sind aufgelöst.

**Type:** task

**Status:** ready-for-agent

## Abnahmekriterien

- [ ] Aufgelöst:
  - [ ] `src/main/adapters/platform/unix.ts` (zwei Gruppen, um Zeile 206/243 und 215/261)
  - [ ] `src/main/workflow/write.ts` (zwei Gruppen, um Zeile 506/610 und 528/624)
  - [ ] `src/shared/workflow/markdown.ts` (um Zeile 390/532)
  - [ ] `scripts/diagnose-terminal-colors.mjs`, `scripts/measure-terminal.mjs`, `scripts/measure-pty-start.mjs` (zwei Gruppen)
- [ ] `npm run quality -- dupes` meldet außerhalb von Vue und Tests keine Klon-Gruppe mehr.
- [ ] `npm run check` grün.

## Comments

Zeilen nach dem Bericht vom 2026-12-07, nach dem Merge von PR20 unverändert (`../research/fallow/bericht-2026-12-07-nach-pr20.md`); sie können sich durch andere Tickets verschieben. Entscheidung 5 in Ticket 05.
