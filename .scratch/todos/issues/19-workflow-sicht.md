# 19: Persönliche Todos im Workflow anzeigen

**What to build:** Binde den Todo-Store lesend an das Feature-Board und mit lokaler Erfassung an die Ticket-Details an.

**Type:** task

**Blocked by:** 12, 17

**Status:** ready-for-agent

Plan: [Persönliche Todos](../specs/umsetzung.md), Q01, Q05, Q06, Q09, Q24.

Einstieg über #page=board&feature=sessions, #ticket=sessions/42, src/renderer/src/components/workflow. [Abgenommene Abläufe](../prototype/todos/README.md).

## Abnahmekriterien

- [ ] Neutrale Zahl am Board berücksichtigt offene direkt am Feature und an dessen Tickets verknüpfte Haupt-Todos genau einmal. Klick öffnet die gefilterte Todo-Sicht.
- [ ] Ticketdetails zeigen eigene verknüpfte Todos, Schritte und Fortschritt. Erfassen am Ticket setzt dessen Link. Änderungen aktualisieren den Zähler.
- [ ] Tests prüfen unveränderte Markdown-Dateien, Ticketstatus und Sessionzählung. Varianten für Ticket- und Epic-Karten bleiben außen vor.

## Comments

- 2026-12-15 · Übergabe an den Autopilot nach Freigabe durch den Nutzer.
