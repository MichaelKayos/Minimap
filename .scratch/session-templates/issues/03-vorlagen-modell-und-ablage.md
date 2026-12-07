---
stage: verify
---
# 03: Vorlagen: Modell und Ablage

**What to build:** Session-Vorlagen werden als Markdown-Dateien unter `.minimap/templates/<name>.md` (Repo) und im Benutzerdatenordner von Minimap unter `templates/` (lokal) gelesen und geschrieben und zu einer Liste mit Herkunft „Repo“/„Lokal“ zusammengeführt.

**Type:** task

**Blocked by:** 01

**Status:** claimed

## Abnahmekriterien

- [x] Eine Vorlage hat Name, Beschreibung, Einstiege (Ticket, Bug-Ticket, Feature, Session im Feature, Neues Ticket, Neuer Bug), Zielspalte und eine Standard-Markierung je Einstieg in der Frontmatter; der Prompt steht als Text darunter.
- [x] Vorlagen aus `.minimap/templates/` und aus `templates/` im Benutzerdatenordner (neben der lokalen Workflow-Konfiguration, gleiches Dateiformat) werden gelesen; jede trägt ihre Herkunft.
- [x] Hat eine lokale Vorlage denselben Namen wie eine aus dem Repo, gilt die lokale.
- [x] Änderungen an den Dateien von außen werden übernommen.
- [x] Ungültige Dateien werden übersprungen, ohne die übrigen Vorlagen zu verlieren.
- [x] Das Format ist in `docs/agents/issue-tracker.md` (oder einem eigenen Dokument) beschrieben, „Vorlage“ steht im `GLOSSARY.md`.
- [x] Tests decken Lesen, Schreiben und Zusammenführen ab.

## Comments

Umgesetzt:

- Modell (rein, `src/shared/workflow/templates.ts`): `SessionTemplate`, die sechs Einstiege `templateEntries`, `parseTemplate`/`serializeTemplate` (über die Frontmatter-Helfer aus `markdown.ts`), `isTemplateId`/`templateIdOf`, `mergeTemplates` (lokal vor Repo bei gleicher ID, nach ID sortiert), `shadowedTemplates`, `templatesFor`, `defaultFor` und `templateTarget` nach den „Festlegungen für die Umsetzung“.
- Hauptprozess (`src/main/workflow/templates.ts`): `readTemplates`/`readTemplateLists`, `writeTemplate` (Temp-Datei und Umbenennen; `hash: null` legt nur an, ein Kennzeichen schreibt nur über den gelesenen Stand), `deleteTemplate`, `watchTemplateFolder`. Repo-Vorlagen nur, wenn `.minimap/templates` nach dem Auflösen von Verweisen im Ordner liegt. Jedes Fenster beobachtet beide Ordner ab `workflow.show` (`watch.ts`).
- Vertrag: `workflow.templates`, `workflow.templatesChanged`, `workflow.saveTemplate`, `workflow.deleteTemplate` (Valibot). Store: `templateLists`, `templates`, `builtinTemplates` (leer), `templatesOf`, `defaultTemplate`, `templateTargetOf`, `saveTemplate`, `deleteTemplate`.
- Doku: Abschnitt „Session templates: `.minimap/templates/`“ in `docs/agents/issue-tracker.md`, „Vorlage“ im `GLOSSARY.md`.

Eigene Entscheidungen:

- Die Oberfläche bekommt die Repo- und die lokalen Vorlagen getrennt (`TemplateLists`), damit Ticket 06 verdeckte Repo-Vorlagen zeigen kann; zusammengeführt wird im Store.
- Die eingebauten Vorlagen (Ticket 04) sind keine dritte Ebene im Zusammenführen nach ID, sondern ein Ersatz je Einstieg: `templatesFor`/`defaultFor` nehmen sie nur, wenn keine Datei-Vorlage den Einstieg anbietet (auch, wenn es gar keine Dateien gibt). Der Store hält dafür `builtinTemplates`, noch leer.
- Ungültig ist eine Datei ohne Frontmatter, mit ungültigem Namen, nicht als UTF-8 lesbar oder mit einem Prompt über 10 000 Zeichen. Fehlt `name`, gilt die ID. Unbekannte Einstiege fallen weg, ebenso `default` für Einstiege, die nicht in `entries` stehen. `target:` ohne Wert zählt wie `target: ""`. Ungültige Dateien stehen in `TemplateLists.invalid`, damit Ticket 06 sie nennen kann.
- IDs: höchstens 60 Zeichen, keine Windows-reservierten Namen (`con` …). Höchstens 200 Vorlagen je Ordner.
- Ein Wächter auf einem fehlenden Ordner meldet unter chokidar 6 später keine Dateien darin (ausprobiert). Darum sieht die App nach, solange der Ordner fehlt (alle 2 s), und hängt den Wächter erst an, wenn es ihn gibt. Nach einem eigenen Schreiben schickt der Hauptprozess den neuen Stand gleich: lokale Vorlagen an alle Fenster, Repo-Vorlagen an die Fenster der Umgebung.
- „Zum Standard machen“ (Markierung bei den anderen Vorlagen derselben Herkunft wegnehmen) ist nicht hier, sondern Sache von Ticket 06.
- Speichern schreibt die ganze Datei neu (`serializeTemplate`): Unbekannte Felder der Frontmatter gehen verloren, CRLF und BOM werden zu LF. Anders als bei Tickets; für Ticket 06 wichtig, steht so in der Doku.
- Der Wächter hängt nach dem Löschen oder Neuanlegen des Ordners selbst neu an und liest nach dem Anhängen einmal nach, damit nichts zwischen Nachsehen und Bereitschaft verloren geht. `templatesChanged` kann darum (und nach eigenem Schreiben) mehrmals mit gleichem Inhalt kommen; Ticket 06 sollte ein offenes Formular deshalb nicht bei jedem Ereignis zurücksetzen.
- Beobachtet wird ab `workflow.show`, wie das Board.
- Offen für die Nutzerin/den Nutzer: „Herkunft“ ist im `GLOSSARY.md` schon für Sessions belegt (App, VS Code, CLI); die Spec nutzt das Wort auch für Vorlagen (Repo, Lokal, Vorgabe). Der Glossar-Eintrag „Vorlage“ vermeidet es, im Code heißt es `origin`.

Geprüft: `npm run typecheck`, `npm run lint` und `npm test` laufen durch (1471 bestanden, 14 übersprungen). Neue Tests: `src/shared/workflow/templates.test.ts` (Lesen, Schreiben, Zusammenführen, Standard, Zielspalte) und `src/main/workflow/templates.test.ts` (Lesen beider Ordner, ungültige Dateien, Verweis nach draußen über eine Junction, Anlegen, Schreiben über einen Stand, Löschen, Beobachten mit echtem Dateisystem: neue, geänderte, gelöschte Dateien, später entstehender sowie gelöschter und neu angelegter Ordner, auch sofort hintereinander).

Nicht geprüft: In der laufenden App ist nichts davon zu sehen (noch keine Oberfläche); Weiterleitung über IPC an die Fenster und der Wächter je Fenster sind nur über Typprüfung und die Tests der Bausteine abgedeckt, nicht von Hand oder per e2e ausprobiert. Unter macOS nicht ausgeführt.
