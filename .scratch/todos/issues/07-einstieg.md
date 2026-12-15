# 07: Todos im Reiter Work öffnen und anlegen

**What to build:** Füge die Work-Ansicht und einen ersten funktionalen Kanban-Einstieg mit Schnellerfassung hinzu. Spätere Ansichten erst mit ihrer Umsetzung einhängen.

**Type:** task

**Blocked by:** 06

**Status:** ready-for-agent

Plan: [Persönliche Todos](../specs/umsetzung.md), Q01, Q01, Q05, Q06, Q10, Q24.

Einstieg über docs/howto/ansicht-im-hauptbereich.md, src/renderer/src/components/frame/SidebarViews.vue, #view=kanban. [Abgenommene Abläufe](../prototype/todos/README.md).

## Abnahmekriterien

- [ ] Zeile, neutraler Zähler offener Haupt-Todos und Plus entsprechen Q05. Öffnen und Wechsel zu einer anderen Ansicht verändern keine Session oder Ticketdaten.
- [ ] Die Startseite zeigt gespeicherte Todos in ihrer persönlichen Spalte sowie einen leeren, ladenden und fehlgeschlagenen Zustand. Ohne Spalte und Vorrat erscheinen nicht auf dem regulären Board.
- [ ] Neues Todo und Plus öffnen denselben Dialog. Gültiger Titel wird einmal in Geplant angelegt, leerer Titel abgewiesen, Escape verwirft. Tastaturfokus kehrt zurück.
- [ ] Komponententests prüfen beide Sprachen, Zählung und keine Erhöhung von braucht dich.

## Comments

- 2026-12-15 · Übergabe an den Autopilot nach Freigabe durch den Nutzer.
