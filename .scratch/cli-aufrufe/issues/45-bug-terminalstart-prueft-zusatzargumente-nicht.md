---
stage: verify
---

# 45: Bug: Terminalstart prüft Zusatzargumente nicht gegen die Hilfe

**What to build:** Ein unbekanntes Zusatzargument auf `claude.terminal` wird vor dem Start mit `flag-unknown` abgelehnt, wie auf den anderen Wegen (Q9). Der Startdienst entsteht einmal mit den gespeicherten Abweichungen; die Hülle `withStoredOverrides` entfällt.

**Type:** bug

**Status:** ready-for-agent

Aus der Architekturprüfung vom 2026-12-23 (Befund durch Lesen, vor der Änderung ein roter Test).

## Einstiegspunkte (Stand 2c058952d)

- `src/main/cli-calls/index.ts:134-172`: `terminalHelp` der Hülle reicht an den inneren Dienst durch, der keine Abweichungen kennt; `terminal` nimmt `lastHelp` ohne `freshHelp`.
- `src/main/app/host-parts.ts:138,151`, `src/main/app/compose.ts:152`: zweistufiger Bau.
- `src/main/terminal/start-terminal.ts:55-58`; `tests/unit/main/cli-calls/terminal-help.test.ts` prüft nur den Dienst ohne Hülle.

## Abnahmekriterien

- [x] Über den echten Zusammenbau der App fragt der Terminalstart mit Zusatzargumenten einmal `claude --help` und lehnt ein unbekanntes ab; ohne Zusatzargumente startet er ohne Warten.
  - Beleg: test · claude-start-wiring.test.ts: über den Zusammenbau der App eine Hilfeabfrage, unbekannt → flag-unknown, ohne Zusatzargumente keine Abfrage · 8937986f4
  - Prüfung: standard · Unit-Test über den Zusammenbau, vorher rot · manual
- [x] Die Hilfe für das Terminal nutzt die gespeicherten Abweichungen von `claude.probe` (Q29) und gilt nur, solange sie frisch ist.
  - Beleg: test · claude-start-wiring.test.ts, programs.test.ts: Hilfe mit den Abweichungen von claude.probe, neu bei anderem Dateistand und nach 5 Minuten · 8937986f4
  - Prüfung: standard · Unit-Test · manual
- [x] `withStoredOverrides` ist entfernt; es gibt eine Zusammenführung der Abweichungen.
  - Beleg: befehl · git grep withStoredOverrides -- src ohne Treffer; Abweichungen liest nur prepare.ts · 8937986f4
  - Prüfung: standard · Suche im Code, Typprüfung · manual

## Comments

- 2026-12-23 (Übergabe zur Prüfung): gebaut in e2f7946a3; seit 52 macht das `src/main/cli-calls/prepare.ts`. Prüfung auf 8937986f4: CI grün (Lauf 51422134875); lokal `npm run check:push` und `npm run quality:change -- --base 0a9df5e24` grün, Lint-Regeln 1160 bestanden. E2E nur in der CI (Linux, betroffene Specs), nicht lokal. Abgehakt 3 von 3; Spalte auf Prüfung (`verify`) gesetzt, Status unverändert.
  - In der echten App unter Windows geprüft (Stand 3bfbda1fe): Ein erfundenes Zusatzargument auf `claude.terminal` steht als „unbekannt“, der Start endet mit „Session konnte nicht gestartet werden: Flag unbekannt“, und es startet kein Claude.
