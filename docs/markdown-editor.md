# Markdown-Quelltext

Für die Quelltextansicht einer Markdown-Datei lädt `FilePreviewContent.vue` die Komponente `MarkdownEditor.vue` über einen dynamischen Import. In der Leseansicht bleibt der Renderer von Markdown-it zuständig. Für andere Dateiformate bleibt `FilePreviewCode.vue` erhalten. Sehr große Markdown-Dateien bleiben bei der abschnittsweisen Anzeige.

## Pflege und Lizenz

Die sieben direkten CodeMirror-6-Pakete für Ansicht, Zustand, Befehle, Suche, Klammerpaare, Sprache und Markdown sind in `package.json` einzeln versioniert. Sie stehen unter der MIT-Lizenz. Die gemeinsamen Erweiterungen liegen in `src/renderer/src/preview/markdown-editor.ts`. Die Komponente gibt Änderungen als Text an den vorhandenen Editor der Dateivorschau weiter. Der Editor bleibt für Konflikte, Entwurfsstatus und automatisches Speichern zuständig. Beim Wechsel zur Vorschau behält Vue die Instanz mit Auswahl und Rückgängig-Verlauf.

Bei einem Update mit `node scripts/package/licenses.mjs` die Lizenzliste neu erzeugen. Das Skript liest die Einträge unter `toolingDependencies` in `.fallowrc.jsonc` und schließt die transitiven Abhängigkeiten ein. Die erzeugte Liste liegt unter `build/licenses/THIRD-PARTY-LICENSES.txt`.

## Einstiegsbudget

Alle sieben direkt verwendeten CodeMirror-Pakete stehen in `scripts/quality/entry-budget.json` unter `forbiddenPackages`. Nach einem Build prüft `npm run budget`, dass keines davon im statischen Einstieg der Oberfläche landet. Die Unit-Tests in `MarkdownEditor.test.ts` prüfen das tatsächliche Verhalten von Auswahl, Suche, Ersetzen, Falten und Schreibschutz.

## Formatleiste und Schreibhilfen

In einer bearbeitbaren Markdown-Quelle blendet „Formatleiste“ die Werkzeuge ein. Sie wirken auf die Auswahl oder die Zeilen der Auswahl. In „Schreibhilfen“ lassen sich Listen, Nummerierung, Aufgaben, Zitate, Codezäune, Einzug, Tabellen-Tab, URL-Verknüpfung und Umschließen einzeln abschalten. Die Wahl gilt für die offene Editorinstanz. Über die Voreinstellungen entscheidet `writingDefaults()` in `preview/markdown-writing.ts`.

Die folgenden Kürzel gelten am CodeMirror-Textfeld. Sie verwenden unter Windows und Linux Strg, unter macOS die Befehlstaste.

| Aktion | Windows und Linux | macOS |
| --- | --- | --- |
| Fett | Strg+B | Cmd+B |
| Kursiv | Strg+I | Cmd+I |
| Link | Strg+K | Cmd+K |
| Inline-Code | Strg+E | Cmd+E |
| Zwischen Lesen und dem letzten Bearbeitungsmodus wechseln | Strg+Umschalt+P | Cmd+Umschalt+P |
| Überschrift 1 bis 6 | Strg+Alt+1 bis 6 | Cmd+Alt+1 bis 6 |

`markdown-format.test.ts` vergleicht die Kombinationen je Plattform mit dem App-Menü und den UI-Befehlen. Die Formatkürzel sind dort frei. Den Moduswechsel übernimmt die Dateivorschau über den Fensterbefehl `document-edit`. CodeMirror belegt Mod+I normalerweise mit der Auswahl des übergeordneten Syntaxelements. Im Markdown-Editor erhält Kursiv Vorrang. Die Tasten des Fensters und die Belegung im Terminal bleiben unverändert.

## Blockauswahl

Ein einzelnes `/` am Anfang einer leeren Zeile öffnet die Vorlagen. Der Text dahinter filtert die Liste. Die Pfeiltasten wählen einen Eintrag, Enter übernimmt ihn. Tab und Umschalt+Tab wechseln die Platzhalter. Escape schließt die Liste und lässt den eingegebenen Text stehen. Die Auswahl lässt sich in „Schreibhilfen“ abschalten. Eingefügte Pfade und Codeblöcke lösen sie nicht aus.

## Vorschläge für Links und Sprachen

Die Dateivorschau übergibt den Pfad der aktuellen Datei an den Editor. Bei einem Verweis, einem Bild oder einem Wikilink fragt der Editor bei Bedarf den Markdown-Index des Fensters ab. Die Liste enthält höchstens 5 000 Dokumente, 10 000 Überschriften und 10 000 weitere Dateipfade. Für Bilder und andere Dateitypen liest der Index nur die Namen. Symbolische Links und die Abbilder unter `.minimap/reviews/` und `.minimap/azure-devops/backlog/` schließt er aus. Unvollständige Ergebnisse bekommen einen Hinweis.

