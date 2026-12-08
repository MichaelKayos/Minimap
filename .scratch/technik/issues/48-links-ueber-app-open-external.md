# 48: Links über `app.openExternal` statt `window.open`

**What to build:** Die Oberfläche öffnet Links über eine Nachricht `app.openExternal({ url })` im Vertrag statt über `window.open`. Heute funktioniert das nur, weil `setWindowOpenHandler` jedes `window.open` abfängt; der Handler lehnt danach alles ab.

**Type:** task

**Status:** ready-for-agent

Bezug: [Review](../../../docs/review/tauri-readiness.md), Abschnitt A4. Plan: [Tauri-Bereitschaft](../specs/tauri-readiness.md).

## Entwurf

- Neuer Eintrag `app.openExternal` (Nachricht, `url` höchstens 2.000 Zeichen) in `src/shared/contract/app.ts`.
- Die Route in `src/main/ipc/routes/app.ts` nutzt dieselbe Prüfung (`openOutside`, nur http/https, keine Zugangsdaten) und dieselbe Grenze je Fenster (fünf Links in zehn Sekunden, `window-guards.ts`) wie heute der Handler in `windows.ts:107`.
- `setWindowOpenHandler` bleibt, lehnt aber alles ab und öffnet nichts mehr.
- Aufrufer: `TerminalPane.vue:52,74`, `MarkdownView.vue:19`, `canvas/CanvasLinkBody.vue:14`.

## Dateien

- `src/shared/contract/app.ts`
- `src/main/ipc/routes/app.ts`
- `src/main/windows.ts`
- `src/main/window-guards.ts` (nur falls die Grenze dafür herausgezogen wird)
- die drei Komponenten und ihre Tests

## Risiken

- E2E-Fälle zum Öffnen von Links ersetzen `shell.openExternal` (`mockMain`); prüfen, dass der Ersatz weiter getroffen wird.

## Abnahmekriterien

- [ ] Routentest: http und https werden geöffnet; `file:` und Adressen mit Zugangsdaten nicht; der sechste Aufruf in zehn Sekunden wird verworfen.
- [ ] Komponententests für `MarkdownView` und `CanvasLinkBody` prüfen den Aufruf von `api.app.openExternal`.
- [ ] Kein `window.open` mehr unter `src/renderer`.
- [ ] `setWindowOpenHandler` öffnet nichts mehr, mit Test.
- [ ] `npm run check` grün.

## Comments
