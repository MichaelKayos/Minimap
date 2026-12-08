# 84: Dialog-, Shell- und Zwischenablage-Host

**What to build:** Drei Ports mit JSON-Signaturen für das, was der Hauptprozess vom System braucht: Meldungen und Ordnerwahl, Öffnen und Papierkorb, Zwischenablage. Die Electron-Adapter liegen unter `src/main/adapters/electron/` und werden über `host-parts.ts` hineingereicht; E2E übergibt Fakes statt Electron zu ersetzen.

**Type:** task

**Blocked by:** 75, 83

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

- E2E ersetzt heute `dialog` und `shell` im laufenden Hauptprozess; nach diesem Ticket geht das über die Fakes im Treiber (Ticket 83).

## Abnahmekriterien

- [ ] Die genannten Aufrufer importieren `electron` nicht mehr für Dialoge, Shell und Zwischenablage; die Liste der Ausnahmen aus Ticket 65 ist kürzer.
- [ ] Die Fälle in E2E, die Dialoge und Shell ersetzen, gehen über Fakes der Ports.
- [ ] `npm run test:e2e` grün.
- [ ] `npm run check` grün.

## Comments
