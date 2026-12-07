# 18: Menü und Fenster unter Windows

**Früher:** `feinschliff/15`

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

**Status:** resolved

- [x] Unit-Test der Menü-Vorlage: Wörter für Windows und macOS, keine Entwickler-Einträge im paketierten Fall, „Hilfe“ unter Windows
- [x] E2E: Fenster schließen und neu öffnen stellt Größe und Lage wieder her
- [x] Unit-Test: gemerkte Lage außerhalb der Bildschirme wird verworfen
- [x] Fenster lässt sich nicht kleiner als die Mindestgröße ziehen, bei Mindestgröße überlappt nichts (Screenshot)
- [x] Mit echtem `claude`: Zoom drei Stufen hoch und zurück, das Terminal füllt danach seinen Platz, kein Bild in falscher Breite
- [x] „Über Minimap“ zeigt die drei Versionen
- [x] Menü in beiden Sprachen, Screenshots unter `../technik/assets/feinschliff/`

## Comments

- **Wörter je System** stehen im Katalog als `{ darwin, win32 }` (`PerHost` in `i18n/de/menu.ts`); die Vorlage nimmt `[host]`, ohne Zweig. Englisch hat auf beiden Systemen dieselben Wörter.
- **Entwickler-Einträge** hängen an `MenuState.packaged` (`app.isPackaged`). Im paketierten Fall nur per Unit-Test geprüft (Rollen `reload`, `forceReload`, `toggleDevTools` fehlen); das paketierte Menü sieht Ticket 24/25 live. Die Screenshots zeigen den unpaketierten Stand, darum mit „Neu laden“.
- **Hilfe** (`role: 'help'`) auf beiden Systemen, ganz rechts: unter Windows „Über Minimap“, dann „Protokoll-Ordner öffnen“ und die Diagnose (vorher eigenes Menü „Diagnose“). Unter macOS bleibt „Über Minimap“ im App-Menü; dort ist die Hilfe neu und die Diagnose umgezogen. **Unter macOS nicht geprüft.** `adapters/platform/darwin*.ts` nicht angefasst.
- „Über Minimap“ fragt `claude --version` bei jedem Öffnen (`about.ts`, getestet); ohne `claude` steht „nicht gefunden“. Live: „Version 0.1.0 / Electron 45.5.0 / Claude Code 2.1.336“ (`../technik/assets/feinschliff/15-ueber-minimap-de.jpg`).
- „Beenden“ heißt „Minimap beenden“ / „Exit Minimap“.
- **Fenster:** Mindestgröße 640 × 420 (`window-state.ts`). Gemerkt wird in `userData/window-state.json` je Pfad der Umgebung, beim Schließen (`getNormalBounds` + maximiert). Die Lage gilt nur, wenn ein 120 × 40 px großer Streifen der Titelleiste auf einem Bildschirm liegt; sonst bleibt die Größe und Electron stellt das Fenster in die Mitte. Die Startseite merkt sich nichts (sie ist kein Ort mit eigener Lage).
- Live geprüft (Windows 11, echtes `claude` in D:\Projects\test): Ecke weit nach links oben gezogen → Fenster bleibt bei 640 × 421, Session und Raster ohne Überlappung (`../technik/assets/feinschliff/15-mindestgroesse-*.jpg`). App mit diesem Fenster beendet und neu gestartet → wieder bei 100,100 mit 640 × 421.
- **Zoom** über „Ansicht → Vergrößern“ dreimal, dann „Verkleinern“ dreimal: Das Terminal füllt jeweils seinen Rahmen, `claude` zeichnet in neuer Breite; Abstand von Zeichenfläche zu Rahmen 41 × 36 px bei +3, 43 × 38 px zurück auf Stufe 0 (Rest einer Zeichenzelle). Kein Code nötig, die bestehende Größenanpassung greift.
- Screenshots: `../technik/assets/feinschliff/15-menue-ansicht-de-unpaketiert.jpg`, `15-menue-hilfe-de.jpg`, `15-menue-datei-de.jpg`, `15-menue-hilfe-en.jpg`, `15-menue-datei-en.jpg`. Die Kürzel („Strg+Umschalttaste+N“) schreibt Windows in der Sprache des Systems, nicht der App.

