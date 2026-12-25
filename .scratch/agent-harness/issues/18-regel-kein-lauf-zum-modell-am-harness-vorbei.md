# 18: Regel: Kein Lauf zum Modell am Harness vorbei

**What to build:** Eine Lint-Regel oder ein Grenztest stellt sicher, dass außerhalb des Harness kein Modul einen Adapter zu einem Modell ruft.

**Type:** task

**Blocked by:** 13, 14

**Status:** ready-for-agent

Plan: [Zielarchitektur](../../architecture/specs/zielarchitektur.md) · Schritt 6 · Entscheidungen 72

**Anforderungen:** A6

## Abnahmekriterien

- [ ] Importiert ein Modul außerhalb des Harness `CliCalls`, einen nativen Adapter oder `OllamaApi` für einen Lauf zum Modell, scheitert die Prüfung.
  - Prüfung: standard · Regeltest unter `tests/lint/` mit gutem und schlechtem Fall · manual
- [ ] Terminal-Sessions und CLI-Sessions im Hintergrund sind als Ausnahme benannt (A8, E72).
  - Prüfung: review · Liste in der Regel mit Verweis · manual
- [ ] `docs/architecture.md` nennt die Regel in der Tabelle der Prüfer.
  - Prüfung: standard · Zeile in der Tabelle · manual

## Comments
