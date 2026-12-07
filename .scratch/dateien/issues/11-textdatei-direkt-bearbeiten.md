# 11: Textdatei direkt in der Vorschau bearbeiten und speichern

**Früher:** `session-app/52`

**What to build:** Die Text-Vorschau einer Datei ist selbst der Editor, ohne Knopf und ohne Wechsel des Modus. Code und reiner Text lassen sich sofort bearbeiten: Ein Klick setzt die Schreibmarke, Tippen ändert den Text, Syntaxfarben und Zeilennummern bleiben wie in [Ticket 48](10-zeilennummern-in-der-datei-vorschau.md). Bei Markdown bleibt „Gerendert“ die Standardansicht und ist nur zum Lesen; in „Quelltext“ ist die Datei bearbeitbar. Gespeichert wird von Hand mit Cmd+S (auf Windows später Strg+S, gekapselt im Baustein „Plattform“). Solange es ungespeicherte Änderungen gibt, steht in der Kopfzeile ein `*` hinter dem Dateinamen. Nach dem Speichern verschwindet er. Bezug: [Spezifikation](../../sessions/specs/session-app.md) Abschnitte 8.1, 8.2, 10 und 12.

**Blocked by:** None (can start immediately)

**Status:** resolved

- [x] Code und reiner Text in der Vorschau sind ohne weiteren Klick bearbeitbar; Syntaxfarben und Zeilennummern bleiben beim Tippen erhalten
- [x] Markdown: „Gerendert“ bleibt Standard und nur zum Lesen, „Quelltext“ ist bearbeitbar; ungespeicherte Änderungen gehen beim Umschalten zwischen beiden nicht verloren, „Gerendert“ zeigt den ungespeicherten Stand
- [x] Bearbeitbar ist genau, was die Vorschau als Text erkennt. Gekürzte große Dateien, nicht lesbare Dateien und Verweise nach außen bleiben nur lesbar und zeigen einen kurzen Hinweis, warum
- [x] Bei ungespeicherten Änderungen steht in der Kopfzeile ein `*` hinter dem Dateinamen; nach dem Speichern verschwindet er; macht man die Änderung von Hand rückgängig, verschwindet er ebenfalls
- [x] Cmd+S speichert die Datei der aktiven Hälfte; in der geteilten Ansicht bekommt nur die aktive Hälfte das Kürzel, und eine Session im Vollbild bekommt Cmd+S nicht
- [x] Geschrieben wird nur eine Datei, deren aufgelöstes Ziel in der Umgebung liegt, mit denselben Prüfungen wie beim Lesen (kein Verweis nach außen, kein Folgen eines inzwischen umgebogenen Verweises)
- [x] Zeilenenden (LF oder CRLF), ein vorhandener oder fehlender abschließender Zeilenumbruch und eine BOM bleiben beim Speichern erhalten
- [x] Schlägt das Speichern fehl, etwa wegen fehlender Rechte, erscheint eine Meldung, der `*` bleibt und der Text im Editor bleibt erhalten
- [x] Undo und Redo (Cmd+Z / Cmd+Shift+Z), Markieren, Kopieren und Einfügen funktionieren wie gewohnt; die Zeilennummern kommen nicht in die Zwischenablage
- [x] Esc verlässt die Vorschau weiter wie bisher (Rückfrage bei ungespeicherten Änderungen kommt in [Ticket 53](12-ungespeicherte-aenderungen-nicht-verlieren.md))
- [x] Spezifikation (8.1 „Nur zum Lesen“, 8.2, 10 Tastenkürzel, 12 „Nicht in v1“), `GLOSSARY.md` falls nötig und `docs/user-flows.md` sind angepasst
- [x] Unit-Tests fürs Schreiben (Pfad-Prüfung, Zeilenenden, BOM, abschließender Zeilenumbruch); E2E-Test: Datei öffnen, tippen, `*` sichtbar, Cmd+S, `*` weg, Inhalt auf der Platte stimmt

## Comments

- Vorschlag für den Editor: CodeMirror 6. Es ist schlank, hat Zeilennummern und Undo eingebaut und passt zu Vue und Electron. Ob die Farben weiter von Shiki kommen oder vom Editor selbst, entscheidet die Umsetzung; der Eindruck sollte zur bisherigen Vorschau passen.
- Kein automatisches Speichern: Eine laufende Session soll keine halbfertigen Stände sehen.

- Umgesetzt: Die Vorschau ist ein durchsichtiges `<textarea>` über der bisherigen eingefärbten Darstellung (Shiki bleibt). Damit sind Undo, Redo, Markieren, Kopieren und Einfügen die des Systems; die Zeilennummern stehen außerhalb des Textfelds. Kein CodeMirror: Das hätte Shiki ersetzt.
- Der Hauptprozess liefert mit jedem Text einen Hash der gelesenen Bytes (`FilePreview.hash`). `src/main/explorer/save.ts` schreibt an Ort und Stelle (kein Ersetzen durch Umbenennen), mit `O_NOFOLLOW` und denselben Pfadprüfungen wie beim Lesen. Eine gelöschte Datei legt es neu an. Zeilenende, BOM und abschließender Zeilenumbruch kommen aus der Datei auf der Platte; ein Textfeld kennt nur LF. Gemischte Zeilenenden werden auf das erste vereinheitlicht. Mehr als 1 MB schreibt die App nicht.
- Während die App selbst schreibt, liest der Wächter der Vorschau nicht mit (`write-guard.ts`), damit kein halber Stand als Änderung von außen erscheint.
- Cmd+S ist der Menüeintrag „Datei › Speichern“ (Kürzel über die Plattform), den nur die aktive Hälfte beantwortet. Das E2E löst den Menüeintrag aus; echte Tasten erreichen das Menü von macOS nicht.
- Nicht automatisch geprüft: Einfügen aus der Zwischenablage (`execCommand('paste')` geht im Test nicht; es ist das Verhalten des Textfelds), Cmd+S in einer Session im Vollbild (es gibt dort keinen Empfänger). Undo, Redo und Kopieren sind im E2E geprüft.
- Bekannte Grenze: Beim Tippen steht die Einfärbung kurz auf dem vorigen Stand, bis der Arbeits-Thread fertig ist (wenige Millisekunden). Der Text selbst kommt sofort aus dem Textfeld.
- Spezifikation (5.5, 8.1, 8.2, 10, 12), `docs/user-flows.md` (Ablauf 18a) und `docs/electron-testing.md` sind angepasst. `GLOSSARY.md` brauchte nichts.
