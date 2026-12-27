# 17: Windows-Startregeln als JSON-Fixtures

**Früher:** `testing/19`, davor `technik/93`

**What to build:** Die Suche nach `claude` unter Windows (`findClaudeLaunch` in `src/main/adapters/platform/win32-launch.ts`) wird in eine reine Entscheidung und eine dünne Dateisystem-Schicht geteilt, damit ihre Regeln wie die übrigen Startregeln aus `12` als sprachneutrale JSON-Tabelle (Eingabe → Erwartung) vorliegen. Eine spätere Rust-Umsetzung prüft sich dann gegen dieselben Fälle.

**Type:** task

**Blocked by:** testing/12

**Status:** ready-for-agent

Bezug: Nachtrag aus `12` (dort unter Comments: Die Windows-Shims blieben als Dateisystem-Tests, weil `shimTarget` die Datei selbst liest und nicht exportiert ist). [Review](../../../docs/review/tauri-readiness.md), Abschnitt 3 C. Plan: [Tauri-Bereitschaft](../../architecture/specs/tauri-readiness.md).

## Entwurf

- Rein, ohne `node:fs` und ohne die Pfadfunktionen des laufenden Systems (Windows-Regeln auch unter Linux und macOS prüfbar, wie heute in CI):
  - `shimTargetOf(text: string): string | undefined`: das Ziel, das eine `claude.cmd` mit `%*` aufruft (heute die Regex in `shimTarget`, letzter Treffer gewinnt), als relativer Pfad mit `\`.
  - `searchFoldersOf(pathValue, home)`: die Ordner aus dem PATH (Anführungszeichen weg, relative weg, `home\.local\bin` zuletzt), mit Windows-Trenner `;`.
  - `chooseLaunch(folders, lookup)`: die Reihenfolge `claude.exe` vor `claude.cmd` je Ordner, `.exe`-Ziel direkt, `.js`/`.cjs`/`.mjs`-Ziel über `node.exe` neben der Batch-Datei, sonst aus dem PATH. `lookup` beantwortet „ist Datei?“ und „Inhalt der Batch-Datei“ aus Daten.
- `findClaudeLaunch(pathValue, home)` bleibt die öffentliche Funktion mit gleicher Signatur und gleichem Ergebnis; sie verbindet die reinen Teile mit `statSync` und `readFileSync`.
- Wohin die reinen Teile kommen (`src/shared/` oder neben den Adapter), richtet sich nach dem, was `12` für die übrigen Startregeln gewählt hat (`src/main/adapters/platform/fixtures/`); gleich halten.
- Fixtures: `win32-launch.json` mit Fällen für Shim-Texte (npm-Shim, Shim mit mehreren Zielen, ohne `%*`, mit `%~dp0` und `%dp0%`), PATH-Zerlegung (Anführungszeichen, relative Einträge, leere Einträge) und Auswahl (exe vor cmd, kaputter Shim wird übersprungen, `node.exe` daneben vor PATH, kein Treffer).

## Dateien

- `src/main/adapters/platform/win32-launch.ts`
- `src/main/adapters/platform/win32-launch.test.ts` (die bestehenden Dateisystem-Fälle bleiben als Verbindungstest, die Regelfälle wandern in die Tabelle)
- neu `src/main/adapters/platform/fixtures/win32-launch.json`

## Risiken

- Verhalten darf sich nicht ändern, auch nicht bei unlesbaren Einträgen (heute: weiter suchen) und bei `\` als Trenner unter macOS und Linux in CI.
- Die Tabelle muss Windows-Pfade als Text tragen; `join` des laufenden Systems darf in den reinen Teilen nicht vorkommen.

## Abnahmekriterien

- [x] `shimTargetOf`, die PATH-Zerlegung und die Auswahl sind rein und werden aus `win32-launch.json` geprüft; Zahl der Regelfälle unter Comments (mindestens so viele wie die bisherigen Zusicherungen).
- [x] `findClaudeLaunch` liefert für die bestehenden Dateisystem-Fälle dasselbe wie vorher.
- [x] `npm run check` grün (läuft in CI auch unter macOS).
- [ ] Unter Windows startet die App `claude` über einen npm-Shim und über `claude.exe` wie vorher (von Hand oder E2E unter Windows; sonst offen lassen mit Hinweis).

## Comments

- Umsetzung: `shimTargetOf`, `searchFoldersOf` und `chooseLaunch` stehen in `win32-launch.ts` neben `findClaudeLaunch`, ohne `node:path` und `node:fs` (die Datei bleibt für die Mess-Skripte ladbar). `chooseLaunch` fragt über `lookup` (`isFile`, `readText`) nach Daten; `findClaudeLaunch` verbindet sie mit `statSync` und `readFileSync` und reicht `delimiter` und `sep` des Systems durch (Vorgabe der reinen Teile: `;` und `\`), damit die Dateisystem-Fälle auch unter Linux und macOS laufen. Tabelle: `src/main/adapters/platform/fixtures/win32-launch.json`, Test: `tests/unit/main/adapters/platform/win32-launch.test.ts`.
- Zahl der Regelfälle: vorher 6 Dateisystem-Tests (mit 9 Zusicherungen) → jetzt 31 Tabellenfälle (7 `shimTargetOf`, 9 `searchFoldersOf`, 15 `chooseLaunch`) plus die 6 Dateisystem-Tests unverändert als Verbindungstest (37 Tests in der Datei).
- Abweichungen: (1) Die reinen Teile setzen Pfade selbst mit dem Trenner zusammen (Trenner am Ende des Ordners wird ersetzt) statt mit `join`; `join` hätte zusätzlich `..` und `.` aufgelöst, was in einem Shim von npm nicht vorkommt. (2) „Absolut“ ist jetzt ein Muster (`C:\`, `\\server`, `\`, `/` am Anfang), nicht `isAbsolute` des Systems; unter Windows gleich, unter Linux und macOS gilt zusätzlich `C:\…` als absolut. (3) Ein leerer Benutzerordner lässt `.local\bin` weg, wie vorher (dort ergab `join` einen relativen Pfad, der herausfiel). (4) `findClaudeLaunch` prüft `claude.cmd` jetzt über `isFile` und liest sie dann über `readText`; das Verhalten bei unlesbaren Einträgen (weiter suchen) ist unverändert und als Fall in der Tabelle.
- Offen: Das letzte Kriterium (Start unter Windows über npm-Shim und `claude.exe`) ist nicht geprüft, es gab keine Windows-Maschine. Darum kein `stage` gesetzt.
- `flock /tmp/minimap-check.lock npm run check` unter Linux: 397 Testdateien, 4202 Tests bestanden, 15 übersprungen (fallow nur berichtend). Ein früherer Lauf scheiterte an einem einzelnen, fremden Test, der Wiederholungslauf war grün. Nach dem letzten Edit (`LaunchLookup` nicht mehr exportiert) lief er erneut grün.
- 108 (Review, 2026-12-08): Umsetzung (`983494c`) ist im Stand von `fund/technik-108` vorhanden. Kein `stage` gesetzt, richtig: das Kriterium zum Start unter Windows (npm-Shim und `claude.exe`) ist offen. Status bleibt `ready-for-agent`.
