---
stage: verify
---

# 16: Links über `app.openExternal` statt `window.open`

**Früher:** `technik/48`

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

- [x] Routentest: http und https werden geöffnet; `file:` und Adressen mit Zugangsdaten nicht; der sechste Aufruf in zehn Sekunden wird verworfen.
- [x] Komponententests für `MarkdownView` und `CanvasLinkBody` prüfen den Aufruf von `api.app.openExternal`.
- [x] Kein `window.open` mehr unter `src/renderer`.
- [x] `setWindowOpenHandler` öffnet nichts mehr, mit Test.
- [x] `npm run check` grün.

## Comments

- Die Prüfung bleibt `openOutside` (gibt nun nichts mehr zurück); neu `denyWindowOpen` in `window-guards.ts` für `setWindowOpenHandler`. Die Grenze je Fenster sitzt jetzt in der Route (`rateLimitPer`, Schlüssel ist der Absender), nicht mehr in `windows.ts`.
- Neu: `src/main/ipc/routes/app.test.ts` (Routentest, vorher gab es keinen für `routeApp`). Die Tests in `CanvasNode.test.ts` (Link) und `MarkdownView.test.ts` prüfen `api.app.openExternal`; der Canvas-Link hat keinen eigenen Test von `CanvasLinkBody`. Für `TerminalPane.vue` (zwei Aufrufe) gibt es keinen Komponententest; unverändert vom Ticket gefordert ist er nicht.
- Eine Adresse über 2.000 Zeichen lehnt der Vertrag ab (vorher ging sie an den Handler).
- E2E läuft beim Koordinator: die Fälle um `mockMain('shell', 'openExternal')` (`tests/e2e/minimap.e2e.mjs` Zeilen ca. 562, 3501, 4368) sollten weiter treffen, weil die Route `shell.openExternal` aufruft; nicht ausgeführt.
