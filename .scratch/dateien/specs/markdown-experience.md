---
title: "Markdown lesen, bearbeiten und prüfen"
description: "Projektdokumente im Kontext lesen, Änderungen nachvollziehen und Rückmeldungen gezielt an Claude übergeben."
---

# Markdown lesen, bearbeiten und prüfen

Stand 12. Dezember 2026. Nach neun Runden mit Q1–Q100 hat der Nutzer **B · Workspace** als gestalterische Grundlage gewählt. [Clickdummy](../prototype/markdown-experience/index.html) · [Prüfablauf](markdown-experience-review.md) · [Umsetzungsplan](markdown-experience-plan.md) · [Ticketübersicht](markdown-experience-map.md).

Für die Umsetzung gelten die Startwerte von B im Clickdummy als Konkretisierung von Q6–Q8 und Q12. Der Text nutzt die verfügbare Breite mit Seitenrändern, 15 px Schrift, 1,52 Zeilenhöhe und 24 px oberem Abstand. Die normale Lesespalte mit 16 px und 1,7 sowie die schmale Breite bleiben über Aa erreichbar. Eigene Einstellungen haben Vorrang. A und C dienen nur dem Vergleich im Prototyp.

## Produktziel

Nachtrag des Nutzers vom 12. Dezember 2026 zu Q40, Q46 und Q85. [PR 34](https://github.com/MichaelKayos/Minimap/pull/34) mit nativen Agenten-Sessions wird lokal in den Markdown-Branch übernommen. [Ticket 90](../issues/90-markdown-native-sessions.md) ergänzt den bestätigten Umfang um neue und bestehende Codex-Chats. Die Übergabe bereitet einen bearbeitbaren Entwurf vor. Erst der Nutzer sendet ihn aus dem nativen Chat. Das Ziel gehört zum Projektordner. Bereits belegte Entwürfe bleiben erhalten.

- **Q1** Lesbarkeit wie in Notion, vernetzte Navigation wie in Obsidian, Zurückhaltung wie in Linear. Maßgeblich bleibt [Minimaps Designsprache](../../../DESIGN.md).
- **Q2** Wichtigster Fall ist die Prüfung einer von Claude erstellten Spezifikation. Lange Dokumente und technische Inhalte müssen sich schnell erschließen lassen.
- **Q3** Gemeinsame Darstellung für Dateien, Chat, Tickets und Canvas mit passenden Funktionsprofilen nach Q89.
- **Q4** Die gesamte Dokumentansicht vom Öffnen bis zur Rückkehr in den Workspace gehört zum Plan.
- **Q5** Lesen, Quelltext und synchronisierte Teilung. Direkte Bearbeitung im gerenderten Text bleibt außerhalb des Umfangs, mit Ausnahme der Checklisten.

## Lesen

- **Q6** Großzügige Prosa, kompakte Tabellen, Metadaten und technische Blöcke.
- **Q7** Zentrierte Lesespalte, normal etwa 760–820 px mit etwa 75–85 Zeichen je Zeile, zusätzlich schmal und volle Breite. Die Auswahl bleibt lokal erhalten. Löst die alleinige Vorgabe aus [dateien/20](../issues/20-markdown-ganze-breite.md) ab.
- **Q8** H1–H4 mit 32/24/20/17 px und halbfetter Schrift, Fließtext 16 px bei 1,7 Zeilenhöhe, Absätze 16 px Abstand, Code 14 px, Metadaten 13 px. Mehr Luft vor Überschriften als danach, keine Linien unter H1/H2.
- **Q9** Rechte Gliederung aus Überschriften, hierarchisch klappbar, aktiver Abschnitt, Sprung per Klick. Bei kurzen Dokumenten verborgen, bei wenig Platz als Overlay, manuell umschaltbar.
- **Q10** Aktueller Abschnitt als anklickbarer Pfad, dezenter Fortschritt, letzte Leseposition, Zurück/Vor inklusive Sprungposition und Sprung zum Anfang. Bestehenden Fensterverlauf erweitern.
- **Q11** Fokusmodus per Taste oder Schalter blendet Explorer und Session-Kacheln aus. Reduzierte Leiste, optionale Gliederung. Esc schließt zuerst offene Dialoge, danach den Fokusmodus. Vorherige Anordnung wiederherstellen, Sessions laufen weiter.
- **Q12** Aa bietet 13–22 px, Sans/Serif/Mono, drei Breiten, drei Zeilenabstände, Theme und Zurücksetzen. Lokal für alle Markdown-Dateien merken, kompakte Ansichten ausnehmen.

## Elemente

- **Q13** Code mit Sprachlabel, optionalem Dateinamen, Hervorhebung, Kopieren mit Bestätigung, Umbruch, Zeilennummern und Vergrößern. Aktionen bei Hover und Fokus. Nummern bleiben aus der Zwischenablage.
- **Q14** Ab 30 Zeilen zunächst 15 zeigen, dezent auf Rest hinweisen und Gesamtzahl nennen. Global abschaltbar. Suche öffnet Treffer.
- **Q15** Tabellen mit festem Kopf, Zeilenfokus, Hinweis auf horizontales Scrollen, Großansicht, Zellkopie, Export als Markdown/CSV/TSV. Temporäre Sortierung zurücksetzbar, ohne Dateischreibzugriff.
- **Q16** Relative Projektbilder automatisch auflösen, externes HTTPS erst nach Freigabe. Eingebettete Daten begrenzen. Fehlende und blockierte Bilder mit Ursache und Alternativtext zeigen.
- **Q17** Bildbetrachter mit Zoom, Verschieben, Originalgröße, Einpassen, Bildwechsel, Kopie, lokalem Explorer-Sprung, Titel als Bildunterschrift und Esc.
- **Q18** Mermaid mit Theme, Zoom, Verschieben, Vollbild, Quelltextwechsel und -kopie, SVG-/PNG-Export. Fehler mit Quelle, Grund und soweit bekannt Position.
- **Q19** GitHub Alerts und Obsidian Callouts mit Icon, Beschriftung, dezenter Fläche und optionaler Klappsyntax. NOTE, TIP, IMPORTANT, WARNING, CAUTION, INFO, SUCCESS, QUESTION, BUG und EXAMPLE.
- **Q20** Abhaken verändert ausschließlich das Checkbox-Zeichen im aktuellen Entwurf oder in der geprüften Dateifassung. Fortschritt je Liste, Rückgängig, Konfliktschutz. Schreibgeschützt und gekürzt bleiben unveränderlich.
- **Q21** GitHub Flavored Markdown als Basis mit Tabellen, Aufgaben, Durchstreichen und Autolinks. Dazu Fußnotenvorschau, KaTeX, Markierungen, Details, Definitionslisten, Hoch-/Tiefstellung, Emoji-Kürzel, Wikilinks. Freigabeliste für details, summary und kbd gemäß Q81.
- **Q22** YAML als klappbare schreibgeschützte Eigenschaften mit Typen, Tags, Status, Datumswerten, Links und Rohansicht. Ungültige Eingaben bleiben lesbar.

## Navigation

- **Q23** Relative Pfade, #anker, datei.md#anker, Codeziele #L42 und #L42-L60, Ordner im Explorer. Wikilinks mit Dokument, Abschnitt und optionalem Anzeigenamen. Grenze ist die Umgebung.
- **Q24** Klick im Feld, Strg/Cmd-Klick daneben, Mittelklick daneben ohne Fokuswechsel, Kontextmenü per Rechtsklick. Vorhandene Felder berücksichtigen, Entwürfe schützen, Zurück/Vor mit Leseposition.
- **Q25** Abschaltbare Zielvorschau nach etwa 350 ms oder per Tastatur. Relevanter Abschnitt, Codeausschnitt, Bild oder Ordnerinhalt. Extern nur tatsächliche Zieladresse anzeigen.
- **Q26** An Überschriften klappen, Link oder Markdown kopieren, Quelle anspringen und Kontext an Claude übergeben.
- **Q27** Einzelne oder alle Abschnitte und Ebenen einklappen. Ausgeblendete Unterabschnitte zählen. Zustand je Dokument lokal merken, für Treffer automatisch öffnen.
- **Q28** Optionaler Bereich am Dokumentende für ein- und ausgehende Links mit Kontext, lokal im Hintergrund ermittelt.
- **Q29** Defekte Ziele gestrichelt markieren, Ursache und ähnliche Ziele anbieten, mehrdeutige Treffer auswählen lassen, bewusste Neuanlage ermöglichen. Übersicht in der Leiste, keine automatische Reparatur.
- **Q30** Strg/Cmd+F durchsucht im Reader den dargestellten Inhalt einschließlich klappbarer Bereiche, im Editor die Quelle. Sofortige Hervorhebung, Zähler, Vor/Zurück, Großschreibung, ganze Wörter, reguläre Ausdrücke, Scrollmarken.
- **Q31** Unscharfe Überschriftensuche mit Ebene und Tastaturvorschau. Esc stellt die Ausgangsposition wieder her.
- **Q32** Kein Dokumentgraph in diesem Vorhaben.

## Rückmeldungen und Review

- **Q33** Nach abgeschlossener Auswahl erscheint optional eine Leiste für Rückmeldung, Frage, Änderungsauftrag, Session-Kontext, Markdown-/Textkopie und Quelltextsprung.
- **Q34** Dezente Textmarkierung und Randindikator mit beidseitiger Navigation zwischen Text und Rückmeldung.
- **Q35** Kommentar als Standard, außerdem Frage, Änderungswunsch, Problem und Vorschlag.
- **Q36** Offen → Zur Prüfung → Erledigt. Wiederöffnen möglich. Claude darf zur Prüfung vorlegen. Nur der Nutzer schließt ab.
- **Q37** Je Rückmeldung eine Markdown-Datei unter `.minimap/reviews/notes/`. Vor dem ersten Schreiben auf mögliche Git-Weitergabe hinweisen. Dokument unverändert lassen.
- **Q38** Zitat, Überschriftenpfad, Kontext davor und danach, Zeilenbereich und Version festhalten. Eindeutige Verschiebung neu verankern, ähnliche Treffer vorschlagen, mehrdeutige manuell zuordnen und gelöschte kennzeichnen. Rückmeldung erhalten.
- **Q39** Gliederung und Rückmeldungen teilen die rechte Leiste. Filter für Status und Art, Einzel- und Sammelauswahl offener Punkte.
- **Q40** Editierbare Übergabe an bestehende oder neue Session oder als Prompt-Kopie. Session-Zustand prüfen, nie zwei schreibende Prozesse in einer Session.
- **Q41** Auftrag enthält Datei, Abschnitt, Zeilen, Zitat, Art, Rückmeldung und optionale Ergänzungen. Fragen zuerst erklären, Änderungen gezielt ausführen, übrige Inhalte erhalten.
- **Q42** Externe Änderungen ohne Konflikt live übernehmen. Position stabilisieren, geänderte Abschnitte markieren und zählen. Sprung zur nächsten Änderung, keine Dialogserie.
- **Q43** Gerenderter Wortvergleich mit Absätzen, Überschriften, Tabellen, Listen und Rückmeldungen. Alternativ Quelltext nebeneinander mit Zeilennummern, Hervorhebung und Navigation.
- **Q44** Vergleich seit Öffnen, letztem Review, Übergabe, gegen Git HEAD oder einen benannten lokalen Stand. Fehlende Basen kenntlich machen.
- **Q45** Einzeln oder gesammelt als geprüft markieren, erneut kommentieren oder gezielt zurücknehmen. Sichtung ändert keine Datei. Rücknahme prüft den aktuellen Stand und ist umkehrbar.
- **Q46** Kompakter Fragedialog zur Auswahl mit Session-Wahl. Unterhaltung verbleibt in der Session.

## Bearbeiten

- **Q47** Lesen als Vorgabe, Split und Quelltext gleichwertig erreichbar. Standard global einstellbar. Position beim Wechsel erhalten.
- **Q48** Abschaltbarer Doppelklick, Kontextmenü und Kürzel springen zur entsprechenden Quelle im letzten Bearbeitungsmodus. Interaktive Elemente ausnehmen, Rückweg erhalten.
- **Q49** Editor links, Vorschau rechts. Trenner verschiebbar, Doppelklick halbiert, Seiten tauschbar, auch übereinander. Verhältnis merken, Seite maximierbar, schmale Felder berücksichtigen.
- **Q50** Bidirektionale abschaltbare Synchronisation über Überschriften, Absätze und Codeblöcke. Aktiven Absatz hervorheben, Eingabeseite führt.
- **Q51** Ungespeicherte Eingabe sofort priorisieren, Vorschau gewöhnlich unter 100 ms. Diagramme nach Schreibpause, Position und interaktive Zustände erhalten.
- **Q52** CodeMirror 6 technisch prüfen. Syntaxfarben, Zeilennummern, Einrückung, Klammerpaare, Faltung, Mehrfachauswahl, Suchen/Ersetzen, Rückgängig/Wiederholen, Umbruch, aktive Zeile und optionale Leerzeichenanzeige. Wiederverwendung ermöglichen.
- **Q53** Optionale Formatleiste für Überschriften, Hervorhebungen, Links, Bilder, Listen, Aufgaben, Zitate, Code und Tabellen. Strg+B/I/K/E und Strg+Alt+1–6 vorab auf Kollisionen und Plattformkonventionen prüfen.
- **Q54** Einzeln abschaltbare Hilfen für Listen, Nummerierung, Aufgaben, Zitate, Codezäune, Einzüge, Tabellennavigation mit Tab, URL über Auswahl und Umschließen markierter Texte.
- **Q55** Abschaltbare, durchsuchbare Blockauswahl bei / am Anfang einer leeren Zeile. Platzhalter einsetzen, Pfade und Code ausnehmen.
- **Q56** Bilder per Einfügen oder Ziehen. Standard neben der Datei unter `assets/<Dokumentname>/`, konfigurierbar, benennbar und kollisionsfrei. Relativer Link, kein automatisches Löschen.
- **Q57** Vervollständigung für Wikilinks, Pfade, lokale und fremde Überschriften, Bilder und Codeblocksprachen.
- **Q58** Strg/Cmd+S sofort, globale automatische Speicherung nach Pause respektieren, anfangs aus. Ungespeichert anzeigen. Lokalen Entwurf nach Absturz anbieten.
- **Q59** Drei-Wege-Vergleich mit gemeinsamer Basis. Ohne Entwurf neu laden, getrennte Änderungen zur Zusammenführung anbieten, Überschneidungen manuell auflösen. Bei Löschung Entwurf retten, bei eindeutiger Umbenennung Wechsel anbieten. Automatik pausiert, vor Schreiben erneut prüfen.
- **Q60** Begrenzte lokale Historie außerhalb des Repositorys mit automatischen Sicherungen, benannten Ständen, Vorschau, Vergleich, gesicherter Wiederherstellung, Löschung und Abschaltung.

## Gestaltung

- **Q61** Durchgängige Fläche ohne Papierkarte, Schatten oder Zierrahmen. Der Text führt.
- **Q62** Eine adaptive Leiste mit Pfad und Änderungsstatus links, Moduswahl mittig, Aa, Rückmeldungen, Gliederung, Fokus und Überlauf rechts. Seltene Aktionen zuerst ins Menü.
- **Q63** Dokumentleiste erreichbar halten, im Fokus automatisch ausblendbar. Formatleiste und Statuszeile im Editor. Aktionen per Hover und Fokus, Auswahlleiste bei Selektion, Fortschritt beim Scrollen, Indikatoren bei Rückmeldungen.
- **Q64** Bestehende Tokens aus DESIGN.md verwenden und semantische Tokens für Dokument, Markierungen, Rückmeldungen und Vergleich ergänzen.
- **Q65** Minimap als Standard, optional Light oder warmes Paper im Dokument. App-Rahmen unverändert.
- **Q66** Neutrale Überschriften, blaue Links, abgesetzter Inline-Code, feine Zitatlinie, dezente Callouts, warme Kommentare, Plus/Minus und Farbe für Änderungen.
- **Q67** Inter, Source Serif 4 und JetBrains Mono nach Lizenz- und Größenprüfung lokal bereitstellen. App-Schrift für Bedienelemente.
- **Q68** Erste H1 als Titel behandeln, gleiche YAML-Angabe nicht verdoppeln. Optionale Lesezeit und Wortzahl, kompakte Eigenschaften. Keinen Titel erfinden.
- **Q69** Ausgewogene Überschriften, optionale sprachabhängige Trennung, ausgerichtete Listen und Checkboxen, konsistente Blockabstände, umbruchfähige Pfade und Sonderzeichen. Quelle unverändert.
- **Q70** Richtwerte in ms für Hover 100, Aktionen 120, Menüs 150, Faltung 180, Seitenleiste 200, Abschnittssprung 200–300. Reduzierte Bewegung respektieren.
- **Q71** Bestätigung direkt an Aktion, kurzer Zielhinweis, sichtbarer Speicherzustand. Globale Meldungen nur ausnahmsweise.
- **Q72** Keine Layoutsprünge durch Fokus, Hover oder temporäre Aktionen. Bild- und Diagrammplatz früh reservieren.
- **Q73** Feldbreite entscheidet. Über 1200 px großzügig, 900–1200 kompakt, 600–899 mit Overlay, 400–599 mit reduzierter Leiste und Rändern, darunter kompaktes Menü.
- **Q74** Breite Tabellen, Code, Diagramme und Bilder dürfen die Lesespalte bis zur Feldgrenze überschreiten.
- **Q75** WCAG 2.2 AA anstreben. Vollständige Tastaturbedienung, Fokus, Semantik, Screenreader, Kontrast, 200 % Zoom, Wort neben Statusfarbe und Alternative zu Hover prüfen.
- **Q76** Leere Datei mit Einstieg, Ladezustand, verständliche Fehler bei YAML, Bild, Link und Diagramm. Bei Renderfehler Quelle erhalten. Schreibschutz eindeutig anzeigen.

## Betrieb und technische Grenzen

- **Q77** Messziele auf noch zu dokumentierender Referenzhardware. Gewöhnliches Öffnen unter 150 ms, 1000 Zeilen unter 300 ms, Moduswechsel und Vorschau unter 100 ms, Suche und Eingabereaktion unter 50 ms, Scrollen mit 60 FPS. Lesbaren Text vor Medien zeigen. Keine bereits gemessenen Zusagen.
- **Q78** Bis 1 MiB vollständig, darüber bis 5 MiB Zusatzfunktionen verzögert, darüber bis 20 MiB großer Lesemodus, darüber begrenzte Vorschau mit Hinweis. Schreibgrenze erst nach Speicher- und Leistungstests von 1 auf 5 MiB erhöhen.
- **Q79** Abschnittsweises Rendern nach Messung. Sichtbares priorisieren, Medien später laden, unveränderte Blöcke erhalten, veraltete Aufträge stoppen. Keine Einbußen bei Suche, Auswahl und Kopie.
- **Q80** Begrenzter RAM-Cache für Dokumente, Code und Diagramme. Bei Änderungen invalidieren, beim Schließen der Umgebung freigeben. Kein dauerhafter Rendercache.
- **Q81** Alle Dokumente als fremde Daten behandeln. Kein Skript, fremder Frame, beliebiges CSS, automatische Systemaktion oder Erweiterung von Claude-Rechten. HTML eng begrenzen, SVG, Mermaid und Mathematik isoliert prüfen.
- **Q82** Externe Bilder zunächst sperren. Einmal für die Ansicht laden, Domain für diese Umgebung erlauben oder blockieren. Widerruf anbieten. Keine Anmeldedaten oder lokalen Pfade übertragen.
- **Q83** Umgebung auch bei symbolischen Links für Öffnen, Vorschau, Bilder, Index und Vorschläge einhalten. Blockaden erklären.
- **Q84** Alle Kernfunktionen einschließlich Fonts, Editor und Suche offline nutzbar. Netz nur für bewusst angeforderte externe Inhalte oder Agentenaktionen.
- **Q85** Nutzerauftrag von zitiertem Dokumenttext trennen. Prüffähiger Prompt und bewusste Übergabe. Dokumente starten keine Session und führen keine Befehle aus.
- **Q86** Lokaler inkrementeller Index mit Pfaden, Überschriften und Linkbeziehungen einschließlich .scratch, Spezifikationen und ADRs. Git-Interna, Abhängigkeiten, Buildprodukte und standardmäßig ignorierte Dateien ausnehmen. Reviewdaten getrennt behandeln.
- **Q87** Automatische Historie konfigurierbar, standardmäßig 30 Tage, maximal 50 Stände je Datei und 250 MiB je Umgebung. Älteste automatische Stände zuerst entfernen. Benannte Stände und Rückmeldungen bis zur bewussten Löschung, Entwürfe bis zur Wiederherstellung oder Löschung.
- **Q88** Gemeinsame Dokumentstruktur mit Quellbereichen für Darstellung, Navigation, Scrollabgleich, Änderungen und Rückmeldungen. Bestehende [Architektur](../../../docs/architecture.md) und Worker nutzen.
- **Q89** Datei, Chat, Ticket und Canvas teilen Typografie, Code, Tabellen, Callouts, Diagramme, Bilder und Navigation bei eindeutigem Kontext. Nur Dateien erhalten Gliederung, Editor, Review, Historie und klickbare Aufgaben. Agent-Inbox bleibt reduziert.
- **Q90** Markdown-it, Shiki und bestehende Diagramme weiterverwenden. CodeMirror 6, KaTeX, Diff und HTML-Bereinigung auf Lizenz, Wartbarkeit und Einstiegsbudget prüfen. Große Abhängigkeiten verzögert laden.
- **Q91** Testgalerie unter fixtures/markdown/ für Typografie, README, Spezifikation, Code, Tabellen, Diagramme, Mathematik, Callouts, Bilder, Aufgaben, Frontmatter, Links, Review, Barrierefreiheit, Grenzfälle und große Datei.
- **Q92** Visuelle Regressionen für Themes, Feldbreiten, lange Blöcke, verschachtelte Listen, Fokus, Hover, Kommentare, Diff, Fehler und Zoom prüfen. Funktionstests, Messungen und manuelle Abnahme mit Projektdokumenten ergänzen.

## Lieferung

- **Q93** Vollständige Vision einschließlich Agenten-Review.
- **Q94** Sechs Stufen in der unten festgehaltenen Reihenfolge. Sicherheit, Barrierefreiheit, Performance, deutsche und englische Texte sowie Tests in jeder Stufe.
- **Q95** Jede Stufe eigenständig abnehmen und nutzbar ausliefern. Erster Nutzen bereits mit dem Reader.
- **Q96** Ein Plan im Bereich Dateien und Vorschau. Historische Tickets erhalten. Abhängigkeiten stehen in der Ticketübersicht.
- **Q97** Schätzung von 52–71 einzeln prüfbaren Tickets. Jeweils Nutzen, Verhalten, Q-Bezug, Abhängigkeiten, Kriterien, Grenzfälle, Tests und ggf. Prototyp angeben.
- **Q98** Vor der Implementierung interaktiven Prototyp mit echten Dokumenten prüfen. Keine echten Dateiänderungen oder Claude-Aufträge.
- **Q99** A Editorial, B Workspace und C Adaptive am selben Inhalt vergleichen. Gewählt wurde B Workspace.
- **Q100** Abnahme anhand der zehn Ergebnisse im [Prüfablauf](markdown-experience-review.md).

| Stufe | Ergebnis und Umfang | Schätzung |
| --- | --- | --- |
| M1 | Reader mit Dokumentmodell, Typografie, Breite, Leiste, Themes, Fokus, Eigenschaften und Testgalerie | 10–13 |
| M2 | Code, Tabellen, Bilder, Lightbox, Diagramme, Formeln, Callouts, Aufgaben und weitere Syntax | 10–14 |
| M3 | Gliederung, Sprünge, Links, Vorschauen, Backlinks, Suche und Index | 8–11 |
| M4 | Editor mit Split, Formatierung, Blockauswahl, Vervollständigung und Bildern | 9–12 |
| M5 | Live-Änderungen, Konflikte, Entwürfe, Historie, Diff und Rücknahme | 7–10 |
| M6 | Auswahl, verankerte Rückmeldungen, Übergabe, Fragen, Status und Nachprüfung | 8–11 |
