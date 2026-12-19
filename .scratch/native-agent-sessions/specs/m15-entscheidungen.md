# M15 · Beschlossene Produkt- und Architekturentscheidungen

## Gemeinsame visuelle Abnahme · D49–D54

17. Dezember 2026 · Die gemeinsame Gestaltung und die korrigierten Integrationswege D50–D54 sind im [Clickdummy](../prototype/m15/README.md) abschließend visuell abgenommen. Die technischen Abnahmekriterien bleiben offen.

| Entscheidung | Verbindliches Verhalten | Tickets |
| --- | --- | --- |
| D49 | Reviews ist ein Detailreiter neben Sessions. Der ordnerweite Backlog und die gefilterte Ansicht greifen auf dieselbe Prüfliste und Prüfseite aus PR #68 zu. | 76, 77 |
| D50 | Jedes Projekt behält seine eigene rechte Ansicht und seine Entwürfe. Beim Wechsel ist der bisherige Empfänger im neuen Projekt nicht sendebereit. | 53, 58, 60 |
| D51 | Direkt am Eingabefeld steht die tatsächliche Sessionarbeitskopie. Bei Abweichung ist die aktuelle Arbeitskopie zusätzlich sichtbar. Kein automatischer Wechsel und kein zusätzlicher Pflichtdialog. | 58, 75 |
| D52 | Die Einzelentscheidung entfernt das Ticket aus einer bestehenden Serie. Eine pausierte Serie wartet auf ausdrückliches Fortsetzen. Nur innerhalb des aktiven Serienablaufs geht es automatisch weiter. | 77 |
| D53 | Beim Rücksprung entscheidet die aktuelle Fensterbreite über die Sichtbarkeit. Im schmalen Fenster bleiben Entwurf und Hinweis erhalten, der Fokus kehrt zur sichtbaren Ticketzeile zurück. | 53, 76, 77 |
| D54 | Startort, aktuelle Rolle und tatsächlich verwendete Fassung getrennt ausweisen. Ein abgelöster Entwurf ohne Übermittlung erhält keinen Versionsbeleg. Widerruf hat Vorrang vor früherer Freigabe. | 58, 60, 63 |

[Gesamtprüfung 73](../issues/73-m15-gesamtpruefung.md) prüft diese Regeln zusammen.

## D47 und D48 · Nativer Schnellstart und Sessions im Detail

17. Dezember 2026 · Bei nativem Standard öffnet „+ Neue Session“ unmittelbar einen neuen Chat im gemeinsamen rechten Seitenbereich. Der zulässige Grundkontext des ausgewählten Arbeitsstands ist als lokaler Anhang vorbereitet. „Teile deine Gedanken“ lädt zur ersten Nachricht ein. Die Anhänge werden erst beim ausdrücklichen Senden übermittelt. Der Tab „Sessions“ führt direkt zu den zugehörigen Chats. Siehe [Ticket 58](../issues/58-aktivierung.md) und [Clickdummy](../prototype/m15/README.md).

Der vorliegende Entwurf verwendet die erste Aktion „Mit Kontext senden“ als Bestätigung der sichtbaren Auswahl gemäß D22. D50–D54 präzisieren Empfänger, Rückweg und bisherige Verwendung.

## D46 · Arbeitsstände übernimmt die Worktree-Ansicht

17. Dezember 2026 · Ein gemeinsamer Ribbon-Einstieg „Arbeitsstände“ ersetzt die zwei getrennten Bereiche. Worktrees bleiben als eigenständige Arbeitskopien mit ihren bisherigen Funktionen erhalten. Der Wechsel der Navigation allein darf keine bestehende Nutzung unterbrechen.

