# 10: Doppelte Exporte: zusammenführen und eindeutig benennen

**What to build:** `TerminalSize` gibt es nur noch einmal, und die fünf gleichnamigen Exporte mit verschiedener Bedeutung tragen Namen, die sagen, was sie sind.

**Type:** task

**Status:** ready-for-agent

## Abnahmekriterien

- [ ] `TerminalSize` steht nur noch in `src/shared/terminal.ts`; `src/renderer/src/terminal-sizing.ts` importiert es von dort.
- [ ] Umbenannt, Name nach Bedeutung (Vorschläge, die umsetzende Session darf bessere finden):
  - [ ] `hashOf` in `src/main/explorer/canvas-file.ts` (sha256 von Text) und `src/main/explorer/preview.ts` (sha1 von Bytes)
  - [ ] `SaveResult` in `src/shared/canvas/model.ts` und `src/shared/explorer.ts` (etwa `CanvasSaveResult` / `FileSaveResult`)
  - [ ] `statusWord` in `src/renderer/src/status.ts` (Session-Status) und `src/shared/workflow/markdown.ts` (Statuszeile)
  - [ ] `currentLanguage` in `src/main/language.ts` und `src/shared/i18n/current.ts`
  - [ ] `uiErrorReport` in `src/renderer/src/report-error.ts` (Funktion) und `src/shared/contract/app.ts` (valibot-Schema)
- [ ] `npm run quality -- dead-code` meldet außerhalb der i18n-Kataloge keine doppelten Exporte mehr.
- [ ] `npm run check` grün.

## Comments

Entscheidung 4 in Ticket 05. Die i18n-Kataloge nimmt Ticket 07 aus.
