# 13: Kanban als primäre Arbeitsansicht ausbauen

**What to build:** Baue aus dem Einstieg das persönliche Board mit Karten, Spaltenköpfen und unabhängigen Scrollbereichen.

**Type:** task

**Blocked by:** 09, 12

**Status:** ready-for-agent

Plan: [Persönliche Todos](../specs/umsetzung.md), Q01, Q03, Q05, Q06, Q10, Q11, Q24.

Einstieg über #view=kanban, #view=kanban&stress, personalBoard und kanbanCard. [Abgenommene Abläufe](../prototype/todos/README.md).

## Abnahmekriterien

- [ ] Reihenfolge der Standardspalten und Karteninhalt folgen Q10. Einzeln eingeplante Schritte erscheinen in ihrer eigenen Spalte mit Elternbezug.
- [ ] Das Spalten-Plus legt direkt dort an. Klick auf Titel öffnet das richtige Todo. Karten zeigen Fokus als Wort und Datum oder Ohne Datum, Quelle und Schrittfortschritt getrennt.
- [ ] Bei 800, 1000 und 1440 Pixeln bleiben Köpfe und Aktionen erreichbar. Eine lange Spalte scrollt ohne die Nachbarspalten zu verschieben. Überlauf hat horizontalen Zugriff und eine direkte Spaltenwahl.
- [ ] DOM-Tests decken leere Spalten, lange Titel und Tastaturfokus ab. Geometrie im isolierten Browserfall prüfen.
- [ ] Jede Karte zeigt die aktuelle Zielspalte durch ihre Zuordnung, zeigt Eltern- bzw. Workflow-Bezug, Kategorie, Gruppe, Tags, Termin und n von m Schritten ohne Informationsverlust bei gleichen Titeln. Lange gekürzte Titel sind vollständig erreichbar.
- [ ] Spaltenname, Anzahl und Anlegen bleiben beim Scrollen sichtbar. Nach Hinzufügen einer Karte ist das Ergebnis auch in einer vorher verdeckten Spalte erreichbar. Bei „Keine Spalte“ verweist die Bestätigung auf „Alle Todos“.

## Comments

- 2026-12-15 · Übergabe an den Autopilot nach Freigabe durch den Nutzer.
