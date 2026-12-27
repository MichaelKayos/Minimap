# 06: Projektaktionen aus dem Whiteboard

**What to build:** Eine Auswahl oder das Whiteboard als visuellen Auftrag nutzen. Tickets, Sessions und Dateiänderungen über die vorhandenen Projektfunktionen auslösen.

**Type:** task

**Blocked by:** 05

**Status:** ready-for-agent

Plan: [whiteboard-canvas/spec.md](../spec.md), Entscheidungen 5, 36.

## Abnahmekriterien

- [ ] Vor der Freigabe sind Auswahl, Ziel, Umfang und konkrete Änderung sichtbar. Abbruch führt keine Aktion aus.
- [ ] Ticketanlage, Start einer neuen Session und Änderungen an einer Projektdatei sind getrennt freigebbar. Keine Aktion schreibt in eine bereits laufende Session.
- [ ] Dateiänderungen zeigen den Unterschied und prüfen den aktuellen Stand. Private Inhalte werden nur nach expliziter Auswahl übergeben.
- [ ] Aufträge zeigen Status, Ziel und Ergebnis oder Fehler. Eine Wiederholung erzeugt keine unbeabsichtigten Duplikate.
- [ ] Bei 700, 1030 und 1280 Pixeln ist der Hintergrund der Zeichenfläche auch mit geöffneten Aufträgen durchgehend.
- [ ] Mit Ersatzanbietern und temporären Dateien belegen, dass die Bestätigung einer Aktion keine andere Aktion ausführt.

## Comments

[Bestand](../specs/bestand.md) · [Clickdummy](../../whiteboards/prototype/bibliothek/clickdummy.html#editor&jobs)

15.12.2026 · Übergabe an den Autopilot. Freigabe je Projektaktion und Wiederholungsschutz.

25.12.2026 · Kriterium zum durchgehenden Hintergrund mit geöffneten Aufträgen aus [07](07-zeichenflaeche.md) übernommen (Entscheidung des Nutzers).
