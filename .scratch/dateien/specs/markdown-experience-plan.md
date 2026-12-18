# Umsetzungsplan für Markdown

[Produktspezifikation](markdown-experience.md) · [Ticketübersicht](markdown-experience-map.md) · [Abnahme](markdown-experience-review.md)

Der Nutzer hat am 12. Dezember 2026 nach dem Grilling und dem Clickdummy B · Workspace gewählt. Die 56 Aufgaben liegen im Bereich Dateien und Vorschau. Die Nummern spiegeln den Zuschnitt wider. Ticket 89 gehört zur fünften Stufe.

## Reihenfolge

Q93–Q97 gelten für alle Aufgaben. Jede Stufe liefert einen eigenständig nutzbaren Stand. Die Reihenfolge unten beschreibt die Auslieferung. Die Blocker auf den Karten nennen die technischen Voraussetzungen. Unabhängige Vorarbeiten können früher beginnen. Innerhalb des Bereichs bleiben ältere Tickets eigenständig.

### M1 · Reader

Mit der Galerie, dem Quellbezug und der Worker-Messung beginnen. An der README die Lesefläche und am Glossar den Fokuswechsel abnehmen.

[34](../issues/34-markdown-galerie.md) · [35](../issues/35-markdown-quellbereiche.md) · [36](../issues/36-markdown-profile.md) · [37](../issues/37-markdown-workspace.md) · [38](../issues/38-markdown-leiste.md) · [39](../issues/39-markdown-darstellung.md) · [40](../issues/40-markdown-themes.md) · [41](../issues/41-markdown-eigenschaften.md) · [42](../issues/42-markdown-fokus.md) · [43](../issues/43-markdown-worker.md) · [44](../issues/44-markdown-gross.md) · [45](../issues/45-markdown-reader-pruefen.md)

### M2 · Markdown-Elemente

In der Galerie alle Blocktypen mit Tastatur durchgehen. Medien ohne Freigabe und ungültige Inhalte gezielt prüfen.

[46](../issues/46-markdown-code.md) · [47](../issues/47-markdown-tabellen.md) · [48](../issues/48-markdown-bildquelle.md) · [49](../issues/49-markdown-bildfreigabe.md) · [50](../issues/50-markdown-bildbetrachter.md) · [51](../issues/51-markdown-diagramme.md) · [52](../issues/52-markdown-hinweise.md) · [53](../issues/53-markdown-syntax.md) · [54](../issues/54-markdown-formeln.md) · [55](../issues/55-markdown-html.md) · [56](../issues/56-markdown-checklisten.md)

### M3 · Navigation

Vom Glossar zu einer verlinkten Entscheidung und zurück springen. Die Leseposition muss auch nach dem Aufklappen eines Treffers stimmen.

[57](../issues/57-markdown-gliederung.md) · [58](../issues/58-markdown-falten.md) · [59](../issues/59-markdown-ziele.md) · [60](../issues/60-markdown-verlauf.md) · [61](../issues/61-markdown-index.md) · [62](../issues/62-markdown-wikilinks.md) · [63](../issues/63-markdown-linkvorschau.md) · [64](../issues/64-markdown-suche.md)

### M4 · Editor

Im Split einen Absatz neben einem Diagramm ändern, die Seite wechseln und speichern. Text und Ansicht dürfen nicht auseinanderlaufen.

[65](../issues/65-markdown-editor.md) · [66](../issues/66-markdown-modi.md) · [67](../issues/67-markdown-teilung.md) · [68](../issues/68-markdown-synchronisation.md) · [69](../issues/69-markdown-live.md) · [70](../issues/70-markdown-format.md) · [71](../issues/71-markdown-blockauswahl.md) · [72](../issues/72-markdown-vervollstaendigung.md) · [73](../issues/73-markdown-einfuegen.md)

### M5 · Dokumentänderungen

Einen Entwurf und eine externe Überarbeitung derselben Stelle zusammenführen. Erst nach den Messungen aus Ticket 89 über die höhere Schreibgrenze entscheiden.

[74](../issues/74-markdown-entwurf.md) · [75](../issues/75-markdown-aenderungen.md) · [76](../issues/76-markdown-konflikt.md) · [77](../issues/77-markdown-historie.md) · [78](../issues/78-markdown-basis.md) · [79](../issues/79-markdown-vergleich.md) · [80](../issues/80-markdown-ruecknahme.md) · [89](../issues/89-markdown-schreibgrenze.md)

### M6 · Agenten-Review

Einen Absatz kommentieren, eine Frage und eine Änderung getrennt übergeben und den Vergleich seit Übergabe prüfen. Nur die Nutzerin oder der Nutzer erledigt die Rückmeldung.

[81](../issues/81-markdown-auswahl.md) · [82](../issues/82-markdown-notizen.md) · [83](../issues/83-markdown-anker.md) · [84](../issues/84-markdown-kommentar.md) · [85](../issues/85-markdown-reviewleiste.md) · [86](../issues/86-markdown-auftrag.md) · [87](../issues/87-markdown-uebergabe.md) · [88](../issues/88-markdown-nachpruefen.md)

