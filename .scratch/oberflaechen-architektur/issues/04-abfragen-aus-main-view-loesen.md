# 04: Abfragen an Inhalt und Ansicht aus `frame/main-view.ts` lösen

**What to build:** Die elf Abfragen am Ende von `frame/main-view.ts` (`terminalOf` bis `fileOf`) und `leavingOf`/`leftContents` ziehen in ein eigenes reines Modul im Bereich `frame`, damit der Reducer wieder Platz hat.

**Type:** task

**Status:** needs-triage

## Befund

- `src/renderer/src/frame/main-view.ts:548-609`: `terminalOf`, `readingOf`, `shellOf`, `ticketCopyOf`, `worktreeFileOf`, `gitDiffOf`, `worktreeDiffOf`, `overviewWorktreeOf`, `worktreeHereOf`, `gitRemoteBranchesOf`, `fileOf` und `leftContents`/`leavingOf` (`:534-546`) lesen nur `Content` oder `View`; mit dem Reducer `advance` (`:516`) haben sie nichts zu tun.
- Die Datei steht mit etwa 400 Codezeilen genau an der Grenze von ESLint (`eslint.config.js:688`). Jeder neue Schritt im Reducer scheitert an `max-lines`.
- Viele Stores und Komponenten importieren die Abfragen aus `main-view.ts` (etwa `stores/terminals.ts:11`, `stores/view.ts:25-41`); sie sollen den Reducer dafür nicht mehr laden müssen.

## Abnahmekriterien

- [ ] Die Abfragen stehen in einem eigenen Modul unter `src/renderer/src/frame/` mit gespiegeltem Test; `main-view.ts` enthält nur noch `View`-Ereignisse, Reducer und Rahmen.
  - Prüfung: standard · Exporte beider Dateien gegen die Liste im Befund abgeglichen · manual
- [ ] `frame/main-view.ts` liegt unter 340 Codezeilen.
  - Prüfung: standard · Zählung im Kommentar · manual
- [ ] Verhalten unverändert; Tests ändern sich nur in Importen.
  - Prüfung: standard · Diff der Tests zeigt nur Importe · manual
- [ ] `npm run check` ist grün; `npm run quality:change` meldet nichts Neues.
  - Prüfung: standard · Ergebnis der Läufe im Kommentar · manual

## Comments
