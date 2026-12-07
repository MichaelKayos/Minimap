# 24: Session aus dem Raster-Popup daneben ziehen

**Früher:** `session-app/41`

**What to build:** Im Vollbild öffnet ein neuer Button in der Kopfzeile ein Popup mit dem Raster der Sessions. Sobald man eine Kachel zieht, schließt sich das Popup, und die Session bleibt am Mauszeiger. Danach geht es weiter wie bei der Datei in Ticket 40: an den Rand ziehen, die offene Ansicht rückt zur Seite, und beim Loslassen erscheint die Session in der freien Hälfte.

**Blocked by:** dateien/06 (Datei neben das Vollbild ziehen)

**Status:** resolved

- [x] Button in der Kopfzeile des Vollbilds öffnet ein Popup mit dem Raster; Esc oder Klick daneben schließt es
- [x] Ziehbeginn auf einer Kachel schließt das Popup; die Session bleibt am Mauszeiger
- [x] Randzonen und Vorschau wie in Ticket 40; Loslassen öffnet die Session in der freien Hälfte, sonst zurück ins Vollbild
- [x] Die Session öffnet nach denselben Regeln wie beim Klick auf ihre Kachel: anhängen bei Ort *Hintergrund*, sonst Leseansicht
- [x] Die schon offene Session ist im Popup ausgegraut und lässt sich nicht ziehen (jede Session höchstens einmal offen)
- [x] Ist bereits geteilt, ist der Button ausgegraut
- [x] Alle Kombinationen gehen: Session + Session, Datei + Session
- [x] Fokus und Tastatur wie in Ticket 40; bei zwei Sessions geht die Eingabe nur an die aktive, die andere bleibt angehängt
- [x] Beide Terminals haben ihre eigene Größe und passen sie beim Teilen und Schließen an
- [x] E2E-Test: Bei zwei Sessions landet die Eingabe nur in der aktiven
- [x] E2E-Test: Popup öffnen, Kachel an den Rand ziehen, Session erscheint daneben; ausgegraute Kachel lässt sich nicht ziehen
