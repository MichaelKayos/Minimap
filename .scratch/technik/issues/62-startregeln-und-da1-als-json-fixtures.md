# 62: Startregeln und DA1 als JSON-Fixtures

**What to build:** Die Fälle für den Start von `claude` (Umgebungsvariablen, Windows-Shims, Laufzeit über die Login-Shell) und für den DA1-Vorspann stehen als JSON-Tabellen (Eingabe, erwartete Ausgabe) neben den Tests. Vitest liest sie heute, ein Rust-Test später.

**Type:** task

**Status:** ready-for-agent

Bezug: [Review](../../../docs/review/tauri-readiness.md), Abschnitt C5. Plan: [Tauri-Bereitschaft](../specs/tauri-readiness.md).

## Entwurf

- Aus den Tabellen in `adapters/platform/win32-launch.test.ts`, `darwin-runtime.test.ts`, `linux.test.ts` und `windows-pty-da1.test.ts` sowie den Fällen zu `claudeEnvironment` werden `fixtures/*.json` neben den Tests.
- Nur die Fälle, die reine Funktionen prüfen (Text hinein, Wert heraus). Tests mit Prozessen oder Dateisystem bleiben, wie sie sind.
- Keine Änderung an den geprüften Funktionen.

## Dateien

- `src/main/adapters/platform/*.test.ts` und neue `fixtures/*.json`
- `src/main/windows-pty-da1.test.ts`

## Risiken

- Ticket 69 verschiebt `windows-pty-da1.*`; die Fixture-Datei zieht dann mit.

## Abnahmekriterien

- [ ] Dieselben Fälle wie vorher laufen, jetzt aus den JSON-Dateien; die Zahl der Fälle je Datei steht unter „Comments“.
- [ ] Die JSON-Dateien enthalten nur JSON-Werte (keine regulären Ausdrücke, keine Funktionen).
- [ ] `npm run check` grün.

## Comments
