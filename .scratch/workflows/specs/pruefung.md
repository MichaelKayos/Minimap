# Workflows · Übergabe zur Prüfung

Am 12.12.2026 hat der Nutzer den überarbeiteten Entwurf abgenommen. Der Auftrag für den Zweig `codex/workflows` umfasst die 22 ausführbaren Tickets des [Lieferplans](umsetzung.md). Die vier zurückgestellten Tickets sind im Plan enthalten. Die Prüfung umfasst die Änderungen ab `d255e9ffb`. Die letzten Änderungen am Produkt liegen in `da525ed96`.

[Bedienung](../../../docs/workflows.md) · [Austausch](../../../docs/workflows-austausch.md) · [Produktentscheidungen](../spec.md) · [Referenzentwurf](../prototype/workflows/clickdummy.html)

## Umfang und Grenzen

- Der Editor verwendet dieselbe Zeichenfläche und Bedienung wie die Dateivorschau. Das BPMN-Modell ist vom JSON-Canvas-Dokument und vom Ticket-Board getrennt. Standard-XML ist für den Diagrammaustausch gedacht. Eine allgemeine BPMN-Konformität ist nicht nachgewiesen. Nicht unterstützte Modelle werden abgewiesen.
- Für die Übergabe an ein anderes Projekt enthält das Minimap-Paket ein versioniertes JSON-Manifest. Das Paket ist eine einzelne Datei mit Endung `.workflow.json`. Lokale Freigaben, Sitzungsdaten und Geheimniswerte bleiben lokal. Gebundene Teilprozesse müssen am Ziel eindeutig vorliegen.
- Eine veröffentlichte Fassung ist unveränderlich. Lokale Berechtigungen bleiben widerrufbar. Ein geänderter Stand unter derselben Versionsbezeichnung darf keine Freigabe erben.
- Der aktuelle Anbieter kann den wirksamen Modus bestehender interaktiver Sessions nicht bestätigen. Deshalb erfordert die Zustellung an eine solche Session Vollzugriff direkt an der Aufgabe und eine ausdrückliche Bestätigung je Aufruf. Der Dialog nennt Ziel, Arbeitsordner, Lauf, Schritt und Anweisung. Abbrechen ist voreingestellt. Der manuelle Weg bleibt verfügbar.
- Ein unbekannter Verbrauch ist keine Nullmessung. Bei einem festen Kosten- oder Tokenlimit können Aktionen ohne verlässliche Schätzung gesperrt bleiben. Lokale Aktionen ohne Modellkosten berücksichtigen einen Nullwert.
- Einzeltests sind auf geeignete Aktionen beschränkt. Kein stiller Start eines ganzen Teilprozesses, keine Git-Aktion oder Kompensation aus einem Einzeltest. Ausgaben aus isolierten Arbeitskopien werden ohne erratene Links zum Hauptprojekt angezeigt.
- Drittanbieter, Agenten und externe Veröffentlichung wurden mit Testadaptern geprüft. Keine echten Prompts, Zugangsdaten, Netzwerkanfragen an Dritte oder Pull Requests für die Abnahme. Der Versand unterstützt öffentliche HTTPS-Ziele über IPv4 und GitHub-Entwürfe auf vorhandenen Remote-Zweigen. Kein selbsttätiger Push.
- Manuelle und lokal aktivierte Abläufe setzen ein offenes Projekt voraus. Verwaltete Agenten und ihre Inbox-V2-Rechte (21), Umstellung des Autopilot-Wächters (24), MCP (25) und verteilte Übernahme (26) folgen separat.

## Befunde der unabhängigen Prüfung

| Risiko | Geprüfte Korrektur |
|---|---|
| Fremde Session oder Eingabe während der Zustellung | Reservierung vor der Bestätigung, erneute Prüfung vor Eingabe und Enter, keine zweite Zustellung einer bereits übergebenen Frage |
| Überholte Rechte | Dateibindung der Freigabe, Prüfung nach asynchroner Vorbereitung und unmittelbar vor Wirkung |
| Unterbrochene Arbeit | Verknüpfte Kinder im selben Journalvorgang stoppen, auch nach Neustart. Unabhängige Kopien bleiben selbstständig. |
| Verdeckte Schreibwirkung | Isolationsanzeige und Ausführung verwenden dieselbe Vererbung. Bei Konflikten bleiben Dateien erhalten. |
| Ereignisschleifen | Übergänge, Zuordnung und Zyklen vor Aktivierung und beim Auslösen prüfen |
| Unvollständige Modelle | Start je Gültigkeitsbereich, Fehlerpfade, Aufgabenregeln und gebundene Aufrufe prüfen |
| Offenlegung von Geheimnissen | Lokale Referenzen, geschützte Werte und Prüfung vor Aufnahme ins Journal. Freitexte vor Weitergabe weiterhin kontrollieren. |

