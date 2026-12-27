# Fixture: Anforderungen importieren

Erfundene Quelle für den Import fremder Anforderungen (workflow-board/59, Spec `.scratch/workflow-board/specs/anforderungen-importieren.md`). Domäne: eine Stadtbibliothek. Keine echten Namen, keine Kundendaten.

`quelle/` ist der Ordner, den der Nutzer wählt (ein Obsidian-Vault); diese README liegt außerhalb und zählt nicht mit. `quelle/.obsidian/app.json` wird beim Lesen ausgeschlossen (Ticket 60).

Abgedeckt:

- Typen je Stufe: `Epic`, `epic` (Epic); `Feature`, `FEATURE` (Feature); `PBI`, `UserStory`, `Story`, `Task`, `Issue`, `Bug` (Ticket, `Issue` und `Bug` als `bug`).
- Typen ohne Ziel: `Domain Card`, `Documentation`; Dateien ohne Typ (`Inbox/Idee Bücherbus.md`, `Personen/Erika Beispiel.md`), ohne Frontmatter (`Inbox/Besprechung 2026-11-04.md`) und mit ungültiger Frontmatter (`Inbox/Kaputt.md`, `Formate/Doppelter Schlüssel.md`).
- Elternfeld als `[[Name]]`, `[[Name|Text]]`, `[[Name#Abschnitt]]`, einfacher Text und ohne Anführungszeichen (`parent: [[Vormerkungen]]`, in YAML eine verschachtelte Liste).
- Vierte und fünfte Stufe: `UserStory Erinnerung per Mail` unter `PBI-101`, `UserStory Push-Hinweis` darunter.
- Ticket direkt unter einem Epic (`Rückgabe-Station`) und ein Feature darunter (`Medienrückgabe Automat`, landet im Epic `Bestand und Katalog`).
- Nicht auffindbare Elternteile (`[[Saalplanung]]`, `[[Gibt es nicht|irgendwo]]`), ein Ticket ohne Elternfeld (`Bug Waise`), ein Feature ohne Epic (`Kinderecke`).
- Zwei Dateien gleichen Namens (`Backlog/Notizen.md`, `Archiv/Notizen.md`) und ein Verweis darauf (`PBI-130 Spielecke`).
- Status `New`, `In Progress`, `In Test`, `In Review`, `Ready`, `Done`, `Closed`, `Resolved`, `Rejected`, `Removed`, leer (`""` und ohne Wert) und fehlend; ein Feature mit `Removed` wird `sunset`.
- `order` als Zahl, `title` abweichend vom Dateinamen, `pbl-id` und `id` (auch `"007"` mit führenden Nullen).
- `## Akzeptanzkriterien` und `## Acceptance Criteria` mit Checkboxen, Wikilinks im Text, Umlaute in Datei- und Ordnernamen.
- Weitere Frontmatter: `moscow`, `assignee` und `owner` als Wikilink, `tags` als Liste (Block und Fluss), Datumsfelder, `aliases`.
- Dateiformate (`Formate/`, Tickets unter `Kinderecke`): Windows-Zeilenenden (`PBI-160`, in `.gitattributes` mit `-text`, damit Git sie nicht umschreibt), Byte Order Mark (`PBI-161`), eine Trennlinie `---` im Text (`PBI-162`), ein Callout `> [!note]` (`PBI-163`) und ein doppelter Schlüssel in der Frontmatter (`Doppelter Schlüssel.md`, wie `Inbox/Kaputt.md` ungültig: nicht importiert, eigene Zeile in der Vorschau).
