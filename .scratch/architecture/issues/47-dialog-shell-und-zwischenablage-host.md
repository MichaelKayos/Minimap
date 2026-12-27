---
stage: verify
---

# 47: Dialog-, Shell- und Zwischenablage-Host

**Früher:** `technik/84`

**What to build:** Drei Ports mit JSON-Signaturen für das, was der Hauptprozess vom System braucht: Meldungen und Ordnerwahl, Öffnen und Papierkorb, Zwischenablage. Die Electron-Adapter liegen unter `src/main/adapters/electron/` und werden über `host-parts.ts` hineingereicht; E2E übergibt Fakes statt Electron zu ersetzen.

**Type:** task

**Blocked by:** 41, testing/15

**Status:** ready-for-agent

Bezug: [Review](../../../docs/review/tauri-readiness.md), Abschnitt B2. Plan: [Tauri-Bereitschaft](../specs/tauri-readiness.md).

## Entwurf

- `DialogHost`: `message(page: Page | null, m: { kind: 'info' | 'warning' | 'error' | 'question'; message: string; detail?: string; buttons?: string[]; defaultId?: number; cancelId?: number }): Promise<number>`, `chooseFolder(page: Page | null): Promise<string | null>`, `fatal(title, detail): void`. `message-box.ts` ist dieser Adapter und zieht um.
- `ShellHost`: `openUrl(url): Promise<void>`, `openPath(path): Promise<string | null>`, `reveal(path): void`, `trash(path): Promise<void>`.
- `ClipboardHost`: `readText(): string`, `writeText(text): Promise<void>`, `readPaste(): ClipboardPaste`. Der Kern steht schon in `clipboard-paste.ts`.
- Aufrufer von `message-box.ts` heute: `quit.ts:70`, `quit-question.ts:53`, `menu.ts:95`, `window-notice.ts:36`, `windows.ts:91`, `explorer/open-entry.ts:84`.
- Nicht Teil: `MenuHost` und `WindowHost` (siehe Review, Abschnitt B).

## Dateien

- `src/main/ports/host-dialog.ts`, `host-shell.ts`, `host-clipboard.ts` (neu)
- `src/main/adapters/electron/dialog.ts`, `shell.ts`, `clipboard.ts` (neu)
- `src/main/app/compose.ts`, `src/main/app/host-parts.ts`, `tests/e2e/main.ts`
- `message-box.ts` (entfällt), `quit.ts`, `quit-question.ts`, `menu.ts`, `window-notice.ts`, `windows.ts`, `explorer/open-entry.ts`, `open-environment.ts`, `explorer/context-menu.ts`, `ipc/routes/clipboard.ts`, `ipc/routes/explorer.ts`
- `tests/e2e/support/driver.mjs`

## Risiken

- E2E ersetzt heute `dialog` und `shell` im laufenden Hauptprozess; nach diesem Ticket geht das über die Fakes im Treiber (Ticket testing/15).

## Abnahmekriterien

- [x] Die genannten Aufrufer importieren `electron` nicht mehr für Dialoge, Shell und Zwischenablage; die Liste der Ausnahmen aus Ticket 31 ist kürzer.
- [x] Die Fälle in E2E, die Dialoge und Shell ersetzen, gehen über Fakes der Ports.
- [x] `npm run test:e2e` grün.
- [x] `npm run check` grün.

## Comments

Umsetzung (47):

