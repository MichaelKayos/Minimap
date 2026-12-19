# 04: `minimap autopilot status`

**What to build:** `minimap autopilot status <Ordner>` zeigt Schalter, Sperre und die letzten Läufe des Ordners aus `autopilot-runs.json`, ohne Verbindung zur App.

**Type:** task

**Blocked by:** 02

**Status:** ready-for-agent

Plan: [always-on-agents/specs/rechneruebergreifend.md](../../always-on-agents/specs/rechneruebergreifend.md), Q92.

## Abnahmekriterien

- [ ] Liest Einstellungen, Sperre und Verlauf mit den vorhandenen Schemas; Ausgabe als Text oder `--json`.
  - Prüfung: standard · Unit-Tests mit Beispieldateien unter `fixtures/` · manual
- [ ] Ohne Datei oder bei ungültiger Datei: leerer Stand, Exitcode 0.
  - Prüfung: standard · Unit-Test · manual

## Comments

2026-12-19: Übergabe an den Autopilot.