Die drei unabhängigen Perspektiven waren Spezifikation, Integration und Projektkonventionen. Bei der Nachprüfung waren die 88 Kriterien im Code beziehungsweise in den Tests nachvollziehbar. Kein offener P1 aus der letzten Prüfung. Die Produktprüfung durch den Nutzer steht noch aus.

## Automatisierte Prüfung

- `npm run check` auf `da525ed96` erfolgreich. 823 Dateien, 9.379 bestandene Tests und 34 übersprungene Tests. Build, Einstiegslimit, Typprüfung, Lint, Architektur und Qualitätsprüfung bestanden.
- `npm run quality:change -- --base d255e9ffb` erfolgreich. Keine blockierenden Befunde. Hinweise zu Selektoren und wiederholten CSS-Deklarationen bleiben sichtbar. Die Klassen für Agent und Prompt in der Diagrammvorschau werden über den Knotentyp dynamisch zugewiesen.
- `npm run build:e2e` bestanden. Die Fake-Stufe über `node tests/e2e/run.mjs --stage=fake --shard=N/3` bestand auf demselben Build in den drei CI-Gruppen mit 74, 77 und 66 Fällen. Alle 217 verschiedenen Fälle wurden ausgeführt. Gruppe 1 brauchte nach einem ausgebliebenen Fenster beim Start der Board-Tests einen zweiten Versuch. Die beiden Workflow-Fälle liefen auch in den ungeteilten Durchgängen erfolgreich. In diesen Durchgängen gab es unter anderem Ausfälle des Windows-Terminalhelfers (`write EAGAIN`), einen Fehler beim Anhalten des Inbox-Orchestrators und Zeitüberschreitungen beim Fensterwechsel. Die Shell- und Inbox-Einzeltests bestanden auf Ausgangsstand und Arbeitszweig.
- In früheren Läufen traten Start- und Wartezeitüberschreitungen auf. Die Details der fehlgeschlagenen Gesamtprüfungen stehen bei den Tickets. Die ursprüngliche E2E-Erwartung zur englischen Navigation enthält jetzt zusätzlich Workflows zwischen Feature Backlog und Inbox. Die Tests behalten ihre ursprünglichen Zeitgrenzen.
- Sichtprüfung in Electron bei 1280 und 1030 Pixeln. Das kompakte Werkzeugmenü und das Einpassen nach einer Verkleinerung lassen die Endereignisse im Ausschnitt. Abgeschlossene Läufe werden neutral angezeigt. Das Protokoll trennt Antwort und Ergebnis.

## Tickets

