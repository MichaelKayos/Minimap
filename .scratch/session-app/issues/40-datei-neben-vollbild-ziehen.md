# 40: Datei neben das Vollbild ziehen

**What to build:** Ist eine Session oder eine Datei im Vollbild offen, zieht man eine Datei aus dem Explorer an den linken oder rechten Rand des Hauptbereichs. Schon beim Ziehen halbiert sich die offene Ansicht und rückt an den gegenüberliegenden Rand; die freie Hälfte zeigt, wohin die Datei kommt. Beim Loslassen öffnet sich die Datei dort. Zieht man wieder vom Rand weg oder bricht ab, geht die Ansicht zurück ins Vollbild. Höchstens zwei Ansichten gleichzeitig.

**Blocked by:** None (can start immediately)

**Status:** ready-for-agent

- [ ] Randzonen links und rechts erscheinen nur, während eine Datei gezogen wird und genau eine Ansicht im Vollbild offen ist
- [ ] Beim Eintritt in eine Randzone halbiert sich die offene Ansicht sofort und rückt an den anderen Rand; die freie Hälfte ist als Ziel markiert
- [ ] Loslassen in der Randzone öffnet die Datei-Vorschau in der freien Hälfte; Verlassen der Zone oder Abbruch stellt das Vollbild wieder her
- [ ] Jede Kombination ist möglich: Session + Datei, Datei + Datei (Session + Session folgt in 41)
- [ ] Ist bereits geteilt, gibt es keine Randzonen: das Ziehen an den Rand bewirkt nichts
- [ ] Jede Hälfte hat eine eigene Kopfzeile mit ✕; schließt man eine Hälfte, wird die andere wieder Vollbild
- [ ] Ein Terminal in einer Hälfte passt seine Größe beim Teilen und beim Zurück ins Vollbild an
- [ ] Ticket 36 bleibt erhalten: Loslassen in der Mitte eines Terminals fügt weiter den Pfad ein, nur die Randzonen teilen
- [ ] Genau eine Hälfte ist aktiv und sichtbar hervorgehoben; Klick in eine Hälfte macht sie aktiv
- [ ] Tastatureingaben gehen nur an die aktive Hälfte; Esc geht bei einer Session weiter an die Session
- [ ] ◀ Raster verlässt beide Hälften; eine angehängte Session bleibt angehängt
- [ ] Ein normaler Klick im Explorer und das Wechsel-Kästchen ersetzen nur die aktive Hälfte
- [ ] Die Teilung wird nicht gemerkt: öffnet man eine Session später wieder, erscheint sie im Vollbild
- [ ] Randzonen und Ziehvorschau sind so gebaut, dass sie auch für gezogene Sessions funktionieren (Ticket 41 nutzt sie)
- [ ] E2E-Test: Datei an den Rand ziehen und loslassen teilt; Abbruch stellt Vollbild her; ✕ schließt eine Hälfte; Eingabe landet nur in der aktiven Hälfte; ◀ Raster schließt beide Hälften
