# Tickets zur Markdown-Erfahrung

[Umsetzungsplan](markdown-experience-plan.md) · [Entscheidungen](markdown-experience.md) · [Clickdummy](../prototype/markdown-experience/index.html)

Q93–Q98 regeln Umfang, Auslieferung, Zuschnitt und Prototyp für alle Stufen. Q99 legt B als gemeinsame visuelle Referenz fest. Die Blocker sind Nummern im Bereich Dateien und Vorschau.

## M1 · Reader

| Ticket | Entscheidungen | Blockiert durch |
| --- | --- | --- |
| [34 · Referenzdokumente für die Vorschau](../issues/34-markdown-galerie.md) | Q91, Q92, Q100 | – |
| [35 · Markdown-Blöcke den Quellzeilen zuordnen](../issues/35-markdown-quellbereiche.md) | Q88, Q90 | – |
| [36 · Darstellung je Ansicht begrenzen](../issues/36-markdown-profile.md) | Q3, Q81, Q89 | 35 |
| [37 · Lesefläche im Stil von Workspace gestalten](../issues/37-markdown-workspace.md) | Q1, Q6, Q7, Q8, Q61, Q64, Q66, Q69, Q74, Q99 | 34, 36 |
| [38 · Dokumentaktionen in einer Leiste bündeln](../issues/38-markdown-leiste.md) | Q4, Q62, Q63, Q71, Q72, Q73 | 37 |
| [39 · Schrift und Lesebreite einstellen](../issues/39-markdown-darstellung.md) | Q7, Q8, Q12, Q67, Q84 | 38 |
| [40 · Minimap, Light und Paper für Dokumente](../issues/40-markdown-themes.md) | Q64, Q65, Q66, Q75 | 39 |
| [41 · Titel und Eigenschaften lesbar darstellen](../issues/41-markdown-eigenschaften.md) | Q22, Q68, Q76 | 37 |
| [42 · Fokusmodus mit sicherer Rückkehr](../issues/42-markdown-fokus.md) | Q11, Q63, Q70, Q75 | 38 |
| [43 · Renderaufträge begrenzen und wiederverwenden](../issues/43-markdown-worker.md) | Q77, Q79, Q80, Q90 | – |
| [44 · Große Markdown-Dateien abgestuft lesen](../issues/44-markdown-gross.md) | Q76, Q77, Q78, Q79 | 35, 43 |
| [45 · Workspace als ersten Meilenstein prüfen](../issues/45-markdown-reader-pruefen.md) | Q75, Q77, Q92, Q95, Q100 | 40, 41, 42, 44 |

## M2 · Markdown-Elemente

| Ticket | Entscheidungen | Blockiert durch |
| --- | --- | --- |
| [46 · Codeblöcke bedienen und kopieren](../issues/46-markdown-code.md) | Q13, Q14, Q71, Q72 | 45 |
| [47 · Breite Tabellen sortieren und exportieren](../issues/47-markdown-tabellen.md) | Q15, Q74 | 45 |
| [48 · Projektbilder innerhalb der Umgebung laden](../issues/48-markdown-bildquelle.md) | Q16, Q81, Q83 | 45 |
| [49 · Externe Bilder bewusst freigeben](../issues/49-markdown-bildfreigabe.md) | Q16, Q82, Q84 | 48 |
| [50 · Bilder im Dokument vergrößern](../issues/50-markdown-bildbetrachter.md) | Q17, Q75 | 48 |
| [51 · Mermaid lesen und exportieren](../issues/51-markdown-diagramme.md) | Q18, Q81, Q84 | 45 |
| [52 · Callouts und klappbare Hinweise](../issues/52-markdown-hinweise.md) | Q19, Q75 | 45 |
| [53 · Erweiterte Markdown-Syntax darstellen](../issues/53-markdown-syntax.md) | Q21, Q81 | 45 |
| [54 · Mathematik offline mit KaTeX anzeigen](../issues/54-markdown-formeln.md) | Q21, Q84, Q90 | 45 |
| [55 · Ausgewählte HTML-Elemente zulassen](../issues/55-markdown-html.md) | Q21, Q81, Q90 | 45 |
| [56 · Aufgaben in der Vorschau abhaken](../issues/56-markdown-checklisten.md) | Q20, Q89 | 53 |

## M3 · Navigation

