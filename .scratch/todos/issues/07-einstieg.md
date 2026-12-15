# 07: Todos im Reiter Work öffnen und anlegen

**What to build:** Füge die Work-Ansicht und einen ersten funktionalen Kanban-Einstieg mit Schnellerfassung hinzu. Spätere Ansichten erst mit ihrer Umsetzung einhängen.

**Type:** task

**Blocked by:** 06

**Status:** ready-for-agent

Plan: [Persönliche Todos](../specs/umsetzung.md), Q01, Q05, Q06, Q10, Q12, Q24.

Einstieg über docs/howto/ansicht-im-hauptbereich.md, src/renderer/src/components/frame/SidebarViews.vue, #view=kanban. [Abgenommene Abläufe](../prototype/todos/README.md).

## Abnahmekriterien

- [ ] Zeile, neutraler Zähler offener Haupt-Todos und Plus entsprechen Q05. Öffnen und Wechsel zu einer anderen Ansicht verändern keine Session oder Ticketdaten.
- [ ] Die Startseite zeigt gespeicherte Todos in ihrer persönlichen Spalte sowie einen leeren, ladenden und fehlgeschlagenen Zustand. Ohne Spalte und Vorrat erscheinen nicht auf dem regulären Board.
- [ ] Neues Todo und Plus öffnen denselben Dialog. Gültiger Titel wird einmal in Geplant angelegt, leerer Titel abgewiesen, Escape verwirft. Tastaturfokus kehrt zurück.
- [ ] Komponententests prüfen beide Sprachen, Zählung und keine Erhöhung von braucht dich.
- [ ] Alle Folgeansichten nutzen denselben Kopf. Die Reiter sind nach Integration in der Reihenfolge aus Q05 sichtbar. Die Seite „Todos“ ist unabhängig von der Aktion „Neues Todo …“ über die App-Suche erreichbar.
- [ ] Beim Eintritt über Work oder App-Suche alte Such- und Featurefilter sowie den Planungsmodus verlassen. Direkte Ziele wie ein späterer Featurefilter werden nicht überschrieben. Das Plus neben der Ansichtszeile öffnet die Erfassung, ohne die aktuelle Ansicht umzuschalten.

## Comments

- 2026-12-15 · Übergabe an den Autopilot nach Freigabe durch den Nutzer.
