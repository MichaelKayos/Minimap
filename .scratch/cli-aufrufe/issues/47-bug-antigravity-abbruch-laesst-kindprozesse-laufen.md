---
stage: verify
---

# 47: Bug: Abbruch eines Antigravity-Turns lässt Kindprozesse laufen

**What to build:** Claude und Antigravity teilen einen Läufer für Print-Turns. Abbruch und Zeitlimit beenden den ganzen Prozessbaum; ist das Ende nicht bestätigt, heißt der Grund `unclear`.

**Type:** bug

**Status:** ready-for-agent

Aus der Architekturprüfung vom 2026-12-23 (Befund durch Lesen, vor der Änderung ein roter Test).

## Einstiegspunkte (Stand 2c058952d)

- `src/main/adapters/gemini-provider/turns.ts:81-191`: `terminateChild` trifft nur das direkte Kind; `printOutput` macht aus `unclear` ein `failed`.
- `src/main/adapters/platform/claude-print-process.ts:55-85,142-223`: Läufer mit Gruppe, `taskkill` und Bestätigung.

## Abnahmekriterien

- [x] Abbruch und Zeitlimit beenden auch Kindprozesse von `agy`, unter Windows und Unix.
  - Beleg: test · gemini-provider/turn-process.test.ts mit echtem Prozessbaum, platform/print-tree.test.ts (Unix-Zweig mit Attrappe) · 8937986f4
  - Prüfung: standard · Test mit echtem Kindprozess, vorher rot · manual
- [x] Ein nicht bestätigtes Ende kommt als `unclear` bis zum Turn.
  - Beleg: test · turn-process.test.ts, print-tree.test.ts · 8937986f4
  - Prüfung: standard · Unit-Test · manual
- [x] Ein Läufer für beide Anbieter; Umgebung und Eingabe sind Parameter, die Umgebungsliste von Claude und der Windows-Worker bleiben.
  - Beleg: test · turn-process.test.ts; runPrint in claude-print-process.ts für beide Anbieter · 8937986f4
  - Prüfung: standard · bestehende Tests des Claude-Läufers ohne geänderte Erwartung grün · manual

## Comments

- 2026-12-23 (Übergabe zur Prüfung): gebaut in 1015e79f4. Prüfung auf 8937986f4: CI grün (Lauf 51422134875); lokal `npm run check:push` und `npm run quality:change -- --base 0a9df5e24` grün, Lint-Regeln 1160 bestanden. E2E nur in der CI (Linux, betroffene Specs), nicht lokal. Abgehakt 3 von 3; Spalte auf Prüfung (`verify`) gesetzt, Status unverändert.
  - `agy` bekommt unter Unix sofort SIGKILL. macOS ist nicht geprüft.