- Ports `ports/host-dialog.ts`, `host-shell.ts`, `host-clipboard.ts`; Adapter in `adapters/electron/` (`dialog.ts`, `shell.ts`, `clipboard.ts`) mit Tests. `host-parts.ts` reicht sie an `compose`, `compose` setzt sie über `provideSystemHost` (neu: `src/main/system-host.ts`, Muster wie `app-data.ts` und `providePages`). Die Aufrufer holen sie dort mit `dialogHost()`, `shellHost()`, `clipboardHost()`; `showNotice` und die Menü-Handler hätten sonst jeden Aufrufweg bis zum Zusammenbau gebraucht. `compose` zeigt den Startfehler mit `dialog.fatal`.
- `message-box.ts` entfällt. Aus `eslint-suppressions.json` fallen sechs Einträge: `message-box.ts`, `open-environment.ts`, `explorer/open-entry.ts`, `ipc/routes/app.ts`, `ipc/routes/clipboard.ts`, `ipc/routes/explorer.ts`; `tests/lint/grenzen.test.ts` führt sie als frei. `quit.ts`, `menu.ts`, `windows.ts` und `explorer/context-menu.ts` brauchen `electron` weiter für `app`, `Menu` und `BrowserWindow` (nicht Teil, siehe `MenuHost`, `WindowHost`).
- E2E: `tests/fakes/system-host.ts` legt Dialog- und Shell-Port als ersetzbare Kopien der echten Adapter unter `globalThis.__minimapHost` ab; beide Einstiege (`tests/e2e/main.ts`, `main-real.ts`) reichen sie an `compose`. `host.mockDialog` und `host.mockShell` ersetzen dort Methoden des Ports statt `electron.dialog` und `electron.shell`. Die Fälle rufen sie mit den Namen des Ports (`message`, `chooseFolder`, `openUrl`, `openPath`, `reveal`, `trash`) und lösen mit den Werten des Ports auf (Knopfnummer statt `{ response }`, Pfad oder `null` statt `{ canceled, filePaths }`, `null` statt `''` bei `openPath`). Namen und Prüfungen der Fälle sind unverändert. Die Zwischenablage bleibt im E2E die des Systems (`host.clipboard`), weil Fälle auch über Menürollen von Electron kopieren.

Abweichungen vom Entwurf:

- `ClipboardHost.readText()` und `readPaste()` liefern ein Promise: Electrons `clipboard` ist seit Version 45 asynchron, `readText(): string` ginge nur synchron und blockierend.
- `clipboard-paste.ts` ist nach `adapters/electron/clipboard-paste.ts` umgezogen und bekommt den Logger als Argument (`electronClipboard(logger)`): Adapter importieren nur `ports` und `shared` (boundaries-Regel), und der Kern liest Electrons `clipboard.read()`.
- `DialogHost.message` kennt kein `noLink`; der Electron-Adapter setzt es immer. Bisher setzten es nur der Absturz-Dialog und die Rückfrage vor einer `.bat`. Unter Windows zeigt damit auch die System-Rückfrage beim Beenden (nur ohne bereites Fenster) normale Knöpfe statt Befehlslinks; Meldungen ohne eigene Knöpfe ändern sich nicht.
- Zusätzlich angefasst: `ipc/routes/app.ts` (`openExternal` → `shellHost().openUrl`), `tests/e2e/main-real.ts` (der Fall in `real/start.e2e.mjs` ersetzt `message`), die Fälle in `tests/e2e/minimap.e2e.mjs`, `real/start.e2e.mjs`, `sprache/englisch.e2e.mjs` (nur Methodennamen und Rückgabewerte der Ersatzteile), `tests/unit/fake-system-host.ts` (neu), Unit-Tests der Aufrufer, `tests/lint/grenzen.test.ts` (der Electron-Adapter darf `BrowserWindow` nennen, um das Elternfenster eines Dialogs zu finden), `tests/lint/feste-texte.test.ts` (`provideSystemHost fehlt.`), `docs/electron-testing.md` (Zeile zu `host.mockDialog`).
- `tests/e2e/support/harness.mjs` ersetzt weiter `electron.dialog.showMessageBox` (Antwort beim Beenden, gesammelte Texte). Das greift, weil die Fakes ohne Ersatz den echten Adapter rufen; unverändert gelassen.

Offen: Kriterien 2 und 3 brauchen einen E2E-Lauf, den diese Session nicht ausführen durfte. Kriterium 2 ist umgesetzt (siehe oben), aber erst mit grünem E2E belegt. Zu beobachten: `minimap.e2e.mjs` mit `withDialogs` (Ordnerwahl, Absturz-Dialog, `.bat`-Rückfrage „fragt vor „Im Standardprogramm öffnen“ bei einer .bat …“), die Fälle mit `openUrl` (Leseansicht-Link, „fragt vor einem Link …“, Vorschau-Netzlink), Löschen ohne Papierkorb (`trash`), `real/start.e2e.mjs` „fragt beim Beenden mit laufender Session im Fenster …“ und `sprache/englisch.e2e.mjs` „schreibt deutsche Dateien …“.
- E2E (Koordination, 2026-12-08): `npm run test:e2e` auf `2abcfb4` grün, fake 98, real 3, sprache 1, englisch 1. Angenommen: `noLink` immer gesetzt (unter Windows schlichte Knöpfe auch im Rückfall der Beenden-Frage).
