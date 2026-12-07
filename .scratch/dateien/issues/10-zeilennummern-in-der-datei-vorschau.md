# 10: Zeilennummern in der Datei-Vorschau

**Früher:** `session-app/48`

**What to build:** Jede Text-Vorschau einer Datei zeigt links eine Spalte mit Zeilennummern: Code mit Syntaxfarben, reiner Text ohne erkannte Sprache und Markdown in der Ansicht „Quelltext“. Die Spalte gibt es auch, solange die Farben noch ausstehen, damit die Ansicht beim Fertigwerden nicht springt. Markdown in der Ansicht „Gerendert“ und Bilder bekommen keine Zeilennummern, auch nicht in Code-Blöcken.

**Blocked by:** None (can start immediately)

**Status:** resolved

- [x] Code mit Farben, reiner Text und Markdown-Quelltext zeigen eine Spalte mit Zeilennummern, beginnend bei 1
- [x] Bei einer gekürzten großen Datei passen die Nummern zum Anfang der Datei
- [x] Die Spalte ist so breit wie die längste Nummer und hat eine dezente Farbe
- [x] Beim Markieren und Kopieren landen die Nummern nicht in der Zwischenablage
- [x] Beim waagerechten Scrollen langer Zeilen bleibt die Spalte stehen
- [x] Solange die Farben ausstehen, ist die Spalte schon da; ihre Breite ändert sich nicht, wenn die Farben fertig sind
- [x] Eine leere letzte Zeile nach dem abschließenden Zeilenumbruch bekommt keine Nummer
- [x] „Gerendert“ bei Markdown zeigt keine Zeilennummern, auch nicht in Code-Blöcken; Bilder ebenso keine
- [x] Ein Test (Unit oder E2E) prüft: richtige Anzahl Nummern, keine Nummern beim Kopieren, keine Nummern bei „Gerendert“

## Comments

- Die Nummern stehen in einer eigenen Spalte neben dem Code (ein Text, eine Nummer je Zeile) und nicht in den Zeilen selbst. So gibt es sie auch beim reinen Text und solange die Farben ausstehen, und auch bei großen Dateien entsteht dafür kein eigenes Element je Zeile.
- Shiki hängt bei einer Datei mit abschließendem Zeilenumbruch eine leere Zeile an. Sie steht in der Code-Spalte ohne Nummer.
- Der E2E-Test kopiert über die echte Zwischenablage und stellt ihren alten Inhalt danach wieder her. Chromium lässt beim Kopieren den letzten Zeilenumbruch weg.
- Nicht eigens getestet: Die Breite der Spalte bleibt gleich, wenn die Farben fertig werden. Das folgt aus dem Code, weil die Breite nur aus dem Text berechnet wird.
- Eine Datei, die nur `\r` als Zeilenende nutzt (altes Mac-Format), wird als eine Zeile gezählt.
