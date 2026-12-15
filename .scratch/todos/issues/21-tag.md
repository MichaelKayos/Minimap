# 21: Tagesplan mit Fokus, Zeitbudget und Fortschritt

**What to build:** Integriere die Tagesansicht einschließlich Einplanen und eigener Tagesabschnitte.

**Type:** task

**Blocked by:** 20

**Status:** ready-for-agent

Plan: [Persönliche Todos](../specs/umsetzung.md), Q01, Q03, Q04, Q05, Q06, Q13, Q14, Q15, Q18, Q24.

Einstieg über #view=day, #view=day&alldone, #view=day&stress. [Abgenommene Abläufe](../prototype/todos/README.md).

## Abnahmekriterien

- [ ] Heute, Datumswechsel und Erfassen am gewählten Tag funktionieren. Beide Sortierungen und Gruppierungen aus Q15 liefern korrekte offene und erledigte Mengen.
- [ ] Klick, Enter und Leertaste schalten einzelne Abschnitte. Zähler und Balken rechts bleiben sichtbar, auch bei vollständigem Abschluss. Separate Schritte zählen nie doppelt. Vorschläge zeigen offene Anzahl.
- [ ] Tests mit Überschneidungen und fehlenden Schätzungen prüfen Tagesbudget, Rest, Überschreitung und ein leeres Datum. Zuklappen übersteht den Neustart.
- [ ] Die Sicht prüft Wechsel und Rücknahme aus Q14. Ein langer Vorschlagsbereich und ein kurzer Tagesplan erzeugen bei großem Fenster keinen äußeren Überlauf.
- [ ] Der Stern in der Zeile verschiebt ein Todo zwischen Im Fokus und Weitere Todos. Manuelles Sortieren innerhalb derselben Priorität bleibt erhalten. Der Wechsel zu Uhrzeit zeigt Start und Ende chronologisch sowie einen eigenen Abschnitt für Einträge ohne Start.
- [ ] Budget direkt am Tag ändern und nach erneutem Öffnen prüfen. Zwei offene Blöcke von 90 und 60 Minuten plus ein Eintrag ohne Dauer ergeben bei sechs Stunden Budget 3 h 30 min Rest und eine offene Schätzung. Abhaken und Wiederöffnen aktualisiert Budget und Fortschritt.
- [ ] Im abgenommenen Beispiel zählt ein Schritt ohne eigenen Termin nur im Fortschritt seines Eltern-Todos. Ein separat eingetragener Schritt steht als eigene Zeile mit Elternbezug genau einmal im Tagesplan. Teste auch leeren Tag und vollständig erledigten Abschnitt.

## Comments

- 2026-12-15 · Übergabe an den Autopilot nach Freigabe durch den Nutzer.
