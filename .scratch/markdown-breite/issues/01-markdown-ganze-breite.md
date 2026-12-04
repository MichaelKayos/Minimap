# 01: Markdown-Vorschau nutzt die ganze Breite

**What to build:** Ist eine Markdown-Datei allein geöffnet, nutzt ihre Vorschau heute nur etwa die Hälfte der Breite. Der Fließtext ist auf eine feste Lesebreite (75 Zeichen) begrenzt und der ganze Block auf 116 Zeichen. Beide Grenzen stammen aus dem Clickdummy. Künftig füllen Text, Überschriften, Listen, Tabellen, Codeblöcke und Diagramme die ganze verfügbare Breite der Vorschau und behalten nur den üblichen Innenrand. Das gilt gleich, ob die Datei allein offen ist oder neben einer Session steht. In einem schmalen Bereich ändert sich dadurch nichts, denn dort war die Grenze ohnehin nicht erreicht.

Entscheidung des Nutzers: ganze Breite, keine Lesebreite und kein Schalter.

**Blocked by:** None (can start immediately)

**Status:** ready-for-agent

- [ ] Eine allein geöffnete Markdown-Datei füllt in einem breiten Fenster die ganze Breite der Vorschau (bis auf den Innenrand)
- [ ] Fließtext, Überschriften und Listen sind nicht mehr schmaler als Tabellen und Codeblöcke
- [ ] Neben einer Session und in einem schmalen Bereich sieht die Vorschau aus wie bisher, ohne waagerechten Scrollbalken
- [ ] Eigenschaften aus dem Kopf der Datei, Bilder und Diagramme sehen weiter korrekt aus
- [ ] Die Lesesicht des Transkripts (die eigene Markdown-Darstellung einer Session) ändert sich nicht. Falls sie dieselbe Begrenzung hat, steht das im Ticket als Kommentar und wird nicht stillschweigend mitgeändert
- [ ] In der laufenden App geprüft (macOS), mit Screenshot vorher/nachher im Kommentar
