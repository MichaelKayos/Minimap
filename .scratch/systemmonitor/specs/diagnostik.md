# Protokolle, Laufzeiten und Traces im Systemmonitor

21. Dezember 2026 · [Systemmonitor](../spec.md) · [Architektureinstieg](../../../docs/howto/architektur-einstieg.md) · [App, Kern und Plugins](../../architecture/specs/plugin-app-core.md)

## Ziel

Eine Entwicklerin sieht, dass ihr Workflow auf einen Anbieter wartet. Im Systemmonitor findet sie die verantwortliche Instanz, den zeitlichen Ablauf und den zugehörigen Zustandswechsel. Eine Person im Studio sieht dasselbe Ergebnis in Alltagssprache. Sie muss keine Protokolldatei öffnen und darf aus der Ansicht keine Arbeit erneut auslösen.

## Was bereits vorhanden ist

Der [Diagnoseverlauf](../../../src/renderer/src/components/system-monitor/SystemMonitorHistory.vue) sammelt die letzten 60 Sekunden mit höchstens 31 Takten im jeweiligen Fenster. Die Instanznummer kennzeichnet ein Abo beim Hauptprozess. Die Tabelle bezieht sich auf die Filter, der Hinweis auf Messlücken auf das ganze Fenster. Ein gewählter Ablauf bleibt über seine Kennung ausgewählt. Liegt er außerhalb des Filters, steht dort ein Hinweis. Der Verlauf zeigt die drei Schritte der Monitormessung. Andere Plugin-Quellen benötigen noch den gesonderten Anschluss an die Diagnose.

- [Logger](../../../src/main/ports/logger.ts) und [Implementierung](../../../src/main/diagnostics/logger.ts) erzeugen strukturierte Einträge. [RequestContext](../../../src/main/diagnostics/request-context.ts) ordnet Arbeit einschließlich asynchroner Schritte einer Anfrage zu. Langlebige Arbeit wird bewusst mit `outsideRequests` gelöst.
- Die Erweiterungsschnittstelle hat bereits einen [Logger](../../../src/shared/extension-api/api.ts). Der Diagnosezugang ergänzt ihn kompatibel. Freie Texte aus Erweiterungen sind keine freigegebenen Monitorfelder.
- [User Timing](../../../src/renderer/src/util/performance.ts) und die [explizite Aufzeichnung](../../../src/main/ports/diagnostics.ts) bleiben eigene Werkzeuge. Für die laufende Anzeige ist kein Start einer Chromium-Aufzeichnung erforderlich.
- Der [Monitor](../../../src/main/system-monitor/monitor.ts) besitzt sein Abo und liefert sichtbaren Fenstern alle zwei Sekunden einen Stand. Q25 und Q28 gelten weiter. Das Ausblenden der Seite beendet die zusätzlichen Monitorarbeiten. Das normale Fehlerprotokoll der App bleibt unabhängig.

## Entscheidungen für den ersten Schnitt

1. **Schicht und Eigentümer.** Das Fachmodul entscheidet, welcher Vorgang stattfindet. Das Diagnosemodul verbindet Identität, Zeitpunkt, Dauer und Ergebnis. Die App reicht begrenzte Zugänge weiter. Der Monitor liest eine geprüfte Sicht. Kein gemessenes Modul importiert eine Monitor-Komponente oder sendet direkt an ein Fenster.
2. **Ein Vorgang, drei Sichten.** Ein strukturierter Eintrag nennt Quelle, Operation, Stufe und Ergebnis. Die Messung liefert die Dauer in Millisekunden. Ein Trace verbindet zusammengehörige Schritte über eine Ablaufkennung, eine Schrittkennung und den Bezug zum übergeordneten Schritt. Die Quelle und die Operation stammen aus einem geprüften Katalog.
3. **Zeit.** Dauern kommen aus einer monotonen Uhr im jeweiligen Prozess. Ein Zeitstempel dient der Einordnung. Laufzeiten paralleler Schritte dürfen nicht aufaddiert und als Gesamtdauer ausgegeben werden. Ein fehlender Messwert bleibt von null unterscheidbar.
4. **Datenminimierung.** Keine Prompts, Antworten, Umgebungsvariablen, Pfade, Nutzdaten, Rohfehler oder Befehlszeilen im Diagnosezusatz. Kein Netzwerkexport. Die bestehende Terminalansicht hat einen separaten Vertrag. Der Monitor liest keine ungefilterten Logdateien.
5. **Last und Ausfall.** Der erste Schnitt liefert nur den aktuellen Messdurchlauf im vorhandenen Snapshot. Die Erweiterung um mehrere Quellen braucht einen begrenzten Speicher mit sichtbaren Auslassungen und Abmeldung je Scope. Nie synchron pro Messung auf die Platte schreiben. Diagnosefehler dürfen das fachliche Ergebnis nicht ändern oder sich selbst erneut protokollieren.
6. **Korrelation.** `requestId` bezeichnet eine Anfrage. Eine Trace-Kennung bezeichnet einen zusammengehörigen Ablauf. Ein Watcher lebt länger als seine Startanfrage. Ein späterer Takt bekommt einen neuen Trace und kann auf die Ursache verweisen. Prozessübergreifende Elternbezüge werden vom Host geprüft. Ein Fremdmodul darf keine Identität oder fremde Umgebung vorgeben.
7. **Rückweg.** Einträge können eine fachliche Quelle, Fassung oder Laufkennung referenzieren. Auflösung und Berechtigung erfolgen beim Öffnen erneut im zuständigen Modul. Die Darstellung bleibt lesend. Die Wiedergabe einer Spur darf keine Automation, Session oder Workflow-Aufgabe starten.