Im [Weg 02](../prototype/m15/clickdummy.html#2) stehen die aufklappbare Worktree-Gruppe, die wechselseitige optionale Zuordnung und die explizite Auswahl der Arbeitskopie zur Verfügung. Die gemeinsame Gestaltung ist abgenommen. [ADR 0032](../../../docs/adr/0032-arbeitsstaende-und-worktrees.md) hält die Kompatibilitätsanforderungen fest.

## Ergänzung aus der visuellen Abnahme

Die Wege 02–05, 07 und 09 des [Clickdummys](../prototype/m15/README.md) sind visuell angenommen. Für 01, 06, 08 und 10 sind folgende Regeln beschlossen. Die erneute Prüfung im Prototyp ersetzt weder die Nutzerabnahme dieser Wege noch einen technischen Nachweis im Produkt.

| Beschluss | Weg | Darstellung und Verhalten |
| --- | --- | --- |
| D42 | 01 | Bei leerer Aufgabenliste „Noch keine Aufgaben“ ohne Balken anzeigen. Bei bearbeitbarem Stand das Anlegen einer Aufgabe anbieten. |
| D43 | 06 | Eigene oder andere Fassung direkt und gleichwertig wählen. Kombinieren öffnet einen editierbaren Entwurf. |
| D44 | 08 | Im Markdown-Konflikt lokal, extern oder kombiniert wählen. Keine Vorauswahl. Erst nach Entscheidung je Konflikt den Abgleich gesondert bestätigen. Technische Kennungen sind eingeklappt. |
| D45 | 10 | Nach endgültiger Löschung den Namen kurz lokal bestätigen. Die Anzeige erzeugt keinen dauerhaft gespeicherten Verweis. |

## Grundlagen D01–D41

16. Dezember 2026 · D01–D19 entsprechen E01–E19 im [ersten Review](m15-produkt-und-architekturreview.md). D20–D29 präzisieren die sechs P0-Prinzipien, D30–D41 die sechs P1-Prinzipien. Die Nummern gelten innerhalb von M15. Die Beschlüsse beschreiben das Soll. Die [Produktspezifikation](../spec.md#m15--dauerhaft-bearbeitbare-arbeitsstände) enthält den Nutzerablauf. Die ADRs halten Begründung, Grenzen und technische Folgen fest.

| Beschluss | Verbindliche Regel | Details |
| --- | --- | --- |
| D01 (E01) | Dauerhaft bearbeitbarer Arbeitsstand über Sessions, Agenten und Neustarts hinweg. | [Produkt](../spec.md#m15--dauerhaft-bearbeitbare-arbeitsstände) · [ADR 0027](../../../docs/adr/0027-arbeitsstand-und-projekt.md) |
| D02 (E02) | Mehrere benannte Stände je Projekt mit optionalen Feature-, Ticket- und Branchverknüpfungen. | [Produkt](../spec.md#m15--dauerhaft-bearbeitbare-arbeitsstände) · [ADR 0027](../../../docs/adr/0027-arbeitsstand-und-projekt.md) |
| D03 (E03) | Autonomie und Bestätigung je Arbeitsstand und Inhalt konfigurierbar. | [Produkt](../spec.md#schreibrechte-und-änderungshistorie) · [ADR 0029](../../../docs/adr/0029-freigaben-und-herkunft.md) |
| D04 (E04) | Unabhängige Beiträge zusammenführen, Konflikte und offene Entwürfe erhalten. | [Produkt](../spec.md#gleichzeitige-änderungen) · [ADR 0028](../../../docs/adr/0028-revisionen-und-loeschung.md) |
| D05 (E05) | Privat, lokal, kostenlos und offline nutzbar. Markdown optional, Multiplayer später. | [Produkt](../spec.md#speicherung-und-freigabe) · [ADR 0028](../../../docs/adr/0028-revisionen-und-loeschung.md) |
| D06 (E06) | Ribbon, linke Liste, Haupteditor, Chat und vorhandenes rechtes Sidepanel nutzen. | [Produkt](../spec.md#arbeitsstände-in-der-oberfläche) · [ADR 0027](../../../docs/adr/0027-arbeitsstand-und-projekt.md) |
| D07 (E07) | Bestätigter Grundkontext mit gezieltem Nachladen und bewusster Auswahl von Gesprächsauszügen. | [Produkt](../spec.md#arbeitsstand-im-agentenkontext) · [ADR 0029](../../../docs/adr/0029-freigaben-und-herkunft.md) |
| D08 (E08) | Ereignisse und manuelle Prüfung dem ursprünglichen Stand zuordnen. | [Produkt](../spec.md#aktualisierung-bei-ereignissen-und-meilensteinen) · [ADR 0027](../../../docs/adr/0027-arbeitsstand-und-projekt.md) |
| D09 (E09) | Technische Fakten und Agentenbeiträge unterscheiden. Aus bestehenden Sessions rückwirkend anlegen. | [Produkt](../spec.md#arbeitsstand-erstellen-und-ergänzen) · [ADR 0027](../../../docs/adr/0027-arbeitsstand-und-projekt.md) |
| D10 (E10) | Vorschlag nach Ticket, Feature, Branch oder Worktree, dann letzter Verwendung. Schnellstart frei lassen. | [Produkt](../spec.md#zuordnung-beim-sessionstart) · [ADR 0027](../../../docs/adr/0027-arbeitsstand-und-projekt.md) |
| D11 (E11) | Aktiv, pausiert, abgeschlossen und archiviert. Nur der Nutzer bestätigt den Abschluss. | [Produkt](../spec.md#lebenszyklus-eines-arbeitsstands) · [ADR 0027](../../../docs/adr/0027-arbeitsstand-und-projekt.md) |
| D12 (E12) | Höchstens ein Schreibziel je Session und mehrere ausdrücklich gewählte Lesequellen, auch projektübergreifend. | [Produkt](../spec.md#arbeitsstand-im-agentenkontext) · [ADR 0027](../../../docs/adr/0027-arbeitsstand-und-projekt.md) |
| D13 (E13) | Versionen vergleichen, Meilensteine benennen, ganz oder teilweise als neue Version wiederherstellen. | [Produkt](../spec.md#versionen-und-meilensteine) · [ADR 0028](../../../docs/adr/0028-revisionen-und-loeschung.md) |
| D14 (E14) | Dynamische oder feste Quellen wählen und tatsächlich verwendete Fassungen belegen. | [Produkt](../spec.md#versionswahl-für-wissensquellen) · [ADR 0029](../../../docs/adr/0029-freigaben-und-herkunft.md) |
| D15 (E15) | Bidirektionaler Markdown-Austausch mit Vorschau, Bestätigung und Konfliktauflösung. | [Produkt](../spec.md#speicherung-und-freigabe) · [ADR 0030](../../../docs/adr/0030-markdown-abgleich.md) |
| D16 (E16) | Elf Standardabschnitte, sechs Vorlagen und frei anpassbare Darstellung. | [Produkt](../spec.md#struktur-und-vorlagen) · [ADR 0027](../../../docs/adr/0027-arbeitsstand-und-projekt.md) |
| D17 (E17) | Agentenzugriff und Export getrennt regeln. Ausblenden ändert keine Rechte. | [Produkt](../spec.md#freigaben-pro-abschnitt) · [ADR 0029](../../../docs/adr/0029-freigaben-und-herkunft.md) |
| D18 (E18) | Gemeinsame Schnittstelle mit nativen Werkzeugen, optionalem lokalem MCP und kontrollierter Textübergabe. | [Produkt](../spec.md#anbieterunabhängiger-zugriff-auf-arbeitsstände) · [ADR 0029](../../../docs/adr/0029-freigaben-und-herkunft.md) |
| D19 (E19) | Widerrufbare Sessionfreigabe und optional dauerhaftes Lesen für denselben Agenten und dasselbe Konto. | [Produkt](../spec.md#geltungsdauer-der-agentenfreigaben) · [ADR 0029](../../../docs/adr/0029-freigaben-und-herkunft.md) |
| D20 | Privat, Nur lesen, Vorschlagen und Bearbeiten als vier Stufen. | [Produkt](../spec.md#freigaben-pro-abschnitt) · [ADR 0029](../../../docs/adr/0029-freigaben-und-herkunft.md) |
| D21 | Direkte Bearbeitung auch für Architektur und Anforderungen bewusst zulassen. Bestätigungsregeln separat prüfen. | [Produkt](../spec.md#schreibrechte-und-änderungshistorie) · [ADR 0029](../../../docs/adr/0029-freigaben-und-herkunft.md) |
| D22 | Grundkontext mit dem nächsten ausdrücklich gesendeten Auftrag übergeben. | [Produkt](../spec.md#arbeitsstand-im-agentenkontext) · [ADR 0029](../../../docs/adr/0029-freigaben-und-herkunft.md) |
| D23 | Auf Eintragsebene gegen die Ausgangsversion zusammenführen. | [Produkt](../spec.md#gleichzeitige-änderungen) · [ADR 0028](../../../docs/adr/0028-revisionen-und-loeschung.md) |
| D24 | SQLite für den privaten transaktionalen Bestand bevorzugen, Eignung vor Festlegung belegen. | [Produkt](../spec.md#versionen-und-meilensteine) · [ADR 0028](../../../docs/adr/0028-revisionen-und-loeschung.md) |
| D25 | Heutige Rechte auch auf historische Fassungen und feste Quellen anwenden. | [Produkt](../spec.md#freigaben-pro-abschnitt) · [ADR 0029](../../../docs/adr/0029-freigaben-und-herkunft.md) |
| D26 | Stabile bedeutungsfreie Kennungen in Markdown-Kommentaren verwenden. | [Produkt](../spec.md#speicherung-und-freigabe) · [ADR 0030](../../../docs/adr/0030-markdown-abgleich.md) |
| D27 | Gemeinsame Basis, lokale Fassung und Datei vor dem bestätigten Abgleich vergleichen. | [Produkt](../spec.md#speicherung-und-freigabe) · [ADR 0030](../../../docs/adr/0030-markdown-abgleich.md) |
| D28 | Ein Anwendungsdienst autorisiert alle Zugangswege. | [Produkt](../spec.md#anbieterunabhängiger-zugriff-auf-arbeitsstände) · [ADR 0029](../../../docs/adr/0029-freigaben-und-herkunft.md) |
| D29 | Private Ablage außerhalb des Repositorys. Grenzen gegenüber fremden Prozessen und Kopien in Dokumentation und ADR offenlegen, nicht als Hinweissatz in der Oberfläche (geändert 18.12.2026). | [Produkt](../spec.md#anbieterunabhängiger-zugriff-auf-arbeitsstände) · [ADR 0029](../../../docs/adr/0029-freigaben-und-herkunft.md) |
| D30 | Eindeutig zusammengehörige Worktrees teilen das Projekt, unabhängige Klone bleiben getrennt. | [Produkt](../spec.md#projekt-und-arbeitskopie) · [ADR 0027](../../../docs/adr/0027-arbeitsstand-und-projekt.md) |
| D31 | Mehrdeutige Zuordnungen begründet zur Wahl stellen und Dateiverweise nach Arbeitskopie auflösen. | [Produkt](../spec.md#zuordnung-beim-sessionstart) · [ADR 0027](../../../docs/adr/0027-arbeitsstand-und-projekt.md) |
| D32 | Automatische Fortschreibung bei Pause und Abschluss aussetzen. Sessions erhalten, Ergebnisse zur Prüfung anbieten. | [Produkt](../spec.md#pause-wiederaufnahme-und-laufende-sessions) · [ADR 0027](../../../docs/adr/0027-arbeitsstand-und-projekt.md) |
| D33 | Aktive Quellen dynamisch, übrige fest vorbelegen. Bestehende Wahl erhalten. | [Produkt](../spec.md#versionswahl-für-wissensquellen) · [ADR 0027](../../../docs/adr/0027-arbeitsstand-und-projekt.md) |
| D34 | Fachliche Abschnittsart unabhängig von der Darstellung erhalten. Eigene Abschnitte beginnen privat. | [Produkt](../spec.md#aufgaben-und-fortschritt) · [ADR 0027](../../../docs/adr/0027-arbeitsstand-und-projekt.md) |
| D35 | Priorität an Aufgaben binden, Fortschritt aus bestätigten Fakten ableiten, Board-Abnahme getrennt halten. | [Produkt](../spec.md#aufgaben-und-fortschritt) · [ADR 0027](../../../docs/adr/0027-arbeitsstand-und-projekt.md) |
| D36 | Vor der Zusammenfassung filtern, Herkunft auf Dokumentebene erhalten, Rechteänderungen beachten. | [Produkt](../spec.md#zusammenfassungen-und-herkunft) · [ADR 0029](../../../docs/adr/0029-freigaben-und-herkunft.md) |
| D37 | Bewusst redigierte und geprüfte Texte separat freigeben können. | [Produkt](../spec.md#zusammenfassungen-und-herkunft) · [ADR 0029](../../../docs/adr/0029-freigaben-und-herkunft.md) |
| D38 | Archivierung reversibel halten und endgültige lokale Löschung einschließlich Historie separat bestätigen. | [Produkt](../spec.md#aufbewahrung-und-endgültiges-löschen) · [ADR 0028](../../../docs/adr/0028-revisionen-und-loeschung.md) |
| D39 | Keine automatische altersbedingte Löschung. Externe Kopien gesondert behandeln. | [Produkt](../spec.md#aufbewahrung-und-endgültiges-löschen) · [ADR 0028](../../../docs/adr/0028-revisionen-und-loeschung.md) |
| D40 | Gemeldet, geschätzt, zuletzt bekannt und unbekannt unterscheiden. | [Produkt](../spec.md#kontextanzeige-und-verdichtung) · [ADR 0031](../../../docs/adr/0031-kontext-und-verdichtung.md) |
| D41 | Verdichtung und neuer Chat getrennt anbieten. Konfigurierbare Hinweise bei 70, 85 und 95 Prozent. Keine ungefragte Verdichtung durch Minimap. | [Produkt](../spec.md#kontextanzeige-und-verdichtung) · [ADR 0031](../../../docs/adr/0031-kontext-und-verdichtung.md) |

## Widerspruchsprüfung

Die zwölf Konflikte aus beiden Runden sind auf Produktebene geklärt. Bei der Auslegung der früheren Formulierungen gelten folgende Präzisierungen.

| Thema | Verbindliche Auslegung |
| --- | --- |
| P0-01 · D03, D17, D20–D21 | „Nur lesen“ schließt Vorschläge aus. „Vorschlagen“ erlaubt offene Beiträge. Selbst bei „Bearbeiten“ greift jede vorgeschriebene Bestätigung. Zusätzliche Quellen bleiben schreibgeschützt. |
| P0-02 · D07, D10, D19, D22 | Ein Vorschlag aktiviert nichts. Ein dauerhaftes Leserecht bestätigt keine Übermittlung. Die automatische Beigabe erfolgt mit dem nächsten ausdrücklich gesendeten Auftrag. |
| P0-03 · D04, D08–D09, D23–D24 | Automation und manuelle Bearbeitung teilen die Versionsprüfung. Mehrere Sessions dürfen am selben Stand arbeiten. Die Regel gegen mehrere Prozesse mit Schreibzugriff auf dieselbe Session bleibt erhalten. |
| P0-04 · D13–D14, D25, D38 | Fest ist die Fassung. Rechte bleiben aktuell. Dauerhafte Meilensteine überleben normale Bearbeitung und Archivierung, enden aber mit bestätigter endgültiger Löschung. |
| P0-05 · D15, D26–D27 | Externe Änderungen sind Daten. Kennungen dienen der Zuordnung und verleihen keine Rechte. Vor Bestätigung darf keine Seite überschrieben werden. |
| P0-06 · D05, D18–D19, D28–D29 | Zugriffskontrolle gilt für Minimap. Eine bewusst exportierte Datei und bereits gesendete Inhalte liegen auch außerhalb dieses Schutzes. |
| P1-01 · D01–D02, D30–D31 | Gemeinsames Projekt und konkrete Arbeitskopie getrennt behandeln. Installiertes Git und ein initialisiertes Repository sind unterschiedliche Voraussetzungen. |
| P1-02 · D11–D12, D32–D33 | Pausieren sperrt die Fortschreibung durch Agenten, beendet keine Session und ändert keine bestehende Versionswahl. Die dynamische Wahl ist keine automatische Übermittlung. |
| P1-03 · D03, D16, D34–D35 | Vorschläge betreffen die Planung offener Aufgaben. Ein belegter Abschluss darf als Fortschritt erscheinen. Er ändert keinen Boardstatus. |
| P1-04 · D17, D25, D36–D37 | Eine Ableitung erbt die Einschränkungen ihrer Quellen. Nur eine bewusst geprüfte eigenständige Fassung kann separat freigegeben werden. |
| P1-05 · D13, D38–D39 | Eine Wiederherstellung aus dem Archiv ist reversibel. Nach endgültiger Löschung belegt ein Verweis nur noch das Fehlen der Quelle. Externe Kopien bleiben separat. |
| P1-06 · D07, D40–D41 | Übermittelt ist nicht gleich aktuell im Kontext enthalten. Warnungen starten keinen Auftrag. Eine Anbieterautomatik ist von einer durch Minimap angeforderten Verdichtung getrennt. |

## Nachentscheidungen nach der Gesamtprüfung

19. Dezember 2026 · Vom Nutzer nach der Gesamtprüfung entschieden.

| Nr. | Beschluss | Bezug |
| --- | --- | --- |
| N1 | D29 ohne Hinweissatz: Die Grenzen gegenüber fremden Prozessen und Kopien stehen in Dokumentation und ADR, nicht in der Oberfläche. | D29, S-40 |
| N2 | Eine freigegebene redigierte Fassung mit unklarer Herkunft ist gesperrt, bis der Nutzer die Quelle neu bestätigt. | 64.2, S-38 |
| N3 | Gesprächsauszüge sind in M15 keine Wissensquelle. | 63.3, D07, S-39 |
| N4 | Übermittelt, Belegt und Abgerechnet stehen als drei getrennte benannte Werte; kein Hinweissatz. | 65.2, 37.01, S-48 |
| N5 | Ein Speicherfehler vor dem Start beim Anbieter gilt als abgelehnt, der Anhang bleibt; erst danach gilt der Ausgang als ungewiss. | D22, 63, 65, 70 |

## Geltung und verbleibende Nachweise

Der [Ticketzuschnitt](m15-ticketzuschnitt.md) ist eine Planungsgrundlage. [37](../issues/37-kontext.md) braucht die Messzustände und Schwellen aus D40–D41. [38](../issues/38-verdichten.md) trennt die Nachweise für native Verdichtung und bestätigte Fortsetzung. Bei [39](../issues/39-arbeitsstand.md) bedeutet „automatisch“ in der Übergabe D22. Die Versionsvorgaben sind um D33 zu ergänzen. Freigaben, Herkunft, Lebenszyklus und Löschung brauchen bei der späteren Ticketaufteilung eigene Prüffälle. Die 61 bisherigen Kriterien sind keine vollständige Abnahme der neu präzisierten Regeln.

Vor der technischen Freigabe offen bleiben der Nachweis der Projektzuordnung bei Umzügen, die Speicherqualifikation einschließlich Sicherungen, die konkrete Markdown-Syntax und der Pfad, sichere Dateizielprüfung unter Konkurrenz sowie Identität und Fähigkeiten je Anbieter. Kein Beschluss garantiert, dass ein bestimmter Adapter diese Fähigkeiten bereits besitzt. Der Clickdummy, Umsetzung, Ticketabnahme, M16 und M17 liegen außerhalb dieses Beschlussstands.
