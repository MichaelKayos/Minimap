# 09: Workflow-Board in Minimap abnehmen

**What to build:** Die integrierten Abläufe mit kopierten Tracker-Dateien und eigenen Test-Sessions prüfen. Die bestehende [Electron-Prüfdoku](../../../docs/electron-testing.md) beschreibt die Testumgebung. Ergebnisse und offene Punkte gehören in dieses Ticket.

**Blocked by:** 05, 06, 07, 08

**Status:** ready-for-agent

## Abnahmekriterien

- [x] Der automatisierte Ablauf umfasst Import alter Tickets, Feature-Anlage, Dateireferenz, Session-Start und Rücksprung. Die Zuordnungen bleiben nach dem Wiederöffnen erhalten.
- [x] Pfadwechsel, parallele Dateiänderung, Schreibfehler und fehlgeschlagener Session-Start werden geprüft.
- [ ] Auf Windows und macOS sind Explorer-Drop, Tastaturbedienung, schmale Fenster und das bestehende Session-Raster manuell geprüft. Ausstehende Prüfungen bleiben offen und sind unter **Comments** benannt.

## Comments

- Automatisiert (Linux, Stufe `fake`): Der E2E-Block `Workflow-Board (ai-workflow/09)` in `tests/e2e/minimap.e2e.mjs` umfasst Import alter Tickets ohne Frontmatter, Spalte, Kriterien, Schließen, Explorer-Drop, Dateiauswahl per Tastatur, fehlende und äußere Referenzen, parallele Änderung, Schreibfehler, Feature- und Ticket-Anlage samt Namenskollision, Session-Start mit Abbruch, abgelehntem Start, gescheiterter und wiederholter Verknüpfung, Rücksprung Session ↔ Ticket sowie Basisordner-Wechsel und Wiederöffnen. Er lief mehrmals hintereinander grün.
- Schreibfehler und gescheiterte Verknüpfung entstehen per `chmod`. Unter Windows wird dieser Teil übersprungen.
- Der Gesamtlauf der Stufe `fake` hat unter Linux drei Fehler, die es auf `main` genauso gibt: „zeigt das Terminal erst, wenn sein Bild steht …“, „zeigt die Farben aus claude attach …“ (erwartet Menlo) und „protokolliert Fehler der Oberfläche … (Feinschliff 19)“. Danach bricht der Lauf ab.
- **Offen:** Die manuelle Prüfung auf Windows und macOS (Explorer-Drop, Tastatur, schmale Fenster, bestehendes Session-Raster) steht aus. Sie war hier nicht möglich, deshalb bleibt der Status, wie er ist.
