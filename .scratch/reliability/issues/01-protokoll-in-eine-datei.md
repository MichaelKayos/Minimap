# 01: Protokoll in eine Datei (Arbeitspaket 0.5)

**Früher:** `technik/10`, davor `architektur/06`

**What to build:** Ein Interface `Logger` mit Ausgabe nach `app.getPath('logs')`, dazu Handler für `unhandledRejection` und `uncaughtException`. Heute landen Fehler in `console.error`, und eine gepackte App unter Windows hat keine Konsole (Befund A10 im [Review](../../../docs/review/review.md)). Wie bisher kommen keine Inhalte aus Transkripten oder Prozess-Dateien ins Protokoll. Bezug: [Plan](../../../docs/review/spec.md), Phase 0, Arbeitspaket 0.5.

**Blocked by:** None (can start immediately)

**Status:** resolved

- [x] Fehler des Hauptprozesses gehen über `Logger` in eine Datei unter `app.getPath('logs')`
- [x] `unhandledRejection` und `uncaughtException` werden protokolliert
- [x] Das Protokoll enthält keine Inhalte aus Transkripten oder Prozess-Dateien
- [x] Eine gepackte App unter Windows hinterlässt nach einem Fehler eine lesbare Protokolldatei

## Comments

- Auf dem Branch `codex/windows-diagnostics` gibt es schon `src/main/diagnostics.ts`. Vor dem Bauen prüfen, was davon im `Logger` aufgeht.
- **Umgesetzt (3. Dezember 2026).** Neu `src/main/logger.ts`: Interface `Logger`, `logError(operation, error)`, `logToFolder`, `logUncaught`. Je Fehler eine JSON-Zeile in `main.log` (Zeit, Vorgang, Art, Meldung höchstens 1000 Zeichen, acht Aufrufstellen); ab 1 MiB wird die Datei zu `main.previous.log`. Synchron geschrieben, damit die Zeile auch kurz vor einem Absturz ankommt. Weiter auch auf der Konsole wie bisher. `index.ts` schaltet die Datei vor allem anderen ein.
- **Aufgegangen:** `logDiagnosticError` und `errors.jsonl` im Diagnoseordner. Alle 16 `console.error` des Hauptprozesses gehen jetzt über `logError`; in `sessions/index.ts` stand derselbe Fehler bisher zweimal da. README nennt den neuen Ort. Die fünf `console.error` der Oberfläche bleiben, das Ticket betrifft den Hauptprozess.
- **Entscheidung Ausnahmen:** `uncaughtExceptionMonitor` statt `uncaughtException`, weil ein eigener Handler Electron den Fehlerdialog nähme (Regel 1: Verhalten bleibt). Für `unhandledRejection` geprüft: Electron 45 läuft ohne Handler nach einer unbehandelten Ablehnung weiter und gibt nur eine Warnung aus; der Handler ändert daran nichts.
- **Inhalte:** Meldungen von `SyntaxError` fallen weg, weil V8 bei JSON-Fehlern Teile des gelesenen Texts in die Meldung schreibt (Test mit „geheimer Inhalt aus dem Transkript“). Andere Meldungen bleiben wie bisher auf der Konsole; sie nennen Pfade, keine Inhalte. Eine vollständige Garantie für jede denkbare Fehlermeldung gibt das nicht.
- **Geprüft:** `logger.test.ts` (10 Fälle, der JSON-Schutz wurde rot, als er fehlte). Neuer E2E-Fall „schreibt Fehler des Hauptprozesses ins Protokoll“ grün (E2E-Profil schreibt nach `profile/logs`). Gepackte App (`npm run build:win`, `dist/win-unpacked/Minimap.exe --inspect`): Über den Inspector eine unbehandelte Ablehnung im Hauptprozess ausgelöst, danach stand in `%APPDATA%\Minimap\logs\main.log` eine lesbare Zeile; Probezeile danach gelöscht. Einen echten Fehler aus dem Alltag hat die gepackte App dabei nicht erzeugt.
- `npm run typecheck` und `npm run lint` grün. `npm test`: 420 bestanden, 11 übersprungen; `file-list.test.ts` scheitert wie zuvor an `EPERM: symlink`. `npm run test:e2e`: 49 bestanden, 1 rot, „speichert eine Diagnoseaufzeichnung …“, wie schon vor diesem Branch.