## Gemeinsame Prüfung

Bei sichtbaren Änderungen sind B im [Clickdummy](../prototype/markdown-experience/index.html), Q64–Q76 und die beiden Sprachkataloge maßgeblich. Den Dummy nicht als Produktionscode übernehmen. Für jedes Ticket die genannten Fälle reproduzierbar prüfen und Ergebnisse festhalten. Tests unter tests/unit/ spiegeln die Quelle, gemeinsame Beispiele liegen unter fixtures/markdown/. Die Leistungsmessungen aus Q77 separat mit Hardware und Dokumentgröße protokollieren.

Vor dem Abhaken npm run check ausführen und Fehlschläge mit Ausgabe unter Comments dokumentieren. Vor dem Verschieben zusätzlich npm run quality:change prüfen. Erfolgreich umgesetzte Tickets gehen in die Prüfspalte. Die eigentliche Abnahme bleibt beim Review oder Nutzer.

## Direkte Umsetzung

Der Nutzer hat die direkte Umsetzung der 56 Aufgaben auf `codex/markdown-workspace` ab `1c8990e5` gewählt. Der Branch bleibt zur Prüfung stehen. Die Karten sind nach der Triage für Agenten freigegeben. Keine der Aufgaben hat einen externen Blocker. Die [Ticketübersicht](markdown-experience-map.md) enthält die einzelnen Abhängigkeiten.

Die Tabelle nennt den frühesten Start und die erwarteten Berührungspunkte. Jeder Auftrag nutzt einen eigenen Worktree und das verfügbare Codex-Modell. Überlappende Änderungen innerhalb einer Welle werden nacheinander integriert. Abweichungen und Ergebnisse stehen in den jeweiligen Tickets.

| Welle | Ticket und Arbeitsbereich |
| --- | --- |
| 1 | 34 fixtures/markdown und Vorschautests · 35 preview/markdown, run-job und render-job · 43 preview/renderer und render.worker · 61 main/explorer und Dateiindex |
| 2 | 36 preview/markdown und Aufrufer der Vorschau · 44 explorer/preview und Vorschauvertrag · 82 Reviewdateien und Statusmodell |
| 3 | 37 MarkdownView und FilePreviewContent · 59 preview/link und use-open-file |
| 4 | 38 FilePreviewBar · 41 preview/frontmatter und MarkdownView · 62 Linkziele und Auswahl |
| 5 | 39 Einstellungen, Aa und Schriften · 42 Workspace und Dateivorschau · 57 Gliederung und Dateivorschau · 65 FilePreviewCode und Editoradapter |
| 6 | 40 MarkdownView und Farbtokens · 58 Abschnitte und Quelltextsprung · 60 view-history und Lesestelle · 66 FilePreview und Moduswahl · 70 Editorbefehle und Formatleiste · 71 Blockauswahl im Editor · 72 Vervollständigung und Index · 74 Editorzustand und lokale Entwürfe |
| 7 | 45 Visuelle Tests und Messprotokoll · 67 Layout der Dateivorschau · 69 use-rendered-preview und Entwurf · 77 Historie und lokale Ablage · 81 Textauswahl und Kopie |
| 8 | 46 Codeblöcke und Kopieraktionen · 47 Tabellen und Zwischenablage · 48 Explorer, Bildzugriff und Vorschau · 51 preview/diagram und Diagrammansicht · 52 Blockzitate und Callouts · 53 Markdown-it und Fußnoten · 54 Formeln und dynamischer Import · 55 HTML-Freigabeliste · 68 Scrollabgleich und Blockzuordnung · 75 Dateiwächter und Abschnittsmarkierung · 78 Vergleichsbasis und Git |
| 9 | 49 Bildfreigabe, Einstellungen und Hauptprozess · 50 Bilddialog · 56 Aufgaben und Editorentwurf · 63 Zielvorschau und Rückverweise · 64 Dokumentensuche und Befehle · 73 Dateiablage und Bildschreiber · 76 Editorzustand und Konfliktdialog · 79 Diff-Ansicht und Quelltextvergleich · 83 Anker und Abschnittszuordnung |
| 10 | 80 Änderungsaktionen und Speicherprüfung · 84 Rückmeldungseingabe und Randmarker · 89 Dateivertrag und Schreibgrenze |
| 11 | 85 Seitenleiste und Filter |
| 12 | 86 Auftragsvorschau |
| 13 | 87 Sessionübergabe und Vergleichsstand |
| 14 | 88 Nachprüfung und Rückmeldungen |
| 15 | 90 Native Übergabe an Codex nach lokaler Integration von PR 34 |

Der Nutzer hat den ursprünglichen Umfang von 56 Tickets um [Ticket 90](../issues/90-markdown-native-sessions.md) ergänzt. Die 57. Aufgabe baut auf der lokalen Zusammenführung mit dem Stand `ca887adc7` auf. Der Zielbranch bleibt `codex/markdown-workspace`. Der PR auf GitHub bleibt davon unberührt.
