# 141: Baum-Tasten der Sessions als reines Modul; ein Helfer „der Letzte gewinnt“

**What to build:** Die Tastatur im Dateibaum ist ein reines Modul mit Tests, die im Baum der Sessions steht in der Komponente (`navigate`: 0 % getestet, CRAP 210, fallows riskanteste Datei). „Nur die letzte Antwort zählt“ ist fünfmal von Hand geschrieben.

**Type:** task

**Status:** ready-for-agent

Bezug: [Review](../../../docs/review/foundation-review.md), Abschnitt 7. Plan: [Fundament](../specs/fundament.md), Welle 4.

## Entwurf

- `SessionTree.vue:238-306` nach dem Muster von `explorer-keys.ts` in ein reines Modul; `TYPE_AHEAD_MS` steht doppelt (`SessionTree.vue:237`, `explorer-navigation.ts:8`). Dazu die Platzierung des Tipps (`:381-450`).
- `latest()` als Helfer: gibt je Aufruf eine Prüfung „bin ich noch der Letzte?“. Ersetzt `ReadingView.vue:161`, `SetupDialog.vue:65`, `WorkflowConfigDialog.vue:128`, `StartPage.vue:60`, `stores/terminals.ts:808`.
- `TerminalPane.vue:325-397` (`attach`, fallow kritisch): die Abfolge in ein reines Modul neben `attach-queue.ts`.
- Überschneidung mit `codebase-quality/25`, `26` und `29` (CRAP-Tests): dort abhaken, was hier entsteht.

## Abnahmekriterien

- [ ] `SessionTree.vue` und `TerminalPane.vue` haben keinen kritischen fallow-Befund mehr.
- [ ] Die Tastatur des Session-Baums hat Tests als Tabelle wie `explorer-keys`.
- [ ] Die fünf Stellen nutzen `latest()`.
- [ ] `npm run check` grün.

## Comments

- 2026-12-08, angelegt aus dem Review `docs/review/foundation-review.md`, Abschnitt 7.
