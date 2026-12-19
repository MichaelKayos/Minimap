# 06: App zeigt Autopilot ohne Fenster

**What to build:** Hält ein `minimap autopilot`-Prozess einen Ordner, zeigt die App mit Fenster dessen Autopilot als „läuft ohne Fenster“ und schaltet ihn dort nicht ein.

**Type:** task

**Blocked by:** 01

**Status:** ready-for-agent

Plan: [always-on-agents/specs/rechneruebergreifend.md](../../always-on-agents/specs/rechneruebergreifend.md), Q91; ADR 0030. Abgespalten aus 01 (Größe).

## Abnahmekriterien

- [ ] Knopf und Dialog „Autopilot“ zeigen bei gehaltener Sperre „läuft ohne Fenster“; Einschalten ist aus, Wort in beiden Katalogen.
  - Prüfung: standard · Komponententests · studio
- [ ] Endet der Prozess ohne Fenster, gilt der Ordner wieder als frei.
  - Prüfung: standard · Unit-Test mit Fake-Sperre · manual

## Comments

2026-12-19: Übergabe an den Autopilot.
