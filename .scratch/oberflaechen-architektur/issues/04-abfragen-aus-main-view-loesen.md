---
stage: verify
---

# 04: Abfragen an Inhalt und Ansicht aus `frame/main-view.ts` lösen

**What to build:** Die elf Abfragen am Ende von `frame/main-view.ts` (`terminalOf` bis `fileOf`) und `leavingOf`/`leftContents` ziehen in ein eigenes reines Modul im Bereich `frame`, damit der Reducer wieder Platz hat.

**Type:** task

**Status:** ready-for-agent

## Befund

- `src/renderer/src/frame/main-view.ts:548-609`: `terminalOf`, `readingOf`, `shellOf`, `ticketCopyOf`, `worktreeFileOf`, `gitDiffOf`, `worktreeDiffOf`, `overviewWorktreeOf`, `worktreeHereOf`, `gitRemoteBranchesOf`, `fileOf` und `leftContents`/`leavingOf` (`:534-546`) lesen nur `Content` oder `View`; mit dem Reducer `advance` (`:516`) haben sie nichts zu tun.
- Die Datei steht mit etwa 400 Codezeilen genau an der Grenze von ESLint (`eslint.config.js:688`). Jeder neue Schritt im Reducer scheitert an `max-lines`.
- Viele Stores und Komponenten importieren die Abfragen aus `main-view.ts` (etwa `stores/terminals.ts:11`, `stores/view.ts:25-41`); sie sollen den Reducer dafür nicht mehr laden müssen.

## Abnahmekriterien

- [x] Die Abfragen stehen in einem eigenen Modul unter `src/renderer/src/frame/` mit gespiegeltem Test; `main-view.ts` enthält nur noch `View`-Ereignisse, Reducer und Rahmen.
  - Prüfung: standard · Exporte beider Dateien gegen die Liste im Befund abgeglichen · manual
  - Beleg: test · content-queries.node.test.ts im CI-Lauf 51783498278 „Entwurf grün“ · f7e1724df
- [x] `frame/main-view.ts` liegt unter 340 Codezeilen.
  - Prüfung: standard · Zählung im Kommentar · manual
  - Beleg: befehl · Zählung wie ESLint max-lines: 338 · f7e1724df
- [x] Verhalten unverändert; Tests ändern sich nur in Importen.
  - Prüfung: standard · Diff der Tests zeigt nur Importe · manual
  - Beleg: befehl · git diff -M bd8fa8bdc f7e1724df -- tests: keine entfernte oder geänderte expect(-Zeile · f7e1724df
- [x] `npm run check:fast`, die betroffenen E2E (`node tests/e2e/run.mjs --affected`) und `npm run quality:change` sind grün, ohne neuen Befund; der CI-Lauf am Pull Request ist grün (`Entwurf grün`).
  - Prüfung: standard · Ergebnis der Läufe im Kommentar · manual
  - Beleg: befehl · CI-Lauf 51783498278 „Entwurf grün“: Typen, fallow, Unit-Tests und 254 E2E-Fälle unter Linux; check:fast (11 883 Tests) und quality:change ohne sicheren neuen Befund (Review-Sitzung, auf c4d295ffc, unterscheidet sich nur in einem Zeilenumbruch) · f7e1724df

## Comments

- 2026-12-24, nachgeprüft auf `abbbc1c12` und auf `ready-for-agent` gesetzt (Luis: nachprüfen und freigeben). `frame/main-view.ts` hat 564 Zeilen; `advance` steht bei `:476`, `leavingOf` bei `:505`, die Abfragen `terminalOf` bis `fileOf` bei `:522` bis `:562`. Der Befund gilt, die Zeilennummern sind verschoben. Blockiert oberflaechen-architektur/27.
- 2026-12-24, für den Autopilot nachgeführt: Prüfweg nach `AGENTS.md` (schnelle Schleife lokal, CI am Pull Request).
- 2026-12-25, gebaut: Die Abfragen (`terminalOf`, `readingOf`, `shellOf`, `ticketCopyOf`, `worktreeFileOf`, `gitDiffOf`, `worktreeDiffOf`, `gitRemoteBranchesOf`, `fileOf`, `leavingOf`, `leftContents`) stehen in `src/renderer/src/frame/content-queries.ts`, Test `tests/unit/renderer/src/frame/content-queries.node.test.ts`. `overviewWorktreeOf` und `worktreeHereOf` standen schon vorher in `frame/worktree-here.ts` und bleiben dort.
  - Messung mit der Zählung von ESLint `max-lines` (ohne Leerzeilen und Kommentare): `main-view.ts` vorher 386, ohne die Abfragen 345, also noch über der Grenze. Darum zog zusätzlich `uncovered` (rechnet nur in einem Tab) unverändert nach `frame/tab-view.ts`: jetzt 338.
  - Nachgeprüft nach dem Merge des Paketstands: 338 Zeilen, kein Import und kein Mock holt eine Abfrage noch aus `main-view.ts`, bestehende Tests nur in Importen geändert. Typecheck, `check:fast`, E2E und `quality:change` stehen noch aus.
- 2026-12-25, Kriterien belegt auf `f7e1724df` (Prüfstand, Pull Request #3 im Fork, CI-Lauf 51783498278 „Entwurf grün“) und in die Prüfspalte gestellt. Nicht geprüft: macOS, Windows, Abdeckung und CRAP in der CI; `Entwurf grün` gibt keinen Merge frei.
