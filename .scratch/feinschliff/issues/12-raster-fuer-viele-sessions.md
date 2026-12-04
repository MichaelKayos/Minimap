# 12: Raster für viele Sessions

**What to build:** Zwanzig Sessions passen auf einen großen Bildschirm, und der Nutzer findet die drei, die ihn brauchen, mit einem Klick. Befund U6.

1. **Spalten nach Platz:** `repeat(auto-fill, minmax(420px, 1fr))` statt fest zwei, ohne die Obergrenze von 1480 px. Die Mindestbreite so wählen, dass eine Kachel 80 Spalten des Terminals lesbar zeigt (ADR 0003, Maßstab der Kacheln).
2. **Zähler als Filter:** „braucht dich“, „frei“, „läuft“ sind Knöpfe. Ein Klick zeigt nur diese Sessions, ein zweiter alle. Der Zustand gilt je Fenster und ist an `aria-pressed` abzulesen. Die Karte „Neue Session“ bleibt immer da.
3. **Kachel zeigt mehr vom Terminal:** Die Vorschau zeigt heute rund vier Zeilen, zwei davon leer ([Bild](../assets/kachel-striche.jpg)). Höhe der Vorschau anheben oder die Zeilen über der Eingabe von `claude` zeigen. Eine Wahl, begründet.
4. **Anhängen in der Reihenfolge der Sicht:** Mit mehr Spalten sind mehr Kacheln sichtbar. Prüfen, dass die Schlange aus `windows-terminal/07` sichtbare vor unsichtbaren bedient.

**Blocked by:** 10

**Status:** ready-for-agent

- [ ] E2E mit zwanzig Sessions bei 1920 × 1080: Zahl der Spalten und sichtbaren Kacheln vorher und nachher unter „Comments“
- [ ] E2E: Klick auf „braucht dich“ zeigt nur diese, zweiter Klick alle. Mit Tastatur bedienbar
- [ ] Bei 1200 × 800 bleibt es bei zwei Spalten, keine Kachel schmaler als die Mindestbreite
- [ ] Größe der Kacheln beim Sortieren nach Status springt nicht
- [ ] Screenshots Raster mit fünf und zwanzig Sessions unter `assets/`
- [ ] Aufzeichnung beim Öffnen mit zwanzig Sessions: Hauptprozess bleibt bedienbar, Wert unter „Comments“

## Comments

- Eine dichte Listen-Ansicht ist nicht Teil dieses Tickets. Wenn drei Spalten und Filter nicht reichen, als neues Ticket vorschlagen.
