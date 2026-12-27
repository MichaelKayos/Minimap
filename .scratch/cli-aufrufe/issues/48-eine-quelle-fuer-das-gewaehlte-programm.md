---
stage: verify
---

# 48: Eine Quelle für das gewählte Programm

**What to build:** Der gewählte Pfad steht nur in der Programmsuche. `AgentPrograms.find` ist eine reine Abfrage; jeder Start fragt `locate`. Die Autopilot-Prüfung beachtet die Wahl und löscht sie nicht mehr.

**Type:** bug

**Blocked by:** 45

**Status:** ready-for-agent

Aus der Architekturprüfung vom 2026-12-23 (Befund durch Lesen, vor der Änderung ein roter Test).

## Einstiegspunkte (Stand 2c058952d)

- `src/main/adapters/platform/unix.ts:129-153`, `win32.ts:267-294`: `chosen` als zweite Ablage, gesetzt durch `locateClaude`.
- `src/main/cli-calls/programs.ts:108-135`; `src/main/app/autopilot-check.ts:24` ruft `find('claude')` ohne Pfad.
- `src/main/app/provider-registry.ts:268-272`, `src/main/app/headless.ts:70-72`.

## Abnahmekriterien

- [x] Die Autopilot-Prüfung prüft den gewählten Pfad; danach startet Claude weiter mit ihm.
  - Beleg: test · claude-start-wiring.test.ts · 8937986f4
  - Prüfung: standard · Unit-Test, vorher rot · manual
- [x] Ein gewähltes Programm, das die Prüfung nicht besteht, startet auf keinem Weg ersatzweise ein anderes; der Grund ist `program-missing` oder `program-incompatible`.
  - Beleg: test · chosen-program.test.ts, prepare.test.ts · 8937986f4
  - Prüfung: standard · Unit-Test für Terminal, Chat, Turn und Quota · manual
- [x] Ein Start vor der ersten Prüfung der App nimmt den gewählten Pfad.
  - Beleg: test · claude-start-wiring.test.ts · 8937986f4
  - Prüfung: standard · Unit-Test · manual
- [x] Alias und Funktion der Login-Shell nach ADR 0007 gehen weiter; die Login-Shell läuft nicht je Start.
  - Beleg: test · platform/darwin.test.ts, unix-launch.test.ts (Login-Shell als Attrappe) · 8937986f4
  - Prüfung: standard · bestehende Tests, Unit-Test zählt die Aufrufe · manual

## Comments

- 2026-12-23 (Übergabe zur Prüfung): gebaut in dc1272b78, 69594211f, 29fbf3c01. Prüfung auf 8937986f4: CI grün (Lauf 51422134875); lokal `npm run check:push` und `npm run quality:change -- --base 0a9df5e24` grün, Lint-Regeln 1160 bestanden. E2E nur in der CI (Linux, betroffene Specs), nicht lokal. Abgehakt 4 von 4; Spalte auf Prüfung (`verify`) gesetzt, Status unverändert.
  - Ein gewähltes Programm, das auf seine Probe nicht antwortet, bleibt gewählt und wird gestartet; ein anderes startet nie ersatzweise. Es auszuwählen lehnen die Einstellungen mit „Antwortet nicht“ ab. macOS und Linux suchen Claude neu, wenn es zuletzt fehlte oder seine Datei weg ist, nur mit Attrappen geprüft.
