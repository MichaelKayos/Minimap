# 47: Teiler zwischen den Hälften verschieben

**What to build:** Ist der Hauptbereich geteilt (Ticket 40/41), sitzt zwischen den beiden Hälften ein Teiler. Zieht man ihn nach links oder rechts, ändert sich das Verhältnis der Hälften stufenlos statt fest 50/50. Keine Hälfte wird schmaler als 15 % der Breite des Hauptbereichs (ohne Explorer). Terminals in den Hälften passen ihre Größe an. Jede neue Teilung beginnt wieder bei 50/50.

**Blocked by:** None (can start immediately)

**Status:** ready-for-agent

- [ ] Der Teiler erscheint nur bei echter Teilung und zeigt beim Überfahren einen Resize-Cursor; während der Randzonen-Vorschau beim Ziehen einer Datei oder Session bleibt es bei 50/50 ohne Teiler
- [ ] Ziehen am Teiler ändert das Verhältnis stufenlos; es bleibt zwischen 15 % und 85 % der Breite des Hauptbereichs (ohne Explorer), auch wenn die Maus darüber hinaus geht
- [ ] Das Verhältnis gilt unabhängig davon, ob die erste Hälfte links oder rechts liegt
- [ ] Terminals in beiden Hälften passen ihre Größe an; während des Ziehens wird die PTY nicht bei jedem Pixel neu dimensioniert, spätestens nach dem Loslassen stimmt die Größe
- [ ] Ziehen am Teiler wechselt nicht die aktive Hälfte und nimmt der aktiven Hälfte nicht den Tastaturfokus
- [ ] Jede neue Teilung startet bei 50/50; das Verhältnis wird nicht gemerkt (weder in der Sitzung noch dauerhaft)
- [ ] ✕ einer Hälfte macht die andere wie bisher zum Vollbild
- [ ] Ersetzt man den Inhalt einer Hälfte (Klick im Explorer, Wechsel-Kästchen), bleibt das gezogene Verhältnis erhalten
- [ ] Unit-Test: Begrenzung auf 15 %/85 % und Rücksetzen auf 50/50 bei neuer Teilung
- [ ] E2E-Test: Teiler ziehen ändert die Breiten beider Hälften; Ziehen über die Grenze hinaus stoppt bei 15 %
