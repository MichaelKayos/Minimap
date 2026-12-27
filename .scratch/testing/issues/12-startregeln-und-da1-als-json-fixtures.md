---
stage: verify
---
# 12: Startregeln und DA1 als JSON-Fixtures

**Früher:** `technik/62`

**What to build:** Die Fälle für den Start von `claude` (Umgebungsvariablen, Windows-Shims, Laufzeit über die Login-Shell) und für den DA1-Vorspann stehen als JSON-Tabellen (Eingabe, erwartete Ausgabe) neben den Tests. Vitest liest sie heute, ein Rust-Test später.

**Type:** task

**Status:** ready-for-agent

Bezug: [Review](../../../docs/review/tauri-readiness.md), Abschnitt C5. Plan: [Tauri-Bereitschaft](../../architecture/specs/tauri-readiness.md).

## Entwurf

- Aus den Tabellen in `adapters/platform/win32-launch.test.ts`, `darwin-runtime.test.ts`, `linux.test.ts` und `windows-pty-da1.test.ts` sowie den Fällen zu `claudeEnvironment` werden `fixtures/*.json` neben den Tests.
- Nur die Fälle, die reine Funktionen prüfen (Text hinein, Wert heraus). Tests mit Prozessen oder Dateisystem bleiben, wie sie sind.
- Keine Änderung an den geprüften Funktionen.

## Dateien

- `src/main/adapters/platform/*.test.ts` und neue `fixtures/*.json`
- `src/main/windows-pty-da1.test.ts`

## Risiken

- Ticket architecture/35 verschiebt `windows-pty-da1.*`; die Fixture-Datei zieht dann mit.

## Abnahmekriterien

- [x] Dieselben Fälle wie vorher laufen, jetzt aus den JSON-Dateien; die Zahl der Fälle je Datei steht unter „Comments“.
- [x] Die JSON-Dateien enthalten nur JSON-Werte (keine regulären Ausdrücke, keine Funktionen).
- [x] `npm run check` grün.

## Comments

- Fixtures neben den Tests: `src/main/adapters/platform/fixtures/claude-environment.json`, `darwin-runtime.json`, `linux-shell.json` und `src/main/fixtures/conpty-prologue.json` (zieht mit `windows-pty-da1.*` um, wenn Ticket architecture/35 sie verschiebt). Die erwarteten Werte wurden einmal mit den unveränderten Funktionen erzeugt und gegen die bisherigen Zusicherungen geprüft; die geprüften Funktionen sind unverändert.
- Zahl der Fälle je Datei (vorher → jetzt):
  - `claude-environment.json` (Tests in `win32.test.ts`, `claudeEnvironment`): 4 Tests mit 5 Aufrufen → 5 Fälle. Das eigene `GIT_ASKPASS` ohne VS Code war eine zweite Zusicherung im B11-Test und ist jetzt ein eigener Fall.
  - `darwin-runtime.json` (`parseClaudeRuntime`): 7 Fälle → 7 Fälle. Sechs davon prüften bisher mit `toMatchObject` nur `kind`, `reason` und teils `PATH`, jetzt mit `toEqual` den ganzen Wert (strenger, gleiche Fälle).
  - `linux-shell.json` (`linuxShellFor`): 5 Fälle → 5 Fälle. Das Skript steht als Name (`zsh`: `RESOLVE_SCRIPT`, `bash`: `BASH_RESOLVE_SCRIPT`), nicht als Text; `null` steht für eine unbekannte Login-Shell (`undefined`).
  - `conpty-prologue.json` (`conptyPrologue`): 7 Fälle → 7 Fälle; `expected: null` heißt „Ausgabe des Programms“ (`undefined`).
- Bleiben in TypeScript, weil sie keine Tabelle „Text hinein, Wert heraus“ sind: `RESOLVE_SCRIPT` enthält `whence -w`/`-p` (`darwin-runtime.test.ts`), `linuxFlavor` (feste Werte), die bash-Läufe und `createLinuxPlatform` in `linux.test.ts`.
- Abweichung vom „What to build“ (Nachtrag: Ticket testarchitektur/17): Die Windows-Shims (`win32-launch.test.ts`, `findClaudeLaunch`) bleiben unverändert. Sie legen Dateien an und lesen sie; `shimTarget` ist nicht exportiert und liest die Datei selbst. Der Entwurf schließt Tests mit Dateisystem aus und verbietet Änderungen an den geprüften Funktionen, darum hier keine JSON-Fixture. Für eine Rust-Implementierung müsste `shimTarget` (Text hinein, Ziel heraus) erst als reine Funktion herausgelöst werden, eigenes Ticket.
- `flock /tmp/minimap-check.lock npm run check` grün unter Linux: 377 Testdateien, 3815 Tests bestanden, 15 übersprungen (fallow nur berichtend). Unter Windows und macOS nicht lokal gelaufen.
