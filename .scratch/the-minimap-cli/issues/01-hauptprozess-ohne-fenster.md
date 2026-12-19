# 01: Hauptprozess ohne Fenster

**What to build:** Ein Einstieg startet den Hauptprozess von Minimap für einen Ordner ohne Fenster, mit Wächter des Autopilots, und hält den Ordner per Sperre für genau einen Prozess.

**Type:** task

**Status:** ready-for-agent

Plan: [always-on-agents/specs/rechneruebergreifend.md](../../always-on-agents/specs/rechneruebergreifend.md), Q91; ADR 0030.

## Abnahmekriterien

- [ ] Zweiter Einstieg unter `src/main/app/` ohne `BrowserWindow`; Wächter, Board-Lesen, Worktrees, Verlauf und Statusabfrage wie mit Fenster; Reservierung und `no-window` über eine Verbindung ohne Fenster nach ADR 0024.
  - Prüfung: review · Integrationstest startet den Einstieg gegen ein Temp-Repo mit Fake-Claude · manual
- [ ] Unter Linux ohne Display lauffähig.
  - Prüfung: review · CI-Job unter Linux ohne Display startet den Einstieg · manual
- [ ] Sperrdatei je Ordner im Benutzerdatenordner; zweiter Prozess oder App mit eingeschaltetem Autopilot desselben Ordners: Ablehnung mit Grund; verwaiste Sperre eines beendeten Prozesses wird erkannt.
  - Prüfung: review · Unit-Tests der Sperre, Versuch mit zwei Prozessen · manual
- [ ] Ruhender Speicherbedarf ohne Sessions gemessen und im Ticket vermerkt.
  - Prüfung: standard · Messung unter Windows und Linux · manual

## Comments

**Manuelle Prüfung nach dem Bau (Person, Q115):** auf einem Linux-Rechner ohne Display einmal starten.

2026-12-19: Übergabe an den Autopilot.
