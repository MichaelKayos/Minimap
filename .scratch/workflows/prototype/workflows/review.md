# Workflows · Produktprüfung und Nacharbeit

[Prototyp](clickdummy.html) · [Rundgang](README.md) · [Entscheidungen](../../spec.md)

Geprüft am 12.12.2026 gegen den Ausgangsstand `bb69a85a6`. Zwei unabhängige Impeccable-Prüfungen für Gestaltung und Detektor, eine eigene Dialogprüfung sowie Integrationsprüfungen in Edge. Anschließend getrennte Bearbeitung von Canvas, Ausführung und Dialogen und ein gemeinsamer Durchgang für Bedienung und Konsistenz. Die Zahlen beschreiben den Prototyp. Es gab keine Nutzerstudie.

## Ergebnis

Die wichtigste Änderung betrifft die Entscheidung in [Lauf 42](clickdummy.html#de&run=42&dialog=respond). Der Nutzer kann die simulierte Spezifikation lesen und sieht die Ziele beider Wege. Er wählt die Antwort ausdrücklich. Nach einer Ablehnung zeigt die Aktivität die Entscheidung, während das Modell die betroffenen Schritte wieder zur Bearbeitung vorsieht. Ein Neustart erhält die alte Historie und bekommt eine eigene Nummer.

### Vergleich

| Beobachtung | Vorher | Nachher |
|---|---:|---:|
| Heuristische Einschätzung | 23/40 | 29/40 |
| Vollständige Karten bei 1280 × 900 | 6 | 9 |
| Vollständige Karten bei 1030 × 900 | 4 | 6 |
| Vollständige Karten bei 700 × 900 | 4 | 6 |
| Kartenhöhe bei diesen drei Breiten | 233–234 px | 202 px |
| Dialogzustände mit verknüpftem Titel | 0/44 | 45/45 |
| Primäraktion beim Öffnen unter dem sichtbaren Rand bei 390 × 520 | 2 | 0 |

Bibliothek mit 31 Definitionen, pro Fenstergröße identische Ergebnisse in Deutsch und Englisch. Die Karte zählt nur bei vollständig sichtbarer Unterkante. Die zweite heuristische Einschätzung erfolgte nach Integration der Arbeiten. Die anschließend behobenen Restbefunde wurden nicht erneut bepunktet. Der neue Dialog bestätigt den Neustart.

| Nielsen-Heuristik | Vorher | Nachher | Schwerpunkt |
|---|---:|---:|---|
| Status | 2 | 3 | F3, F4, F8 |
| Sprache und Arbeitswelt | 3 | 3 | F1, F11 |
| Kontrolle | 2 | 3 | F1, F5 |
| Konsistenz | 2 | 3 | F1, F6, F9 |
| Fehlervermeidung | 2 | 3 | F2, F6, F7 |
| Wiedererkennen | 3 | 3 | F2, F10 |
| Effizienz | 2 | 3 | F5, F12 |
| Ästhetik | 3 | 3 | F12, F13 |
| Fehlerbehebung | 2 | 2 | F7, F14 |
| Hilfe | 2 | 3 | F10, F14 |

## Befunde und Maßnahmen

Die erste Prüfung ergab 14 Gestaltungsbefunde. Vier zusätzliche Befunde stammen aus der Dialog- und Integrationsprüfung. P1 bezeichnet erhebliche Schwierigkeiten, P2 behebbare Reibung, P3 Feinschliff. Kein beobachteter P0. F9 bleibt eine offene Produktentscheidung. Die übrigen Maßnahmen wurden im Prototyp bearbeitet.

| ID | Priorität | Stelle | Befund | Maßnahme |
|---|---|---|---|---|
| F1 | P1 | Monitor | Zurücksetzen wechselt von #42 in die Simulation. | Simulation trennen und Neustart aus der Quellfassung bestätigen. |
| F2 | P1 | Antwort | Freigabe ist vorausgewählt, Kontext und Folgen fehlen. | Ergebnis zeigen und Entscheidung verlangen. |
| F3 | P1 | Aktivität | Beide Antworten ergeben denselben Eintrag. | Entscheidung und Ziel nennen. |
| F4 | P1 | Schleife | Überholte Ergebnisse bleiben abgeschlossen. | Betroffene Schritte zur erneuten Bearbeitung markieren. |
| F5 | P1 | Tastatur | Knotenauswahl verliert Fokus. | Fokus halten und Inspektor direkt erreichbar machen. |
| F6 | P1 | Veröffentlichung | Alle Rechte werden bei Veröffentlichung verlangt. | Fassung und Aktivierung trennen, lokal einzeln zustimmen. |
| F7 | P1 | Abgleich | Bestätigung ohne Beleg. | Letzten sicheren Stand und beobachtete Wirkung zeigen. |
| F8 | P1 | Zoom | Statuswort und zugänglicher Name fehlen. | Kompakte Statusübersicht und Knotennamen ergänzen. |
| F9 | P2 | SPEC Q78 | Farbzuordnung des Endzustands offen. | Beendete Schritte neutral darstellen. |
| F10 | P2 | Einstieg | Nächste Aktion bei leerer Fläche unklar. | Startereignis und Einzelschritt direkt anbieten. |
| F11 | P2 | Version | Vorschau nennt v1.2 statt v1.3. | Zielversion vorab berechnen. |
| F12 | P2 | Inspektor | Laufsteuerung unterhalb der sichtbaren Fläche. | Aktivität gruppieren und Steuerung erreichbar halten. |
| F13 | P3 | Aufgabe | Test steht isoliert unter der Aktionsreihe. | Vorschau und Test paarweise anordnen. |
| F14 | P2 | Freigabe | Fehlendes Recht bleibt unbenannt. | Fehlende Erlaubnis samt Aufgabe und Abhilfe anzeigen. |
| F15 | P1 | Löschen | Löschen entfernt aktive und historische Läufe. | Bei vorhandenen Läufen nur archivieren. |
| F16 | P1 | Dialoge | 44 Zustände ohne programmatischen Namen, bei zwei Zuständen Primäraktion außerhalb des sichtbaren Bereichs. | Dialog mit Überschrift verknüpfen und Inhalt separat scrollen. |
| F17 | P1 | Abbrechen | Worktree-Entfernung ist vorausgewählt. | Auswirkungen nennen und getrennte Zustimmung verlangen. |
| F18 | P2 | Navigation | Zurück aus der KI-Vorschau verliert Eingaben. | Entwurf beim Zurückgehen erhalten. |

## Produktperspektiven

| Perspektive | Beobachtung und Konsequenz |
|---|---|
| Nutzen und Nachfrage | Der Ablauf Umsetzung, Prüfung und Überarbeitung ist durchspielbar. Weiter offen ist der Mehrwert gegenüber einer geordneten Vorlagenliste. Beim nächsten Nutzertest denselben Fall zweimal durchführen und Eingaben, Pflegezeit und ausgelassene Prüfungen zählen. |
| Einstieg und Orientierung | Die Bibliothek zeigt die echte Struktur. Start in leerer Fläche, Auffinden von Vorlagen, Rückkehr zur Liste und Filterrücksetzung sind direkt möglich. |
| Parallele Arbeit | Eine Person mit mehreren Sessions kann Handlungsbedarf erkennen und zu einer Rückfrage springen. Der Monitor trennt die Laufnummer vom Test. Eine neue Ausführung behält die Quellfassung. |
| Aufmerksamkeit | Vorher verfehlte der Monitor fünf von acht Prüfpunkten zur kognitiven Last. Fünf gleichwertige Aktionen konkurrierten mit der Antwort. Nachweise liegen jetzt unter „Laufdaten“. Die anstehende Entscheidung und die Laufsteuerung sind separat erreichbar. |
| Agenten und Inbox | Profile, Postfächer und interaktive Sessions sind im Beispiel unterscheidbar. Die Verfügbarkeit bleibt simuliert. Echte Rechte, Reservierungen und Nachrichtenkorrelation müssen mit Agent Inbox getestet werden. |
| Barrierefreiheit und Eingabegeräte | Knoten und Kanten lassen sich per Tastatur auswählen. F6 wechselt zwischen Auswahl und Eigenschaften. Bei kleinem Zoom ergänzt eine gruppierte Statusübersicht die Grafik. Keine Prüfung mit realem Screenreader. |
| Sprache und Platz | Acht Kombinationen aus Sprache und Fenstergröße decken auch die längeren deutschen Beschriftungen ab. Frei benannte Variablen, Prompts und Shell-Pipelines dürfen beim Sprachwechsel nicht zerfallen. |
| Vertrauen und Datenschutz | Lokale Zustimmung erst beim Start. Keine vorgewählte Freigabe, keine voreingestellte Löschung des Worktrees. Die Modellfreigabe löst keine Ausführung aus. Alle Daten sind Beispiele. Keine Prüfung einer echten Berechtigungsgrenze. |
| Fehlerbehandlung und Betrieb | Ein unsicheres Ergebnis fordert Abgleich. Wiederholung, Neustart und Abzweigung haben verschiedene Folgen. Keine echte Absturzwiederherstellung oder Garantie einmaliger Ausführung. |
| Zusammenarbeit und Versionierung | Modelle mit Laufhistorie können archiviert werden. Der Vergleich unterscheidet geänderte Felder, Kanten und Layout. Verteilte Übernahme, Abhängigkeitssperren und echte Git-Änderungen bleiben offen. |
| BPMN und Interoperabilität | Export und Import sind auf einen Demonstrationsausschnitt begrenzt. Kein vollständiger Austausch von Diagrammgeometrie, Erweiterungen oder Ausführungsregeln. Vor einer Kompatibilitätszusage Fremddateien prüfen. |
| KI und Automatisierung | Die Vorschau zeigt Hinzufügen, Entfernen und Layout getrennt. Antworten sind vordefiniert. Freie KI-Erzeugung, echte Agentensteuerung und Kostenmessung sind nicht nachgewiesen. |
| Leistung und Skalierung | 31 Definitionen und lange Titel geprüft. Keine belastbare Aussage über große Prozessgraphen, Laufzeit, Speicher oder Hunderte gleichzeitige Sessions. |

## Prüfumfang

- Je 45 Zustände in zwei Sprachen bei 1280 × 900, 1030 × 900, 700 × 900 und 390 × 520 ergeben 360 Öffnungen. Geprüft wurden benannte Dialoge, sichtbare anfängliche Fokusziele, horizontaler Überlauf und Erreichbarkeit primärer Aktionen. Kein Fehler in diesen Messungen. Zusätzliche Sichtprüfung aller 45 Zustände anhand deutscher Bildschirmaufnahmen.
- Dialoge für Anlage, Benennung, Duplikat, Aktionen, Löschschutz, Dokumentation, Austausch, Versionen, KI, Agenten, Inbox, Sessions, Arbeitsbereich, Features, Dateiausschnitt, Verbindungen, Folgeschritte, Variablen, Promptbearbeitung, Test, Veröffentlichung, Start, Validierung, Neustart, Laufdaten, Stopp, Abbruch und sechs Reaktionsvarianten.
- Durchgeklickt wurden unter anderem eine neue Definition, Drag-and-drop, Verbindung, Rückgängig, KI-Vorschlag, Import der Beispieldatei, Wiederherstellen einer Version, Freigabe und Revision, neun Simulationsszenarien, Rechteentzug, Neustart, Abbruch, Archivierung, Tastaturwechsel und Sprachwechsel. Die Dialogmatrix ist keine vollständige Prüfung aller möglichen Eingabekombinationen.
- Impeccable-Quellprüfung vor und nach der Überarbeitung ohne Treffer. Der Browserdetektor meldete im Ausgangsstand den grauen Zähler auf der Auswahlfarbe und die kleine Größenstufe im Entscheidungsdialog. Der Zähler erreichte 5,66:1. Die Schriftgröße folgt dem bestehenden System. Gewicht, Gruppierung und Entscheidungskontext waren hier wichtiger als eine größere Überschrift. Edge lief in separaten Testfenstern ohne sichtbare Einblendung im Nutzerfenster.
- Die Produktionsanwendung blieb unverändert. Kein Ticket verschoben und keine Umsetzungsfreigabe erteilt.

## Offene Entscheidungen vor dem Produktbau

1. Q78 benennt Laufzustände, aber keine endgültige Zuordnung aller Farben. Im Entwurf ist abgeschlossen neutral, bereit grün, Handlungsbedarf bernsteinfarben, laufend blau und ein Fehler rot.
2. Welche reale Information muss vor der Freigabe aus einem Agentenergebnis sichtbar sein? Im Beispiel gibt es einen kurzen Auszug aus der Spezifikation.
3. Welche Belege reichen nach einem Verbindungsabbruch für eine sichere Fortsetzung? Im Entwurf werden letzter Prüfpunkt, Session und Ergebnis gezeigt. Konkrete Nachweise hängen von der jeweiligen Aktion ab.
