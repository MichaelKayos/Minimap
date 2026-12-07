# 13: Live-Terminal in jeder Kachel

**Früher:** `session-app/24`

**What to build:** Jede laufende Session im Hintergrund ist in ihrer Kachel live zu sehen, ohne dass der Nutzer klickt. [Spezifikation](../specs/session-app.md) Abschnitt 5.3 (Live-Terminal in jeder Kachel).

**Blocked by:** 12 (Session im Vollbild bedienen)

**Status:** resolved

- [x] Beim Öffnen einer Umgebung hängt sich die App an jede laufende Session mit Ort *Hintergrund* an, auch wenn sie schon woanders angehängt ist; keine Obergrenze
- [x] Wechselt eine Session später auf *Hintergrund*, hängt sich die App ebenfalls an
- [x] Das Terminal läuft immer in voller Größe; die Kachel zeigt nur die unteren Zeilen in kleiner, lesbarer Schrift, rechts abgeschnitten
- [x] In der Kachel kann man nur zusehen, nicht tippen; Klick öffnet das Vollbild
- [x] Beim Wechsel ins Vollbild und zurück baut sich nichts neu auf

## Comments

### Beim Bauen festgelegt (2026-11-29, Claude Code 2.1.326, macOS arm64)

- **`claude attach` setzt eine gestoppte Session fort** (nachgeprüft). Darum fragt der Hauptprozess direkt vor jedem Anhängen neu `claude agents --json` ab, statt dem bis zu 2 Sekunden alten Stand zu trauen. Nach jedem Ende von `attach` fehlt der Session außerdem der Ort, bis eine später begonnene Abfrage gelingt. Zwischen Abfrage und Start von `attach` bleibt ein sehr kleines Zeitfenster.
- **Nach Ctrl+Z hängt sich die App sofort wieder an** (sobald die neue Abfrage die Session noch im Hintergrund meldet). Aus dem Vollbild führt Ctrl+Z also ins Raster, und die Kachel bleibt live. Grund: Die Session wechselt auf *Hintergrund*, und laut Abschnitt 9.4 wird erst beim Schließen des Fensters oder Beenden der App getrennt. Vom Nutzer nicht ausdrücklich bestätigt.
- **Archivierte Sessions** werden nicht automatisch angehängt, weil sie keine Kachel haben. Wird eine schon angehängte Session archiviert, bleibt sie angehängt. Vom Nutzer nicht ausdrücklich bestätigt.
- **`attach` endet mit Fehler:** Die Meldung steht unten in der Kachel. Die App versucht es nicht in einer Schleife neu, sondern erst, wenn man das Vollbild dieser Session öffnet und wieder verlässt, oder wenn die Session zwischendurch *nirgends* oder im *Terminal* lief.
- **Zwei Fenster** (Ordner und Unterordner): Eine Session ist höchstens in einem angehängt. Die Kachel im anderen zeigt „In einem anderen Fenster offen.“, ein Klick springt dorthin. Schließt das erste Fenster, hängt sich das andere an.
- **Ein Terminal je Session**, das zwischen Kachel und Vollbild umzieht. Seine Größe folgt nur aus der Größe des Hauptbereichs; die Kopfzeile des Vollbilds ist dafür fest 52 px hoch. Die Kachel zeigt es auf 70 % verkleinert (Schrift etwa 9 px).
- **Mehr als etwa 16 Terminals:** Der Browser entzieht dann ältere WebGL-Kontexte. Diese Terminals zeichnen ohne WebGL weiter und laden es im Vollbild neu. Geprüft nur durch künstliches Entziehen, nicht mit so vielen Sessions. Ändert sich die Fenstergröße, während ein Terminal ohne WebGL ist, kann sich seine Spaltenzahl beim Wechsel einmal ändern.
- **Kurze Antworten:** Claude Code schreibt von oben nach unten und hält die Eingabe unten. Bei einer kurzen Unterhaltung zeigen die unteren Zeilen in der Kachel deshalb fast nur die Eingabe.
- Die Texte auf Kacheln mit Ort *Terminal* oder *nirgends* (Abschnitt 5.3, Ersatz je Ort) gehören zu Ticket 27.
