# 07: Zeichenfläche bis an den App-Rahmen

**What to build:** CanvasSurface im Whiteboard ohne Innenabstand über die gesamte verfügbare Fläche anzeigen.

**Type:** task

**Blocked by:** 01

**Status:** ready-for-agent

Plan: [whiteboard-canvas/spec.md](../spec.md), Entscheidungen 2, 6, 7, 18, 32, 40.

## Abnahmekriterien

- [ ] Der Hintergrund berührt Kopfzeile, Fußzeile, linke und rechte Seitenleiste ohne Abstand. Bei geschlossener Leiste wächst die Fläche bis zur nächsten Kante.
- [ ] Werkzeuge schweben über der Fläche. Zoom und Einpassen verändern nur den Ausschnitt. Die Bibliothek behält ihre Seitenabstände.
- [ ] Die Zeichenwerkzeuge sind links vertikal angeordnet. Direkt über der Auswahl wechseln die Schnellaktionen mit dem Elementtyp. Ein Klick auf die freie Fläche hebt die Auswahl auf.
- [ ] Die rechte Leiste öffnet nur nach expliziter Wahl im Kontextmenü. Anklicken und Verbinden lassen sie geschlossen.
- [ ] Der Inspektor zeigt je nach Auswahl Board, Mehrfachauswahl, Gruppe, Element oder Verbindung. Position und Größe lassen sich numerisch bearbeiten. Farben, Typ und weitere Aktionen passen zur Auswahl. Die ausgewählte Karte bleibt sichtbar.
- [ ] Beim Öffnen und Schließen der rechten Leiste wird die verfügbare Fläche neu berechnet. Der Composer und sein Schalter folgen in 31.
- [ ] Bei 700, 1030 und 1280 Pixeln bleiben Werkzeuge erreichbar und der Hintergrund ist auch mit geöffneten Aufträgen durchgehend.
- [ ] Dateivorschau und Workflow-Editor bleiben bedienbar.
- [ ] Oben links stehen Boardname und „Inhalt“. Kein zusätzlicher Zurück- oder Produktstudio-Button. Das Seitenpanel enthält keinen Agenten-Reiter. Die Grundansicht ist mit den vorhandenen Elementtypen prüfbar, weitere Typen ergänzen ihre Aktionen im jeweiligen Ticket.

## Comments

[Bestand](../specs/bestand.md) · [Clickdummy](../../whiteboards/prototype/bibliothek/clickdummy.html#editor&jobs)

15.12.2026 · Übergabe an den Autopilot. Randlose Fläche und kontextbezogener Inspektor.
