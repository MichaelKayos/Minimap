# 05: Teiler zwischen den Hälften verschieben

**Früher:** `session-app/47`

**What to build:** Ist der Hauptbereich geteilt (Ticket 40/41), sitzt zwischen den beiden Hälften ein Teiler. Zieht man ihn nach links oder rechts, ändert sich das Verhältnis der Hälften stufenlos statt fest 50/50. Keine Hälfte wird schmaler als 15 % der Breite des Hauptbereichs (ohne Explorer). Terminals in den Hälften passen ihre Größe an. Jede neue Teilung beginnt wieder bei 50/50.

**Blocked by:** None (can start immediately)

**Status:** resolved

- [x] Der Teiler erscheint nur bei echter Teilung und zeigt beim Überfahren einen Resize-Cursor; während der Randzonen-Vorschau beim Ziehen einer Datei oder Session bleibt es bei 50/50 ohne Teiler
- [x] Ziehen am Teiler ändert das Verhältnis stufenlos; es bleibt zwischen 15 % und 85 % der Breite des Hauptbereichs (ohne Explorer), auch wenn die Maus darüber hinaus geht
- [x] Das Verhältnis gilt unabhängig davon, ob die erste Hälfte links oder rechts liegt
- [x] Terminals in beiden Hälften passen ihre Größe an; während des Ziehens wird die PTY nicht bei jedem Pixel neu dimensioniert, spätestens nach dem Loslassen stimmt die Größe
- [x] Ziehen am Teiler wechselt nicht die aktive Hälfte und nimmt der aktiven Hälfte nicht den Tastaturfokus
- [x] Jede neue Teilung startet bei 50/50; das Verhältnis wird nicht gemerkt (weder in der Sitzung noch dauerhaft)
- [x] ✕ einer Hälfte macht die andere wie bisher zum Vollbild
- [x] Ersetzt man den Inhalt einer Hälfte (Klick im Explorer, Wechsel-Kästchen), bleibt das gezogene Verhältnis erhalten
- [x] Unit-Test: Begrenzung auf 15 %/85 % und Rücksetzen auf 50/50 bei neuer Teilung
- [x] E2E-Test: Teiler ziehen ändert die Breiten beider Hälften; Ziehen über die Grenze hinaus stoppt bei 15 %

## Comments

- Gedrosselt heißt: Während des Ziehens passt jedes Terminal seine Größe höchstens alle 100 ms an, beim Loslassen sofort. Dass die PTY nicht bei jedem Pixel eine neue Größe bekommt, ist nur im Code geprüft, nicht im E2E-Test.
- Der E2E-Test prüft Breiten, Grenze und Rücksetzen mit einer Session plus Datei. Datei + Datei und Session + Session nutzen dieselben Breiten, sind aber nicht eigens getestet.
- Im ersten vollen E2E-Lauf schlug einmal „verändert mit vielen Subagents weder Terminal noch seine Größe“ fehl; im zweiten Lauf bestanden alle 43 Tests. Der Teiler berührt diesen Ablauf nicht.
- Aus dem Code-Review bewusst offen gelassen:
  - Der 8 px breite Griff liegt mittig auf der Grenze und deckt die letzten 4 px der linken Hälfte ab, also auch eine Scrollleiste dort. Ein Menü der linken Hälfte, das bis an die Grenze reicht, läge unter dem Teiler.
  - Gedrosselt wird nur beim Ziehen am Teiler, nicht allgemein beim Weiterreichen der Größe an die PTY (`resizeTerminal`). Größenänderungen des Fensters schicken weiter bei jeder Spaltenänderung eine neue Größe.
  - Den Teiler kann man nicht per Tastatur bedienen (nicht fokussierbar, keine Pfeiltasten). Das Ticket verlangt das nicht.