| Ticket | Entscheidungen | Blockiert durch |
| --- | --- | --- |
| [57 · Gliederung und Abschnittspfad](../issues/57-markdown-gliederung.md) | Q9, Q10, Q73 | 35, 38 |
| [58 · Abschnitte ein- und ausklappen](../issues/58-markdown-falten.md) | Q26, Q27, Q72 | 57 |
| [59 · Lokale Links und Zeilenbereiche öffnen](../issues/59-markdown-ziele.md) | Q23, Q24, Q83 | 35, 36 |
| [60 · Leseposition und Sprungverlauf erhalten](../issues/60-markdown-verlauf.md) | Q10, Q24 | 57, 59 |
| [61 · Markdown-Verweise lokal indexieren](../issues/61-markdown-index.md) | Q28, Q32, Q86 | – |
| [62 · Wikilinks auflösen und defekte Ziele erklären](../issues/62-markdown-wikilinks.md) | Q23, Q29 | 59, 61 |
| [63 · Linkvorschau und Rückverweise anbieten](../issues/63-markdown-linkvorschau.md) | Q25, Q28 | 48, 62 |
| [64 · Text und Überschriften durchsuchen](../issues/64-markdown-suche.md) | Q30, Q31 | 46, 58, 60 |

## M4 · Editor

| Ticket | Entscheidungen | Blockiert durch |
| --- | --- | --- |
| [65 · Markdown-Quelltext in CodeMirror bearbeiten](../issues/65-markdown-editor.md) | Q5, Q52, Q90 | 35, 38 |
| [66 · Zwischen Lesen, Split und Quelle wechseln](../issues/66-markdown-modi.md) | Q47, Q48 | 65 |
| [67 · Geteilte Ansicht anpassen](../issues/67-markdown-teilung.md) | Q49, Q73 | 66 |
| [68 · Scrollposition an Textblöcken ausrichten](../issues/68-markdown-synchronisation.md) | Q50 | 67 |
| [69 · Entwürfe unmittelbar darstellen](../issues/69-markdown-live.md) | Q51, Q77, Q79 | 43, 66 |
| [70 · Formatierungsleiste und Schreibunterstützung](../issues/70-markdown-format.md) | Q53, Q54 | 65 |
| [71 · Blöcke mit Slash einfügen](../issues/71-markdown-blockauswahl.md) | Q55 | 65 |
| [72 · Links und Sprachen vervollständigen](../issues/72-markdown-vervollstaendigung.md) | Q57, Q83 | 62, 65 |
| [73 · Bilder aus Zwischenablage und Ablage einfügen](../issues/73-markdown-einfuegen.md) | Q56, Q83 | 48, 65 |

## M5 · Dokumentänderungen

| Ticket | Entscheidungen | Blockiert durch |
| --- | --- | --- |
| [74 · Ungespeicherte Entwürfe wiederherstellen](../issues/74-markdown-entwurf.md) | Q58, Q87 | 65 |
| [75 · Externe Änderungen im Reader verfolgen](../issues/75-markdown-aenderungen.md) | Q42 | 35, 69 |
| [76 · Abweichende Fassungen zusammenführen](../issues/76-markdown-konflikt.md) | Q59 | 74, 75 |
| [77 · Lokale Historie begrenzen und wiederherstellen](../issues/77-markdown-historie.md) | Q60, Q87 | 74 |
| [78 · Vergleichsstände je Dokument auswählen](../issues/78-markdown-basis.md) | Q44 | 77 |
| [79 · Prosa und Quelltext vergleichen](../issues/79-markdown-vergleich.md) | Q43 | 75, 78 |
| [80 · Änderungen prüfen oder gezielt zurücknehmen](../issues/80-markdown-ruecknahme.md) | Q45 | 76, 79 |
| [89 · Schreibgrenze für große Markdown-Dateien prüfen](../issues/89-markdown-schreibgrenze.md) | Q77, Q78 | 44, 76 |

## M6 · Agenten-Review

| Ticket | Entscheidungen | Blockiert durch |
| --- | --- | --- |
| [81 · Textauswahl mit Aktionen ergänzen](../issues/81-markdown-auswahl.md) | Q26, Q33 | 66 |
| [82 · Rückmeldungen separat im Projekt speichern](../issues/82-markdown-notizen.md) | Q35, Q36, Q37 | 35 |
| [83 · Rückmeldungen nach Änderungen wiederfinden](../issues/83-markdown-anker.md) | Q38 | 75, 82 |
| [84 · Rückmeldung direkt am Text schreiben](../issues/84-markdown-kommentar.md) | Q33, Q34, Q35 | 81, 83 |
| [85 · Rückmeldungen filtern und auswählen](../issues/85-markdown-reviewleiste.md) | Q39 | 57, 84 |
| [86 · Prüfbaren Auftrag aus Rückmeldungen erstellen](../issues/86-markdown-auftrag.md) | Q41, Q85 | 85 |
| [87 · Rückmeldungen bewusst an Claude übergeben](../issues/87-markdown-uebergabe.md) | Q26, Q40, Q46, Q85 | 78, 86 |
| [88 · Überarbeitungen mit Rückmeldungen prüfen](../issues/88-markdown-nachpruefen.md) | Q2, Q36, Q43, Q45, Q100 | 80, 87 |
| [90 · Markdown-Review an native Agenten-Sessions übergeben](../issues/90-markdown-native-sessions.md) | Nachtrag zu Q40, Q46, Q85 | 87, 88 |
