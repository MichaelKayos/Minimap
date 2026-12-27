# Validierung

Stand 23.12.2026. Drei Ebenen, von der Regel bis zur App. **Nicht geprüft** ist ein vollständiger Lauf mit echten Agenten und echten Entscheidungen; das bleibt für den ersten Einsatz.

| Ebene | Was echt ist | Was gestellt ist | Nachweis |
| --- | --- | --- | --- |
| Ablauf | BPMN-Dateien, Leser, Modellprüfung, Ablaufsteuerung | Antworten | `tests/unit/shared/workflows/bpmn/wertstrom.test.ts` |
| Lauf in der App | zusätzlich Bibliothek, Veröffentlichung, Freigaben, Journal, Teilläufe, Neustart | Arbeit der Agenten, Antworten. Im Hauptlauf laufen nur Verfeinerung und Wirkung durch, für alle acht ist der Startplan mit den Rechten der App geprüft | `tests/unit/main/workflows/monitor/wertstrom.test.ts` |
| Oberfläche | Dev-App mit eigenem Profil und Beispielordner | nichts gestartet | Von Hand am 22.12.2026: alle acht in der Bibliothek; Lieferung, Lösung und Hotfix im Editor; Hotfix „Keine Probleme gefunden“ und Simulation gestartet. Das war vor dem Umbau nach der Prüfung |

## Szenarien

Alle acht laufen auf der Ebene „Ablauf“. Dazu spielt der Test jede Bedingung jeder Phase mit `fast` und `standard` bis zum Ende.

| # | Szenario | Weg | Geprüfter Rücksprung oder Abbruch |
| --- | --- | --- | --- |
| 1 | Neue Produktidee | Discovery → Lösung → Verfeinerung → Lieferung → Release → Wirkung | Erst weiter forschen, dann weiter. 1b: verwerfen, nichts wird gebaut |
| 2 | Neues Minimap-Feature | Lösung → Verfeinerung → Lieferung | Entwurf zurück, beide Prüfungen laufen erneut, Anforderungen bleiben |
| 3 | Kleiner Bugfix | Lieferung in sechs Schritten | Unabhängiger Beleg bleibt auch bei `fast` |
| 4 | Komplexe Architekturänderung | Lösung ohne Oberfläche → Verfeinerung → Lieferung | Untragfähige Architektur geht zurück zur Technik |
| 5 | Kritischer Produktionsfehler | Hotfix → Release | Unbelegte Korrektur zurück zum Weg; Störung im neuen Release führt erneut zum Hotfix. 5b: zurückziehen ohne Release |
| 6 | UX-Verbesserung nach Rückmeldung | Wirkung → Discovery → … → Wirkung | Verfehlte Wirkung öffnet die Discovery |
| 7 | Unterbrochene Session | Pause, Sicherung, Fortsetzen am selben Schritt | Neustart der App mitten in einer Phase: Phase und Hauptlauf gehen von selbst weiter |
| 8 | Geänderte Anforderung während der Umsetzung | Lieferung → Lösung → Verfeinerung → Lieferung | Gemergt wird nur einmal, nach der Änderung |

Dazu: „fertig“ mergt nicht ohne grüne CI und vollständige Belege, und ein Tippfehler fragt noch einmal.

## Was die Prüfung gefunden hat

Drei unabhängige Prüfungen durch Agenten ohne Vorwissen (Workflows, Skills, Skript und Tests). Behoben:

- **Lieferung und Hotfix wären in der App nie gestartet:** Fünf Schritte verlangten „Voll“, eine neue Session bekommt höchstens „Bearbeiten“. Der eigene Test hatte das mit zu großzügigen Rechten verdeckt; er nutzt jetzt die Regel der App.
- **Geprüft wurde nicht der gemergte Stand:** Nach den Prüfungen änderten Politur und Nachbesserung noch Code. Jetzt laufen sie auf dem letzten Commit und nach jeder Änderung erneut.
- **Entscheidungen gingen verloren:** Rückwege hielten Grund und Befunde nicht fest, und G7 bis G9 standen erst nach dem Merge auf einem toten Branch.
- **Übergabe vor der Freigabe:** Die Verfeinerung konnte Tickets vor G6 an den Autopilot geben.
- **Hotfix am falschen Gegenstand:** Er arbeitete am ursprünglichen Plan statt am Bug-Ticket.
- **Die Spur meldete „Keine Lücke“ bei null Belegen** und zählte ungültige Belege. Beides korrigiert, die Regel für Belege ist gegen die App getestet.
- **Schwachstellen** hätten in ein öffentliches Ticket geraten können.

Eine zweite Prüfung nach dem Umbau fand keinen Blocker mehr, aber vier ernste Punkte, ebenfalls behoben: Tickets blieben nach G6 auf `needs-triage` und wären nicht gebaut worden; ohne grüne CI gab es keinen Ausgang für Menschen; G7 bis G9 konnten trotz fehlender Belege als erfüllt dastehen; Schwachstellen sind jetzt vom Hotfix-Lauf ausgenommen.

Beim Bauen gefunden:

- Eine parallele Verzweigung mit zwei Eingängen blockierte die Lösung bei jedem Profil. Korrigiert; „Prüfen“ meldet das seitdem ([Lücke 5](luecken.md)).
- Der Hauptlauf wertete zuerst Rückgaben der Phasen aus. Nach einem Neustart hätte er festgehangen. Darum führt jede Phase zur Wahl zurück. Die Ursache ist inzwischen behoben ([Lücke 2](luecken.md)).
- Ein Aufruf endete ohne Frist nach einer Minute. Alle Aufrufe tragen darum die längste Frist, knapp 25 Tage. Nötig ist sie nicht mehr.
- Die Beschreibungen der neuen Skills waren mit Doppelpunkt für den nativen Chat unlesbar. Die App liest solche Beschreibungen jetzt, auch bei den elf älteren Skills ([Lücke 7](luecken.md)).

## Grenzen

- Die Skills sind geschrieben und gegengelesen, aber noch nicht an echter Arbeit erprobt.
- Ob ein Agent einen Skill gut befolgt, sichern Gates und unabhängige Prüfung, kein Test.
- Eine Phase, die länger als knapp 25 Tage läuft, wird vom Hauptlauf abgebrochen. Einzeln gestartet hat sie keine Frist.
