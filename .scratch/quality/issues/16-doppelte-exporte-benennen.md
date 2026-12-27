---
stage: verify
---
# 16: Doppelte Exporte: zusammenführen und eindeutig benennen

**Früher:** `codebase-quality/10`

**What to build:** `TerminalSize` gibt es nur noch einmal, und die fünf gleichnamigen Exporte mit verschiedener Bedeutung tragen Namen, die sagen, was sie sind.

**Type:** task

**Status:** ready-for-agent

## Abnahmekriterien

- [x] `TerminalSize` steht nur noch in `src/shared/terminal.ts`; `src/renderer/src/terminal-sizing.ts` importiert es von dort.
- [x] Umbenannt, Name nach Bedeutung (Vorschläge, die umsetzende Session darf bessere finden):
  - [x] `hashOf` in `src/main/explorer/canvas-file.ts` (sha256 von Text) und `src/main/explorer/preview.ts` (sha1 von Bytes)
  - [x] `SaveResult` in `src/shared/canvas/model.ts` und `src/shared/explorer.ts` (etwa `CanvasSaveResult` / `FileSaveResult`)
  - [x] `statusWord` in `src/renderer/src/status.ts` (Session-Status) und `src/shared/workflow/markdown.ts` (Statuszeile)
  - [x] `currentLanguage` in `src/main/language.ts` und `src/shared/i18n/current.ts`
  - [x] `uiErrorReport` in `src/renderer/src/report-error.ts` (Funktion) und `src/shared/contract/app.ts` (valibot-Schema)
- [x] `npm run quality -- dead-code` meldet außerhalb der i18n-Kataloge keine doppelten Exporte mehr.
- [x] `npm run check` grün.

## Comments

Entscheidung 4 in Ticket 05. Die i18n-Kataloge nimmt Ticket 14 aus.
- fallow doppelte Exporte: 15 → 9 (nach Ticket 15 vorher 13); übrig sind nur die 9 i18n-Kataloge (Ticket 14). `npm run check` Exit 0.
- Neue Namen: `hashOf` → `sha256OfText` (canvas-file) / `sha1OfBytes` (preview); `SaveResult` → `CanvasSaveResult` / `FileSaveResult`; `statusWord` → `sessionStatusWord` (renderer) / `statusLineWord` (markdown); `currentLanguage` → `chosenLanguage` (main/language.ts) / `processLanguage` (shared/i18n/current.ts); das valibot-Schema `uiErrorReport` → `uiErrorReportSchema` (nicht exportiert, die Funktion in report-error.ts behält ihren Namen).
- Abweichung: `currentLanguage` in `src/renderer/src/i18n.ts` (reaktive Sprache des Fensters) ist ein dritter Export gleichen Namens, den fallow nicht meldet; unverändert gelassen.
- Nach dem Merge von PR20 (fb961bb) kam mit dem Session-Baum (sessions/42) ein doppelter Export dazu: `statusTitle` in `src/renderer/src/status.ts` (Tooltip am Session-Status, mit Grund bei *braucht dich*) und in `src/renderer/src/stores/workflow.ts` (Tooltip am Ticket-Status, auch Store-Mitglied). Aufgelöst im Commit „16: statusTitle der Session eindeutig benannt“: Der in `status.ts` heißt jetzt `sessionStatusTitle`, passend zu `sessionStatusWord`; `SessionTile.vue` importiert ihn ohne Alias, `status.test.ts` folgt. Der des Workflows behält seinen Namen.
