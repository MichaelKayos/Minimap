# 33: Raster für viele Sessions

**Früher:** `feinschliff/12`

**What to build:** Zwanzig Sessions passen auf einen großen Bildschirm, und der Nutzer findet die drei, die ihn brauchen, mit einem Klick. Befund U6.

1. **Spalten nach Platz:** `repeat(auto-fill, minmax(420px, 1fr))` statt fest zwei, ohne die Obergrenze von 1480 px. Die Mindestbreite so wählen, dass eine Kachel 80 Spalten des Terminals lesbar zeigt (ADR 0003, Maßstab der Kacheln).
2. **Zähler als Filter:** „braucht dich“, „frei“, „läuft“ sind Knöpfe. Ein Klick zeigt nur diese Sessions, ein zweiter alle. Der Zustand gilt je Fenster und ist an `aria-pressed` abzulesen. Die Karte „Neue Session“ bleibt immer da.
3. **Kachel zeigt mehr vom Terminal:** Die Vorschau zeigt heute rund vier Zeilen, zwei davon leer ([Bild](../../technik/assets/feinschliff/kachel-striche.jpg)). Höhe der Vorschau anheben oder die Zeilen über der Eingabe von `claude` zeigen. Eine Wahl, begründet.
4. **Anhängen in der Reihenfolge der Sicht:** Mit mehr Spalten sind mehr Kacheln sichtbar. Prüfen, dass die Schlange aus `terminal/09` sichtbare vor unsichtbaren bedient.

**Blocked by:** 32

**Status:** resolved

- [x] E2E mit zwanzig Sessions bei 1920 × 1080: Zahl der Spalten und sichtbaren Kacheln vorher und nachher unter „Comments“
- [x] E2E: Klick auf „braucht dich“ zeigt nur diese, zweiter Klick alle. Mit Tastatur bedienbar
- [x] Bei 1200 × 800 bleibt es bei zwei Spalten, keine Kachel schmaler als die Mindestbreite
- [x] Größe der Kacheln beim Sortieren nach Status springt nicht
- [x] Screenshots Raster mit fünf und zwanzig Sessions unter `../technik/assets/feinschliff/`
- [x] Aufzeichnung beim Öffnen mit zwanzig Sessions: Hauptprozess bleibt bedienbar, Wert unter „Comments“

## Comments

- **Messung** (E2E „misst das Raster mit zwanzig Sessions bei 1920 × 1080 und 1200 × 800“, 22 Kacheln: 20 neue, zwei aus dem Beispiel, dazu „Neue Session“):

  | | Spalten | ganz sichtbare Kacheln | schmalste Kachel | Spalten des Terminals in der Kachel |
  |---|---|---|---|---|
  | 1920 × 1080 vorher | 2 | 5 | 685 px | – |
  | 1920 × 1080 nachher | 3 | 8 | 510 px | 97 |
  | 1200 × 800 vorher | 2 | 3 | 429 px | – |
  | 1200 × 800 nachher | 2 | 3 | 429 px | 81 |

  Hauptprozess beim Öffnen von zwanzig Sessions (Event-Loop-Verzögerung, `monitorEventLoopDelay`): vorher max. 24 ms, nachher max. 25–34 ms in drei Läufen, p99 23–31 ms. Mit nachgebautem `claude attach`, nicht mit echtem.
- **Mindestbreite 428 px statt 420 px** und **Maßstab der Vorschau 0,64 statt 0,7:** Bei 0,7 zeigt eine Kachel von 420 px unter Windows (Zelle 7,62 px, ADR 0003) nur 72 Spalten, und für 80 Spalten bräuchte sie 461 px; dann gäbe es bei 1200 × 800 nur noch eine Spalte (dort ist die schmalste Kachel 429 px). Mit 0,64 (Schrift ≈ 8,3 px) zeigen 428 px 81 Spalten. Die Obergrenze von 1480 px ist weg.
- **Mehr vom Terminal (Punkt 3), gewählt: höhere Vorschau.** Zeilen über der Eingabe von `claude` gezielt zu zeigen, hinge davon ab, wie `claude` sein Bild aufbaut, und bräche mit jeder Änderung daran. Die Zeilenhöhe der Kacheln stieg von 205 auf 240 px; mit dem kleineren Maßstab zeigt die Vorschau 9,6 statt etwa 7,4 Zeilen (Ausschnitt 96 statt 82 px hoch, gemessen bzw. aus dem Bild vorher). Mit echtem `claude` nicht angesehen.
- **Filter:** Die Zähler sind Knöpfe mit `aria-pressed`, je Fenster. Ausgeblendete Kacheln bleiben im Raster (`display: none`), ihr Terminal bleibt angehängt (E2E prüft, dass es dasselbe Element bleibt). Eine Kachel ohne Status (neue Session) bleibt immer sichtbar. Hat keine Session mehr den gefilterten Status, zeigt das Raster wieder alle. Ein Zähler mit 0 ist nicht klickbar.
- **Anhängen (Punkt 4):** Die Schlange aus `terminal/09` rangiert nach Sichtbarkeit über einen `IntersectionObserver` je Kachel, nicht nach Spalten; mehr Spalten heißt nur mehr sichtbare Kacheln mit Rang `[1, i]`. Kein Code geändert. Ausgefilterte Kacheln gelten als unsichtbar und kommen nach den sichtbaren.
- Screenshots: `../technik/assets/feinschliff/12-vorher/` und `../technik/assets/feinschliff/12-nachher/` (`raster-fuenf.png`, `raster-zwanzig.png`, je 1920 × 1080).
- Beim Prüfen lief `win32.test.ts` einmal mit zwei Fehlern (Zeitmessung im Worker), allein und im nächsten `npm run check` grün; vermutlich Last durch den gleichzeitigen Build.

- Eine dichte Listen-Ansicht ist nicht Teil dieses Tickets. Wenn drei Spalten und Filter nicht reichen, als neues Ticket vorschlagen.
