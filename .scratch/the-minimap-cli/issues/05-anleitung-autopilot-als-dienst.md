# 05: Anleitung: Autopilot als Dienst

**What to build:** Eine Anleitung unter `docs/howto/` zeigt, wie ein Rechner `minimap autopilot` beim Hochfahren startet (systemd, launchd, Aufgabenplanung von Windows), mit Git-Zugang, Claude-Anmeldung, Vertrauen und, nach always-on-agents/19, Remote Control.

**Type:** task

**Blocked by:** 02, 03, always-on-agents/19

**Status:** ready-for-agent

Plan: [always-on-agents/specs/rechneruebergreifend.md](../../always-on-agents/specs/rechneruebergreifend.md), Q103.

## Abnahmekriterien

- [ ] Je System ein Beispiel, das ein Nutzer kopieren kann; Minimap richtet nichts selbst ein.
  - Prüfung: review · Beispiele gegen die Dokumentation von systemd, launchd und Aufgabenplanung · manual
- [ ] Ablauf von Rechner A bis PR beschrieben; Exitcodes aus Ticket 03 als Tabelle.
  - Prüfung: standard · Inhalt gegen den Plan · manual

## Comments

**Manuelle Prüfung nach dem Bau (Person, Q115):** je System ein Beispiel einmal ausprobieren.

2026-12-19: Übergabe an den Autopilot.
