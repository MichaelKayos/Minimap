# 51: Pfade und App-Angaben an einer Stelle

**What to build:** Ein Modul `src/main/app-files.ts` liefert die Ordner der App (Nutzerdaten, Protokolle), Version, Paketstatus und Laufzeit. Es ersetzt 16 `app.getPath`-Aufrufe in 14 Dateien und die fünf eigenen Definitionen des Pfads von `settings.json`.

**Type:** task

**Status:** ready-for-agent

Bezug: [Review](../../../docs/review/tauri-readiness.md), Abschnitt B3. Plan: [Tauri-Bereitschaft](../specs/tauri-readiness.md).

## Entwurf

- `initAppFiles({ userData, logs, version, packaged, runtime })`, einmal in `compose.ts` aufgerufen, bevor das Protokoll startet.
- `appFile(name: string): string`, `logFolder(): string`, `appInfo(): { version: string; packaged: boolean; runtime: string }`, eine Konstante `SETTINGS_FILE`.
- `appFile` vor `initAppFiles` wirft.
- Aufrufer heute: `sidebar-width.ts:14`, `auto-save.ts:9`, `language.ts:13`, `workflow/preferences.ts:21`, `ipc/routes/setup.ts:29,63`, `ipc/routes/workflow.ts:29,31`, `ipc/routes/new-session.ts:22`, `open-environment.ts:24`, `window-state-store.ts:11`, `diagnostics.ts:13`, `sessions/index.ts:66`, `menu.ts:130`, `compose.ts:83,205`. `getVersion`: `diagnostics.ts:70`, `routes/setup.ts:64`, `menu.ts:98`. `isPackaged`: `windows.ts:126`, `menu.ts:137`. `process.versions.electron`: `menu.ts:98`.

## Dateien

- die genannten Dateien und ihre Tests (deren `vi.mock('electron')` für `getPath` entfällt, wo nichts anderes es braucht)
- `tests/e2e/main.ts`, `tests/e2e/main-real.ts`
- `eslint.config.js` (Regel)

## Risiken

- Ort der Nutzerdaten in E2E (`--user-data-dir` im Harness).
- Ticket 73 baut darauf den Speicher für `settings.json`.

## Abnahmekriterien

- [ ] `app.getPath`, `app.getVersion` und `app.isPackaged` kommen nur noch unter `src/main/app/**` vor; eine ESLint-Regel (`no-restricted-syntax`) erzwingt das, mit Test in `tests/lint/`.
- [ ] Der Dateiname `settings.json` ist an genau einer Stelle definiert.
- [ ] Unit-Test: `appFile` vor `initAppFiles` wirft.
- [ ] `npm run check` grün.

## Comments
