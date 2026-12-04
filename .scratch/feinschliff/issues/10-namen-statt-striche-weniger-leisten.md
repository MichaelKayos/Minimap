# 10: Namen statt Striche, weniger Leisten

**What to build:** Nirgends steht ein „–“, wo ein Name, ein Status oder nichts stehen sollte, und über dem Terminal liegen nur die Leisten, die etwas zeigen. Befunde L3, L4, U5, U12, U17, U24, [Bild](../assets/kachel-striche.jpg).

1. **Ein Name für Unbenanntes** (L3, U17): Überall `common.untitled` („Unbenannte Session“), gefolgt von den ersten Wörtern der ersten Nachricht, wenn es eine gibt. Betrifft `SessionTile.vue:81`, `EndedList.vue:41`, `ArchiveList.vue:28`, `SessionPicker.vue:109`, `quit.ts:57`.
2. **Kachel ohne leere Angaben** (L3): Felder ohne Wert werden nicht gezeichnet, statt „–“ zu zeigen: Zeile unter dem Status, Wert vor dem Datum, Ecke unten rechts. Die Höhe der Kachel bleibt gleich.
3. **Subagent-Zeile** (L4, U5): Ohne Subagents keine Zeile. Erscheint einer, kommt sie, ohne dass das Terminal seine Größe ändert: Der Platz ist reserviert oder die Zeile liegt in der Kopfzeile. Welche Lösung, entscheidet der E2E-Fall „30 Subagents lassen das Terminal gleich groß“.
4. **Leisten** (U5, Entscheidung F-7): „← Raster“ und der Umschalter der Sessions ziehen in die Kopfzeile der Session, wenn der E2E-Fall „ein Rahmen“ grün bleibt. Unter Windows entfällt der Ordnername in der App-Leiste, er steht schon im Fenstertitel und in der Fußzeile.
5. **Ort** (U12): „nirgends“ wird nicht gezeigt. Status und Ort haben im Tooltip den Satz aus dem Glossar („frei: fertig, wartet auf deine nächste Nachricht“).
6. **Zeit** (U24): In den letzten 24 Stunden relativ („vor 3 Min.“), sonst Datum ohne Jahr im laufenden Jahr. Die genaue Zeit steht im Tooltip. Über `Intl.RelativeTimeFormat`, in der Sprache der App.
7. **Zähler** (L7): Ohne Sessions keine Zeile „0 braucht dich · 0 frei · 0 läuft“.

**Blocked by:** None (can start immediately)

**Status:** ready-for-agent

- [ ] Suche im Quelltext der Oberfläche: kein `'–'` und kein `'-'` mehr als Ersatz für einen fehlenden Wert
- [ ] E2E: unbenannte Session heißt in Kachel, Vollbild, Umschalter, „Daneben“-Auswahl und Liste „Beendet“ gleich
- [ ] E2E: Session ohne Subagents hat keine leere Zeile. Kommt ein Subagent dazu, bleibt das Terminal dasselbe Element in gleicher Größe
- [ ] Höhe über dem Terminal im Vollbild vorher und nachher in Pixeln unter „Comments“
- [ ] Unit-Tests für die Zeitangabe: eben, Minuten, Stunden, gestern, älter, beide Sprachen
- [ ] Screenshots Raster und Vollbild vorher und nachher unter `assets/`
- [ ] E2E grün, die Screenshots in `docs/screenshots/` sind neu erzeugt

## Comments

