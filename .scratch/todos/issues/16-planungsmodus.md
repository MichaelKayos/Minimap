# 16: Kanban aus dem Vorrat befüllen

**What to build:** Füge Planungsmodus, Mehrfachauswahl und gemeinsame Übernahme hinzu.

**Type:** task

**Blocked by:** 14, 15

**Status:** ready-for-agent

Plan: [Persönliche Todos](../specs/umsetzung.md), Q01, Q04, Q10, Q11, Q13, Q24.

Einstieg über #view=kanban&planning, #view=kanban&planning&stress, allocationForm. [Abgenommene Abläufe](../prototype/todos/README.md).

## Abnahmekriterien

- [ ] Einstieg zeigt und fokussiert den Vorrat auch nach horizontalem Scrollen. Neue Todos gehen dort in den Vorrat. Ohne Spalte bleibt ausgeschlossen.
- [ ] Zwei ausgewählte Karten, davon eine ausgefiltert, ergeben zwei ausgewählt und eine ausgeblendet. Dauer und fehlende Schätzungen sind unterscheidbar. Auswahl übersteht Filterwechsel.
- [ ] Alle Optionen aus Q11 ändern die vollständige Auswahl atomar. Übernehmen ist die primäre Aktion. Beenden ohne Übernahme verschiebt nichts.
- [ ] Tests prüfen Rücknahme als eine Operation einschließlich bisherigem Datum, Uhrzeit und Spalte sowie Konflikt ohne Teilübernahme.
- [ ] Ohne Auswahl ist Übernehmen deaktiviert. „Planung beenden“ verschiebt keine Karte. Beim erneuten Öffnen im selben Board bleibt die nicht übernommene Auswahl erhalten. Nach erfolgreicher Übernahme ist sie leer.
- [ ] Feste Testuhr am Sonntag: Morgen plant am Montag, Nächste Woche auf die Woche dieses Montags. Zeitraum behalten erhält Uhrzeit und Schätzung jedes einzelnen Todos. Eine Auswahl mit und ohne Dauer zeigt bekannte Summe und fehlende Schätzungen getrennt.

## Comments

- 2026-12-15 · Übergabe an den Autopilot nach Freigabe durch den Nutzer.
