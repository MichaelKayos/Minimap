# 41: Session aus dem Raster-Popup daneben ziehen

**What to build:** Im Vollbild öffnet ein neuer Button in der Kopfzeile ein Popup mit dem Raster der Sessions. Sobald man eine Kachel zieht, schließt sich das Popup, und die Session bleibt am Mauszeiger. Danach geht es weiter wie bei der Datei in Ticket 40: an den Rand ziehen, die offene Ansicht rückt zur Seite, und beim Loslassen erscheint die Session in der freien Hälfte.

**Blocked by:** 40 (Datei neben das Vollbild ziehen)

**Status:** ready-for-agent

- [ ] Button in der Kopfzeile des Vollbilds öffnet ein Popup mit dem Raster; Esc oder Klick daneben schließt es
- [ ] Ziehbeginn auf einer Kachel schließt das Popup; die Session bleibt am Mauszeiger
- [ ] Randzonen und Vorschau wie in Ticket 40; Loslassen öffnet die Session in der freien Hälfte, sonst zurück ins Vollbild
- [ ] Die Session öffnet nach denselben Regeln wie beim Klick auf ihre Kachel: anhängen bei Ort *Hintergrund*, sonst Leseansicht
- [ ] Die schon offene Session ist im Popup ausgegraut und lässt sich nicht ziehen (jede Session höchstens einmal offen)
- [ ] Ist bereits geteilt, ist der Button ausgegraut
- [ ] Alle Kombinationen gehen: Session + Session, Datei + Session
- [ ] Fokus und Tastatur wie in Ticket 40; bei zwei Sessions geht die Eingabe nur an die aktive, die andere bleibt angehängt
- [ ] Beide Terminals haben ihre eigene Größe und passen sie beim Teilen und Schließen an
- [ ] E2E-Test: Bei zwei Sessions landet die Eingabe nur in der aktiven
- [ ] E2E-Test: Popup öffnen, Kachel an den Rand ziehen, Session erscheint daneben; ausgegraute Kachel lässt sich nicht ziehen
