# 03: Startprüfungen und `--check`

**What to build:** Vor dem ersten Abholen prüft `minimap autopilot` Git, Claude, Vertrauen, Upstream und Sperre und endet bei einem Fehler mit Grund als Wort und eigenem Exitcode; `--check` prüft nur.

**Type:** task

**Blocked by:** 02

**Status:** ready-for-agent

Plan: [always-on-agents/specs/rechneruebergreifend.md](../../always-on-agents/specs/rechneruebergreifend.md), Q102.

## Abnahmekriterien

- [ ] Prüfungen: Mindestversion von Git, `claude` gefunden und angemeldet, Ordner vertraut (always-on-agents/11), Upstream des ausgecheckten Branches erreichbar, Sperre frei.
  - Prüfung: standard · Unit-Tests je Grund mit Fakes · manual
- [ ] Je Grund ein Wort in beiden Katalogen und ein fester Exitcode, dokumentiert.
  - Prüfung: standard · Tabelle in der Anleitung · manual

## Comments

2026-12-19: Übergabe an den Autopilot.