CodeMirror filtert die Vorschläge während des Schreibens. Der Editor teilt laufende Abfragen und verwendet das Ergebnis bei neuen Anfragen bis zu drei Sekunden weiter. Änderungen an den gezeigten Explorer-Ordnern, dem Dateipfad oder der Umgebung verwerfen den Stand und erneuern aktive Vorschläge. Eine alte Antwort aus einer anderen Umgebung bleibt wirkungslos.

Lokale Überschriften stammen aus dem CodeMirror-Syntaxbaum des Entwurfs. Für Anker verwendet der Editor dieselbe Nummerierung wie die Vorschau. Die Sprachen am Anfang eines Codeblocks kommen aus der lokalen Shiki-Liste sowie Mermaid.

## Geteilte Ansicht

Im Modus „Geteilt“ steht der Editor zunächst links. Unter 600 Pixeln Feldbreite stehen beide Seiten untereinander. Die Schaltflächen über der Teilung tauschen die Seiten, ändern die Anordnung oder vergrößern eine Seite vorübergehend. Der Trenner reagiert auf Ziehen und auf die Pfeiltasten der jeweiligen Achse. Pos1 und Ende setzen den Anteil der ersten Seite auf 20 bzw. 80 Prozent. Eingabe und Doppelklick halbieren die Ansicht. Gemerkt wird der Anteil des Editors.

## Bilder ablegen

Im Markdown-Quelltext öffnet ein eingefügtes oder abgelegtes Bild den Dialog „Bild einfügen“. Der Name ohne Endung dient als Alternativtext. Die App erkennt PNG, JPEG, GIF und WebP anhand der Dateidaten. Die Größe ist wie bei der Bildvorschau auf 20 MiB begrenzt.

Bei `docs/Mein Plan.md` lautet der vorgeschlagene Unterordner `assets/Mein Plan`. Der Dialog merkt sich abweichende Ordner für die offene Editorinstanz. Bereits belegte Dateinamen erhalten eine Nummer ab 2. Mehrere Bilder werden nacheinander bestätigt. Erst nach dem Speichern der Kopie setzt die App den relativen Link. Rückgängig oder Löschen des Links lässt die Datei auf der Festplatte.

## Live-Vorschau und Messung am 12. Dezember 2026

Die geteilte Ansicht zeigt den lokalen Entwurf, bevor er gespeichert ist. Unveränderte Blöcke bleiben im DOM, damit aufgeklappte Eigenschaften, die Auswahl und bereits geladene Bilder erhalten bleiben. Während der Eingabe zeigt die Vorschau Mermaid zunächst als Code. Nach 280 ms ohne weitere Änderung rendert der Worker die Diagramme. Der letzte freie Worker des Fensters bleibt bis zu 15 Sekunden für das Öffnen einer weiteren Datei verfügbar. Ein laufender Auftrag wird beim Schließen beendet, Ergebnisse und Rückrufe gehören jeweils nur zur aktuellen Ansicht.

Gemessen unter Windows auf dem Rechner der [Reader-Prüfung](../.scratch/dateien/specs/markdown-experience-reader.md), Chromium 159.0.8154.6 über den lokalen Vite-Server, 1280 × 900 CSS-Pixel, ein Playwright-Worker. Vor dem Lauf meldete Windows 100 % CPU-Last und rund 23,6 GiB freien Speicher. Die Messung läuft im Browser ab dem Ereignis `beforeinput` bis zum nächsten Animationsframe nach dem ersten Frame mit der geänderten Überschrift. Die Ergebnisse sind Näherungen für die sichtbare Reaktion im Browser. Echte Datei- und Datenbankzugriffe sowie die paketierte App sind nicht Teil der Web-Vorschau.

| Eingabe bis Vorschau | Runde 1 in ms | Runden 2–6 in ms | Median 2–6 in ms |
| --- | ---: | --- | ---: |
| Pegelbuch, 30 Zeilen | 66 | 88, 43, 30, 56, 34 | 43 |
| 1000 Zeilen | 113 | 101, 100, 94, 83, 73 | 94 |

Die README blieb in allen sechs Durchläufen unter dem Ziel von 100 ms. Bei 1000 Zeilen erreichten drei von sechs Eingaben dieses Ziel. Das erneute Öffnen der README dauerte im Median 83 ms, das der 1000 Zeilen 129 ms. Beim ersten Öffnen der README waren es 645 ms. Der Wechsel zum Quelltext dauerte zuerst 376 ms und danach im Median 52 ms. Die Rückkehr zur Darstellung dauerte im Median 54 ms.

Zum Wiederholen mit freiem Port 5174:

~~~sh
npm run test:web -- --project=chromium --workers=1 markdown-live.web.mjs markdown-reader.web.mjs -g "Eingabe bis|Aufwand für Öffnen"
~~~
