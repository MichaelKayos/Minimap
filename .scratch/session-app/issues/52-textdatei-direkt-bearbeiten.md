# 52: Textdatei direkt in der Vorschau bearbeiten und speichern

**What to build:** Die Text-Vorschau einer Datei ist selbst der Editor, ohne Knopf und ohne Wechsel des Modus. Code und reiner Text lassen sich sofort bearbeiten: Ein Klick setzt die Schreibmarke, Tippen ändert den Text, Syntaxfarben und Zeilennummern bleiben wie in [Ticket 48](48-zeilennummern-in-der-datei-vorschau.md). Bei Markdown bleibt „Gerendert“ die Standardansicht und ist nur zum Lesen; in „Quelltext“ ist die Datei bearbeitbar. Gespeichert wird von Hand mit Cmd+S (auf Windows später Strg+S, gekapselt im Baustein „Plattform“). Solange es ungespeicherte Änderungen gibt, steht in der Kopfzeile ein `*` hinter dem Dateinamen. Nach dem Speichern verschwindet er. Bezug: [Spezifikation](../spec.md) Abschnitte 8.1, 8.2, 10 und 12.

**Blocked by:** None (can start immediately)

**Status:** ready-for-agent

- [ ] Code und reiner Text in der Vorschau sind ohne weiteren Klick bearbeitbar; Syntaxfarben und Zeilennummern bleiben beim Tippen erhalten
- [ ] Markdown: „Gerendert“ bleibt Standard und nur zum Lesen, „Quelltext“ ist bearbeitbar; ungespeicherte Änderungen gehen beim Umschalten zwischen beiden nicht verloren, „Gerendert“ zeigt den ungespeicherten Stand
- [ ] Bearbeitbar ist genau, was die Vorschau als Text erkennt. Gekürzte große Dateien, nicht lesbare Dateien und Verweise nach außen bleiben nur lesbar und zeigen einen kurzen Hinweis, warum
- [ ] Bei ungespeicherten Änderungen steht in der Kopfzeile ein `*` hinter dem Dateinamen; nach dem Speichern verschwindet er; macht man die Änderung von Hand rückgängig, verschwindet er ebenfalls
- [ ] Cmd+S speichert die Datei der aktiven Hälfte; in der geteilten Ansicht bekommt nur die aktive Hälfte das Kürzel, und eine Session im Vollbild bekommt Cmd+S nicht
- [ ] Geschrieben wird nur eine Datei, deren aufgelöstes Ziel in der Umgebung liegt, mit denselben Prüfungen wie beim Lesen (kein Verweis nach außen, kein Folgen eines inzwischen umgebogenen Verweises)
- [ ] Zeilenenden (LF oder CRLF), ein vorhandener oder fehlender abschließender Zeilenumbruch und eine BOM bleiben beim Speichern erhalten
- [ ] Schlägt das Speichern fehl, etwa wegen fehlender Rechte, erscheint eine Meldung, der `*` bleibt und der Text im Editor bleibt erhalten
- [ ] Undo und Redo (Cmd+Z / Cmd+Shift+Z), Markieren, Kopieren und Einfügen funktionieren wie gewohnt; die Zeilennummern kommen nicht in die Zwischenablage
- [ ] Esc verlässt die Vorschau weiter wie bisher (Rückfrage bei ungespeicherten Änderungen kommt in [Ticket 53](53-ungespeicherte-aenderungen-nicht-verlieren.md))
- [ ] Spezifikation (8.1 „Nur zum Lesen“, 8.2, 10 Tastenkürzel, 12 „Nicht in v1“), `GLOSSARY.md` falls nötig und `docs/user-flows.md` sind angepasst
- [ ] Unit-Tests fürs Schreiben (Pfad-Prüfung, Zeilenenden, BOM, abschließender Zeilenumbruch); E2E-Test: Datei öffnen, tippen, `*` sichtbar, Cmd+S, `*` weg, Inhalt auf der Platte stimmt

## Comments

- Vorschlag für den Editor: CodeMirror 6. Es ist schlank, hat Zeilennummern und Undo eingebaut und passt zu Vue und Electron. Ob die Farben weiter von Shiki kommen oder vom Editor selbst, entscheidet die Umsetzung; der Eindruck sollte zur bisherigen Vorschau passen.
- Kein automatisches Speichern: Eine laufende Session soll keine halbfertigen Stände sehen.
