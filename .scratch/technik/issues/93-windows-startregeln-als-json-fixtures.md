# 93: Windows-Startregeln als JSON-Fixtures

**What to build:** Die Suche nach `claude` unter Windows (`findClaudeLaunch` in `src/main/adapters/platform/win32-launch.ts`) wird in eine reine Entscheidung und eine dünne Dateisystem-Schicht geteilt, damit ihre Regeln wie die übrigen Startregeln aus `technik/62` als sprachneutrale JSON-Tabelle (Eingabe → Erwartung) vorliegen. Eine spätere Rust-Umsetzung prüft sich dann gegen dieselben Fälle.

**Type:** task

**Blocked by:** 62

**Status:** ready-for-agent

Bezug: Nachtrag aus `technik/62` (dort unter Comments: Die Windows-Shims blieben als Dateisystem-Tests, weil `shimTarget` die Datei selbst liest und nicht exportiert ist). [Review](../../../docs/review/tauri-readiness.md), Abschnitt 3 C. Plan: [Tauri-Bereitschaft](../specs/tauri-readiness.md).

## Entwurf

- Rein, ohne `node:fs` und ohne die Pfadfunktionen des laufenden Systems (Windows-Regeln auch unter Linux und macOS prüfbar, wie heute in CI):
  - `shimTargetOf(text: string): string | undefined`: das Ziel, das eine `claude.cmd` mit `%*` aufruft (heute die Regex in `shimTarget`, letzter Treffer gewinnt), als relativer Pfad mit `\`.
  - `searchFoldersOf(pathValue, home)`: die Ordner aus dem PATH (Anführungszeichen weg, relative weg, `home\.local\bin` zuletzt), mit Windows-Trenner `;`.
  - `chooseLaunch(folders, lookup)`: die Reihenfolge `claude.exe` vor `claude.cmd` je Ordner, `.exe`-Ziel direkt, `.js`/`.cjs`/`.mjs`-Ziel über `node.exe` neben der Batch-Datei, sonst aus dem PATH. `lookup` beantwortet „ist Datei?“ und „Inhalt der Batch-Datei“ aus Daten.
- `findClaudeLaunch(pathValue, home)` bleibt die öffentliche Funktion mit gleicher Signatur und gleichem Ergebnis; sie verbindet die reinen Teile mit `statSync` und `readFileSync`.
- Wohin die reinen Teile kommen (`src/shared/` oder neben den Adapter), richtet sich nach dem, was `technik/62` für die übrigen Startregeln gewählt hat (`src/main/adapters/platform/fixtures/`); gleich halten.
- Fixtures: `win32-launch.json` mit Fällen für Shim-Texte (npm-Shim, Shim mit mehreren Zielen, ohne `%*`, mit `%~dp0` und `%dp0%`), PATH-Zerlegung (Anführungszeichen, relative Einträge, leere Einträge) und Auswahl (exe vor cmd, kaputter Shim wird übersprungen, `node.exe` daneben vor PATH, kein Treffer).

## Dateien

- `src/main/adapters/platform/win32-launch.ts`
- `src/main/adapters/platform/win32-launch.test.ts` (die bestehenden Dateisystem-Fälle bleiben als Verbindungstest, die Regelfälle wandern in die Tabelle)
- neu `src/main/adapters/platform/fixtures/win32-launch.json`

## Risiken

- Verhalten darf sich nicht ändern, auch nicht bei unlesbaren Einträgen (heute: weiter suchen) und bei `\` als Trenner unter macOS und Linux in CI.
- Die Tabelle muss Windows-Pfade als Text tragen; `join` des laufenden Systems darf in den reinen Teilen nicht vorkommen.

## Abnahmekriterien

- [ ] `shimTargetOf`, die PATH-Zerlegung und die Auswahl sind rein und werden aus `win32-launch.json` geprüft; Zahl der Regelfälle unter Comments (mindestens so viele wie die bisherigen Zusicherungen).
- [ ] `findClaudeLaunch` liefert für die bestehenden Dateisystem-Fälle dasselbe wie vorher.
- [ ] `npm run check` grün (läuft in CI auch unter macOS).
- [ ] Unter Windows startet die App `claude` über einen npm-Shim und über `claude.exe` wie vorher (von Hand oder E2E unter Windows; sonst offen lassen mit Hinweis).

## Comments
