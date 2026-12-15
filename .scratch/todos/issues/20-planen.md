# 20: Zeitraum ändern und Vorschläge einplanen

**What to build:** Baue den wiederverwendbaren Planungsdialog und die Vorschlagslogik für Kanban und Todo-Zeilen. Nutze dieselben Planungsfelder wie in den Details.

**Type:** task

**Blocked by:** 13, 17

**Status:** ready-for-agent

Plan: [Persönliche Todos](../specs/umsetzung.md), Q01, Q03, Q04, Q05, Q10, Q13, Q14, Q24.

Einstieg über #view=kanban, #view=all, planDialog, reserve und changePlan. [Abgenommene Abläufe](../prototype/todos/README.md).

## Abnahmekriterien

- [ ] Dialog unterstützt ungeplant, Tag, Woche und Monat, Fokus sowie Start und Dauer. Tests prüfen Abbruch, Datenwechsel, Zeitgrenzen und Entfernen der Planung.
- [ ] Vorschläge aus Woche, Monat, früheren Plänen und ungeplanten Einträgen sind dedupliziert. Eine Woche über zwei Monate berücksichtigt beide. Eltern und Quelle unterscheiden gleichnamige Einträge.
- [ ] Übernehmen und Umplanen behalten ID und unabhängige Schritte. Bestätigung nennt Todo und Ziel, Rückgängig stellt vorherige Werte her. Das Ziel ist als navigierbare Zeitraumauswahl verfügbar.
- [ ] Das Panel hat eine eigene begrenzte Scrollfläche. Tests mit langen Listen weisen nach, dass Scrollen im Panel den Plan nicht bewegt.
- [ ] Der Klick auf Datum oder „Ohne Datum“ der Kanban-Karte und die Zeitangabe einer Todo-Zeile öffnet die Planung genau dieser ID, auch beim Unter-Todo. Die kompakte Änderung darf weder den Titel noch andere unbeteiligte Felder überschreiben.
- [ ] Die Vorschlagszeile öffnet über den Titel die Details. Die getrennte Übernahmeaktion plant ohne Kopie in den ausgewählten Zeitraum ein. „Von früher“ nur im laufenden Zeitraum anzeigen. Beim Blättern keine offenen Einträge automatisch umdatieren.
- [ ] Stelle den aufrufenden Ansichten Zeitraumauswahl und Rücksprung als geprüfte Aktionen bereit. Prüfe die Zielaktion in diesem Ticket mit einem Testempfänger. Die konkreten Kalenderziele werden in 21–25 angebunden.

## Comments

- 2026-12-15 · Übergabe an den Autopilot nach Freigabe durch den Nutzer.