## Lokaler Zugang für weitere Quellen

Die App erzeugt Protokoll, Anfragekontext und Diagnosezugang gemeinsam über `processLog`. Wird der Start aus `compose.ts` in ein eigenes Modul verlegt, reicht dieses alle drei Ergebnisse weiter. Es entsteht keine zweite Instanz. Der begrenzte Messspeicher braucht weder einen Profilport noch eine Datenbank.

Der [Speicher pro App](../../../src/main/diagnostics/trace-store.ts) ordnet jeder Quelle einen Zugang zu. Der Zusammenbau gibt dem Monitor nur den dafür vorgesehenen Port. Ein Fachmodul wählt einen registrierten Vorgang. Es kann weder eine fremde Quelle vorgeben noch die Sammlung auslesen. Der Systemmonitor erhält weiterhin die auf drei Schritte begrenzte Projektion seiner aktuellen Messung. Der allgemeine Verlauf für die Anzeige folgt mit 09.

| Grenze des ersten Speichers | Verhalten am Limit |
| --- | --- |
| 256 abgeschlossene Schritte pro App | Die älteste Probe weicht, der Zähler für verworfene Proben steigt. |
| 16 aktive Zugänge pro App | Ein weiterer Zugang bleibt ohne Messung. Ein freigegebener Platz kann erneut vergeben werden. |
| 32 offene Abläufe je Zugang | Die fachliche Arbeit läuft ohne zusätzliche Spur weiter. |
| 32 Schritte je Ablauf einschließlich Wurzel | Weitere Messungen entfallen. Sie erzeugen keine zusätzliche fachliche Arbeit. |

Die Werte begrenzen den Speicher der lokalen Implementation. Sie sind keine zugesagten Grenzwerte für eine externe API. Ausgelassene und verdrängte Proben werden getrennt gezählt. Der [Vertragstest](../../../tests/unit/main/diagnostics/trace-store.test.ts) verwendet zwei parallele Anfragen, einen widerrufenen Zugang und absichtlich verspätete Ergebnisse. Eine Abmeldung beendet die Beobachtung. Das Fachmodul entscheidet weiterhin selbst, ob es seinen Auftrag abbricht.

## Lieferfolge

| Ticket | Umfang | Abhängigkeit |
| --- | --- | --- |
| [05](../issues/05-erste-messspur.md) | Vertikaler Schnitt am eingebauten Monitor. Eine Messung mit parallelen Schritten, Status und Dauer im selben Fenster. | Bestehender Monitor |
| [06](../issues/06-diagnosezugang.md) | Gemeinsamer begrenzter Zugang für interne Module, Logger und Laufzeitkontext. | 05 |
| [07](../issues/07-plugin-host.md) | An den Host gebundener Zugang für Nutzererweiterungen mit kontrollierter Weitergabe und Widerruf. | 06, erweiterungen/48 und /51, prozesse-und-zusammenbau/15 |
| [08](../issues/08-workflow-ecs.md) | Zusammenhang von Workflow, ECS-System, Auslöser, Agentenauftrag und Hintergrundarbeit. | 06, studio-ecs/07 und /18 |
| [09](../issues/09-monitor-details.md) | Verlauf, Filter und Detailansicht je Quelle samt verständlichen Lücken. | 06 |
| [10](../issues/10-diagnose-vertrag.md) | Gemeinsame Prüfung in zwei Umgebungen unter Last und bei Hostwechsel. | 07, 08 und 09 |

Die drei Folgewege nach 06 sind unabhängig. Der lokale Diagnosezugang ist keine Voraussetzung für das Anlegen von Objekten, die Regelbibliothek oder eine isolierte Simulation. Die Diagnose von produktiven Auslösern folgt den stabilisierten Arbeitswegen. Kein Weg setzt einen eingehenden Diagnosedatensatz mit einem fachlichen Ereignis gleich.

## Referenzfall zur Abnahme

Zwei Fenster beobachten zwei Projekte. Ein Workflow ruft in A eine Fähigkeit auf, der Anbieter wartet, eine Person bestätigt, danach startet der Host neu. Die Anzeige in A zeigt die Wartezeit getrennt von der aktiven Laufzeit, den wirklichen Anbieter und das Ergebnis oder „Ausgang unbekannt“. B sieht keine Einträge aus A. Schließen beider Monitorseiten beendet die zusätzlichen Abos. Ein synthetischer Test kontrolliert denselben Fall mit vertauschter Öffnungsreihenfolge und ohne echten Anbieter.
