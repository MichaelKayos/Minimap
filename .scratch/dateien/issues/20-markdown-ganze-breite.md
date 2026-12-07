# 20: Markdown-Vorschau nutzt die ganze Breite

**Früher:** `markdown-breite/01`

**What to build:** Ist eine Markdown-Datei allein geöffnet, nutzt ihre Vorschau heute nur etwa die Hälfte der Breite. Der Fließtext ist auf eine feste Lesebreite (75 Zeichen) begrenzt und der ganze Block auf 116 Zeichen. Beide Grenzen stammen aus dem Clickdummy. Künftig füllen Text, Überschriften, Listen, Tabellen, Codeblöcke und Diagramme die ganze verfügbare Breite der Vorschau und behalten nur den üblichen Innenrand. Das gilt gleich, ob die Datei allein offen ist oder neben einer Session steht. In einem schmalen Bereich ändert sich dadurch nichts, denn dort war die Grenze ohnehin nicht erreicht.

Entscheidung des Nutzers: ganze Breite, keine Lesebreite und kein Schalter.

**Blocked by:** None (can start immediately)

**Status:** resolved

- [x] Eine allein geöffnete Markdown-Datei füllt in einem breiten Fenster die ganze Breite der Vorschau (bis auf den Innenrand)
- [x] Fließtext, Überschriften und Listen sind nicht mehr schmaler als Tabellen und Codeblöcke
- [x] Neben einer Session und in einem schmalen Bereich sieht die Vorschau aus wie bisher, ohne waagerechten Scrollbalken
- [x] Eigenschaften aus dem Kopf der Datei, Bilder und Diagramme sehen weiter korrekt aus
- [x] Die Lesesicht des Transkripts (die eigene Markdown-Darstellung einer Session) ändert sich nicht. Falls sie dieselbe Begrenzung hat, steht das im Ticket als Kommentar und wird nicht stillschweigend mitgeändert
- [x] In der laufenden App geprüft (macOS), mit Screenshot vorher/nachher im Kommentar

## Comments

- Umsetzung: Die Begrenzung `max-width: 75ch` an `.markdown` in `FilePreview.vue` entfällt. Eine Grenze von 116 Zeichen gibt es im Code nicht (nur dort die 75ch); der Innenrand bleibt. Neue Prüfung im E2E-Test "nummeriert die Zeilen ..." (Artikel füllt die Breite, kein `max-width`).
- Lesesicht des Transkripts (`ReadingView.vue`, `width: min(100%, 70ch)`) hat eine eigene Begrenzung. Bewusst nicht geändert.
- Nicht erfüllt: "In der laufenden App geprüft (macOS) mit Screenshot vorher/nachher". Es gab nur den automatischen E2E-Lauf gegen die echte App, keinen Screenshot. Daher bleibt dieses Kriterium offen und der Status `ready-for-agent`.
- Die E2E-Suite war in einzelnen Läufen unabhängig von dieser Änderung flaky (je Lauf ein anderer Test, z. B. Zwischenablage); der dritte Lauf war komplett grün (46 passing).
- E2E ergänzt (2026-12-04): „nutzt für Markdown die ganze Breite, auch schmal und mit Front Matter“. Geprüft: Überschrift, Absatz, Liste und Codeblock sind gleich breit wie der Innenbereich, auch bei 650 px Fensterbreite; mit Front Matter. Bilder und Diagramme sind nicht automatisch geprüft. Der Screenshot-Punkt bleibt offen.
- Geschlossen (2026-12-04): Der Nutzer hat die Markdown-Breite in der laufenden App von Hand geprüft und bestätigt. Screenshots vorher/nachher liegen nicht im Ticket.
