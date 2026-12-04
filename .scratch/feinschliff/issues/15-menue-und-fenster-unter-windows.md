# 15: Menü und Fenster unter Windows

**What to build:** Das Menü spricht unter Windows die Sprache von Windows, zeigt keine Werkzeuge für Entwickler, und Fenster merken sich Größe und Lage. Befunde L9, U14, U15, Entscheidung F-5.

1. **Wörter je System** (U14): Unter Windows „Ansicht“, „Rückgängig“, „Einfügen“. Unter macOS bleiben „Darstellung“, „Widerrufen“, „Einsetzen“. Im Katalog als Texte je System, nicht als Verzweigung im Menü-Code.
2. **Entwickler-Einträge** (L9): „Neu laden“, „Neu laden ohne Zwischenspeicher“ und „Entwicklerwerkzeuge“ gibt es nur, wenn die App nicht paketiert ist (`app.isPackaged`). Die Diagnose-Aufzeichnung zieht unter „Hilfe“.
3. **Hilfe** unter Windows: „Über Minimap“ mit Version, Version von Electron und gefundener Version von `claude`. „Protokoll-Ordner öffnen“.
4. **„Beenden“ eindeutig:** Im Menü „Minimap beenden“, damit es nicht wie „Session beenden“ klingt.
5. **Fenster** (U15):
   - Titel „Ordner – Minimap“ (Ticket 14 setzt die Zahl davor).
   - Mindestgröße rund 640 × 420. Darunter bricht die Kopfzeile.
   - Größe, Lage und „maximiert“ je Umgebung merken und beim Öffnen wiederherstellen. Liegt die Lage außerhalb aller Bildschirme, zurück zur Mitte.
6. **Zoom** („Vergrößern“, „Verkleinern“): Nach einer Änderung passen sich alle Terminals an. Live nicht geprüft in der Review, hier nachholen.

**Blocked by:** None (can start immediately)

**Status:** ready-for-agent

- [ ] Unit-Test der Menü-Vorlage: Wörter für Windows und macOS, keine Entwickler-Einträge im paketierten Fall, „Hilfe“ unter Windows
- [ ] E2E: Fenster schließen und neu öffnen stellt Größe und Lage wieder her
- [ ] Unit-Test: gemerkte Lage außerhalb der Bildschirme wird verworfen
- [ ] Fenster lässt sich nicht kleiner als die Mindestgröße ziehen, bei Mindestgröße überlappt nichts (Screenshot)
- [ ] Mit echtem `claude`: Zoom drei Stufen hoch und zurück, das Terminal füllt danach seinen Platz, kein Bild in falscher Breite
- [ ] „Über Minimap“ zeigt die drei Versionen
- [ ] Menü in beiden Sprachen, Screenshots unter `assets/`

## Comments

