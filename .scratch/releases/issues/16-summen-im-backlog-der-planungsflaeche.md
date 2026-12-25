# 16: Summen im Backlog der Planungsfläche

**What to build:** Die Zeilen im Backlog der Planungsfläche nennen wie die Bahnen, wie viele Tickets dich brauchen, laufen oder blockiert sind.

Plan: [Releases](../spec.md) · Entscheidungen D4, D12, D14; Use Case UC4

**Anforderungen:** A4

**Type:** task

**Status:** needs-triage

Die Bahnen und Karten nennen die Summen seit PR 284 (`ScopeStates` in `src/renderer/src/workflow/releases-view.ts`, `ScopeStates.vue`), die Zeilen des Backlogs (`BacklogTreeRow.vue`) nur den Fortschritt (`progressText`).

## Abnahmekriterien

- [ ] Eine Zeile für Epic oder Feature nennt „n braucht dich“, „n läuft“ und „n blockiert“, jeweils nur, wenn die Zahl größer 0 ist, als Wort und nicht nur als Farbe.
  - Prüfung: standard · Komponententest mit und ohne solche Tickets · manual
- [ ] Die Zeile bleibt bei 240 px Breite der Spalte lesbar; nichts wird abgeschnitten.
  - Prüfung: review · Bild der Planungsfläche bei 1280 und 1030 px · manual
- [ ] `npm run check:fast`, `npm run quality:change` und die CI des Pull Requests sind grün.
  - Prüfung: standard · grüner CI-Lauf des Commits unter `## Comments` · manual

## Comments

- 2026-12-25 · Angelegt nach dem Merge von PR 284 aus den dort genannten Grenzen.