| Ticket | Welle | Autor | Implementierung und ausgewählte Nacharbeiten | Manuell prüfen |
|---|---|---|---|---|
| [01 Prozessmodell und Änderungen](../issues/01-prozessmodell-und-aenderungen.md) | 1 | Codex | e6be70725 | Eine Verbindung zeichnen, einen Knoten versetzen und die Änderung rückgängig machen. |
| [02 Canvas-Bedienung gemeinsam nutzen](../issues/02-canvas-bedienung-gemeinsam-nutzen.md) | 1 | Codex | d36ff268d | Eine gewöhnliche .canvas-Datei parallel zum Workflow öffnen und in beiden Ansichten Auswahl und Zoom prüfen. |
| [03 Projektdateien sicher verwalten](../issues/03-projektdateien-sicher-verwalten.md) | 1 | Codex | 2943a27ec | Eine extern geänderte Datei beim Speichern und Umbenennen abgleichen. |
| [04 BPMN-XML mit Diagrammlayout austauschen](../issues/04-bpmn-xml-mit-diagrammlayout-austauschen.md) | 2 | Codex | cf8b048c4 | Eine Testdatei mit Wegpunkten aus einem zweiten BPMN-Werkzeug importieren und den Export dort öffnen. |
| [05 Aufgaben, Variablen und Modellprüfung](../issues/05-aufgaben-variablen-und-modellpruefung.md) | 2 | Codex | 8a4d10856 | Eine ungültige Verzweigung als Entwurf speichern und vor der Veröffentlichung berichtigen. |
| [06 Workflows als Hauptansicht öffnen](../issues/06-workflows-als-hauptansicht-oeffnen.md) | 2 | Codex | 4bdbb3af5, 23af981ba | Neuanlage, Vor und Zurück sowie Ordnerwechsel mit Tastatur in beiden Sprachen prüfen. |
| [07 Definitionen und Versionen anbinden](../issues/07-definitionen-und-versionen-anbinden.md) | 3 | Codex | a9a07651a, 295d20abf | Eine Fassung veröffentlichen, extern verändern und die Sperre vor dem Start prüfen. |
| [08 Workflow-Modus im Canvas modellieren](../issues/08-workflow-modus-im-canvas-modellieren.md) | 3 | Codex | c676e06bc, 46f28b1ba | Bei schmalem Fenster Knoten verbinden, F6 drücken und zurück zum ausgewählten Element wechseln. |
| [09 Ablaufsteuerung ohne Nebenwirkungen](../issues/09-ablaufsteuerung-ohne-nebenwirkungen.md) | 3 | Codex | dedaa43a1 | Beide Entscheidungspfade und die Zusammenführung paralleler Zweige mit Testdaten ausführen. |
| [10 Bibliothek und Entwürfe integrieren](../issues/10-bibliothek-und-entwuerfe-integrieren.md) | 4 | Codex | ba5326bec, c0588ec52 | Eine Vorlage kopieren, speichern, erneut öffnen und mit der Vorversion vergleichen. |
| [11 Aufgabeninspektor und Startformulare](../issues/11-aufgabeninspektor-und-startformulare.md) | 4 | Codex | 72dd89317, 621acdfcd | Geerbte und lokal gesetzte Sessionziele im Teilprozess und die Variablenvorschau vergleichen. |
| [12 Laufjournal und Wiederaufnahme](../issues/12-laufjournal-und-wiederaufnahme.md) | 4 | Codex | 5f2a07914 | Einen Lauf nach dem Neustart öffnen und einen unklaren Schritt vor jeder Wiederholung abgleichen. |
| [13 Simulieren und schrittweise prüfen](../issues/13-simulieren-und-schrittweise-pruefen.md) | 5 | Codex | 813f03cb7, f1d985d53 | Die Revision mit Haltepunkt vor einem Gateway und einer geänderten Testvariablen durchspielen. |
| [14 Lokale Rechte, Kosten und Geheimnisse](../issues/14-lokale-rechte-kosten-und-geheimnisse.md) | 5 | Codex | 0de398d70, dcf2a21ba | Eine einzelne Berechtigung verweigern und den betroffenen Schritt prüfen. Nur Testwerte für Geheimnisse verwenden. |
| [15 Portabilität und Dokumentation](../issues/15-portabilitaet-und-dokumentation.md) | 5 | Codex | c66677d4f, 8eed656ac | Ein Paket in einen zweiten Testordner importieren, Referenzen neu zuordnen und die lokale Aktivierung prüfen. |
| [16 Läufe überwachen und steuern](../issues/16-laeufe-ueberwachen-und-steuern.md) | 6 | Codex | cb55faef6, b60edff74 | Eine Entscheidung protokollieren, den Monitor als Feld öffnen, die Berichte und die fortgesetzte Historie prüfen. |
| [17 Interaktive Prompts und menschliche Entscheidungen](../issues/17-interaktive-prompts-und-menschliche-entscheidungen.md) | 6 | Codex | ce21ee605, 621acdfcd | Eine vorhandene Testsession auswählen und den konkreten Versanddialog abbrechen. Die manuelle Übergabe separat prüfen. |
| [18 Dienstaufgaben und Kompensation](../issues/18-dienstaufgaben-und-kompensation.md) | 6 | Codex | 08be75db3, 241d34ed7, 417ac099d | Eine lokale Testaktion mit anschließender Kompensation in einem Wegwerfprojekt gezielt freigeben und danach abbrechen. |
| [19 Git-Isolation und Integration](../issues/19-git-isolation-und-integration.md) | 7 | Codex | f5283d2c3 | Nur in einem temporären Git-Projekt Änderungen vergleichen und beim Aufräumen eine offene Änderung erhalten. |
| [20 Auslöser, Zeitpläne und Wartezustände](../issues/20-ausloeser-zeitplaene-und-wartezustaende.md) | 7 | Codex | 9edeea0bf, af890e306 | Einen lokal freigegebenen Auslöser in einem Testordner aktivieren, deaktivieren und nach einem Neustart kontrollieren. |
| [22 KI-Entwurf und Qualitätsanalyse](../issues/22-ki-entwurf-und-qualitaetsanalyse.md) | 7 | Codex | ff63284a4, e072c6e13 | Einen Vorschlag am ausgewählten Element prüfen, ablehnen und anschließend eine andere Änderung rückgängig machen. |
| [23 Externe Dienste und Veröffentlichung](../issues/23-externe-dienste-und-veroeffentlichung.md) | 8 | Codex | a41b77014, 84a7646b1 | Ziel und Nutzdaten nur gegen einen Testdienst prüfen und vor dem tatsächlichen Versand abbrechen. |

## Nächster Schritt

Die Prüfspalte enthält offene Tickets. Pro Ticket den angegebenen Fall in einer Testumgebung prüfen. Erst nach dieser Prüfung das Ticket schließen und über die Übernahme des Zweigs entscheiden.
