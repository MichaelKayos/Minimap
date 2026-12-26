# 28: Persönliche Planung durchgängig prüfen

**What to build:** Ergänze isolierte Electron-Abläufe für das Zusammenspiel der persönlichen Ansichten und dokumentiere die Bedienung.

**Type:** task

**Blocked by:** 19, 27

**Status:** ready-for-agent

Plan: [Persönliche Todos](../specs/umsetzung.md), Q01, Q02, Q03, Q04, Q05, Q06, Q07, Q08, Q09, Q10, Q11, Q12, Q13, Q14, Q15, Q16, Q17, Q18, Q19, Q24.

Einstieg über docs/howto/e2e-fall.md, docs/electron-testing.md, prototype/todos/README.md. [Abgenommene Abläufe](../prototype/todos/README.md).

## Abnahmekriterien

- [ ] Ein E2E-Fall plant vom Jahreskalender über Monat und Woche zum Tag, terminiert einen Schritt separat und überprüft die Identität im Kanban nach Neustart.
- [ ] Ein weiterer Fall erfasst aus dem Ticket, wählt eine Testdatei, filtert in Alle Todos, übernimmt eine teilweise ausgeblendete Auswahl und nimmt sie zurück. Ticket und Projektdatei bleiben unverändert.
- [ ] Hauptordner und Worktree teilen die Liste, ein anderes Projekt nicht. Einstellungen und unabhängige Scrollflächen werden in kleiner und großer Fensterbreite geprüft.
- [ ] Die neuen Fälle laufen in der Fake-Suite. Die deutsch- und englischsprachige Benutzerhilfe beschreibt die sechs Ansichten, lokale Ablage und Kurzbefehle ohne Prototyp-Optionen.
- [ ] Prüfe am festen Datum mindestens die Fälle 800, 1000, 1440 und 1920 Pixel mit leerem, normalem und langem Bestand. Bei 60 Vorschlägen in der zweispaltigen Ansicht bewegt ein Mausradlauf über Einplanen weder Hauptseite noch Agenda. Schmale Ansichten haben einen begrenzten, erreichbaren Vorschlagsbereich.
- [ ] Eine Navigation von Kanban über Tag, Wochenliste, Wochenkalender, Monat, Kalender und Alle Todos erhält ausgewähltes Datum und Eintrags-IDs. Abweichende Startpräferenz, Suche per Tastatur, sichtbarer Fokus und Rückkehr nach erneutem Öffnen sind Teil des Laufs.

## Comments

- 2026-12-15 · Übergabe an den Autopilot nach Freigabe durch den Nutzer.
