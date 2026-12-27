---
stage: verify
---

# 49: Eine Quelle für Version und Hilfe der Programme

**What to build:** Version und Hilfe kommen auf allen Wegen aus dem Zwischenspeicher der Programmsuche (Dateistand und Abweichungen als Schlüssel) statt aus fünf eigenen Proben.

**Type:** task

**Blocked by:** 48

**Status:** ready-for-agent

Aus der Architekturprüfung vom 2026-12-23 (Befund durch Lesen, vor der Änderung ein roter Test).

## Einstiegspunkte (Stand 2c058952d)

- `src/main/cli-calls/programs.ts:139-179` (Vorbild), `src/main/cli-calls/index.ts:83-119`, `src/main/adapters/codex/call.ts:31-59`, `codex/process.ts:105-115`, `gemini-provider/cli.ts:155-193`, `claude-native/protocol.ts:43-91`.
- Die Erkennung „ist das eine Hilfe“ steht dreimal, die Mindestversion von Codex zweimal.

## Abnahmekriterien

- [x] Bei unverändertem Programm startet eine zweite Nachricht im Claude-Chat kein `--version` und kein `--help` mehr; die Anmeldung wird weiter je Start geprüft.
  - Beleg: test · claude-native/probe-once.test.ts · 8937986f4
  - Prüfung: standard · Unit-Test zählt Prozesse · manual
- [x] Ein ausgetauschtes Programm oder geänderte Abweichungen der Probe fragen neu.
  - Beleg: test · cli-calls/programs.test.ts · 8937986f4
  - Prüfung: standard · Unit-Test · manual
- [x] Eine Stelle erkennt Hilfe, eine nennt die Mindestversion; eine gescheiterte Probe wird nicht gemerkt.
  - Beleg: test · programs.test.ts; programRelease und CLI_PROVIDERS in providers.ts · 8937986f4
  - Prüfung: standard · Unit-Test, Suche im Code · manual

## Comments

- 2026-12-23 (Übergabe zur Prüfung): gebaut in 99d80db00, 29fbf3c01. Prüfung auf 8937986f4: CI grün (Lauf 51422134875); lokal `npm run check:push` und `npm run quality:change -- --base 0a9df5e24` grün, Lint-Regeln 1160 bestanden. E2E nur in der CI (Linux, betroffene Specs), nicht lokal. Abgehakt 3 von 3; Spalte auf Prüfung (`verify`) gesetzt, Status unverändert.
  - Gemerkte Antworten gelten höchstens 5 Minuten, weil ein Umschalter (Volta, asdf, mise) hinter gleicher Datei ein anderes Programm startet; mit einem echten Umschalter nicht geprüft. Die Mindestversion des Chats von Claude bleibt eine eigene Konstante. Der Startvermerk im Protokoll fragt `claude --version` weiter selbst (`docs/howto/agent-provider.md`).
