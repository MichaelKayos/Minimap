# 17: Eigene Todos und wartende Tickets gruppieren

**What to build:** Baue Alle Todos mit getrennten Bereichen und stabiler Gruppierung. Der Feature-Filter ist direkt adressierbar.

**Type:** task

**Blocked by:** 09, 11

**Status:** ready-for-agent

Plan: [Persönliche Todos](../specs/umsetzung.md), Q01, Q03, Q04, Q05, Q07, Q09, Q12, Q24.

Einstieg über #view=all, #view=all&empty, todosPage, ticketsSection. [Abgenommene Abläufe](../prototype/todos/README.md).

## Abnahmekriterien

- [ ] Eigene Todos anfangs offen und Tickets bei dir zu. Beide Überschriften bleiben erreichbar, Zustände unabhängig gespeichert, Erledigt gehört zu den eigenen Todos.
- [ ] Die vier Gruppierungen aus Q12 erhalten Reihenfolge und Fortschritt. Der Featurefilter umfasst direkte Verknüpfungen und zugehörige Tickets. Er lässt sich entfernen.
- [ ] Ready-for-human-Tickets zeigen Nummer, vollständigen Titel, nächsten Schritt und Quelle. Öffnen ändert keinen Status. Leere Eigenliste unterdrückt verfügbare Tickets nicht.
- [ ] F2 am Häkchen öffnet die Titelbearbeitung, Escape verwirft. Alt+Pfeil und Ziehen ändern nur die Reihenfolge innerhalb der passenden Gruppe bzw. unter Geschwistern. Tests prüfen Tastaturfokus und zwei unabhängig scrollende Bereiche.
- [ ] Zeilen bieten Häkchen, Fortschritt, Detailaufruf und über ⋯ und Rechtsklick dieselben Aktionen. Bearbeiten mit Enter bestätigen und mit Escape verwerfen. Nach oben bzw. unten an den Grenzen sperren. Schritte lassen sich einzeln löschen, enthalten aber weder Anlegen weiterer Ebenen noch Verknüpfungsaktionen.
- [ ] Das Hauptmenü bietet zusätzlich Unter-Todo hinzufügen, Verknüpfen bzw. Ändern und Lösen. Löschen eines Haupt-Todos benennt die Anzahl mitgelöschter Schritte. Rückgängig stellt IDs, Reihenfolge, Zuordnungen und Erledigungszustand wieder her. Die Löschaktion nutzt einen gemeinsamen Einstieg für die spätere Archivierungsfrage aus 34.
- [ ] Gruppenüberschriften führen bei gültigem Ziel zum Ticket, zum Board des Features bzw. zum Feature Backlog. Fehlende Ziele bleiben beschriftet und nicht aktivierbar. Der Linkfilter lässt sich einzeln entfernen.

## Comments

- 2026-12-15 · Übergabe an den Autopilot nach Freigabe durch den Nutzer.
