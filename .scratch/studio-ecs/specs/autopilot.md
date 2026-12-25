# Übergabe des Produktmodells an den Autopiloten

Stand 22.12.2026 · [Bereich](../spec.md) · [Prüfwege im Clickdummy](../../projektkarte/prototype/projektkarte/README.md)

## Nächstes Inkrement nach #317 und #280

[Quellnavigation im Inventar](quellnavigation.md) beginnt mit 15 auf 565b2ce70. Erst die Anmeldung des konkreten Verbrauchers der richtigen Fassung zuordnen, dann die Prüfung auf weitere Quellen in 27 und 28 erweitern. #280 ist integriert. Für 33–35 und 62 die konkrete Rechteprüfung und den gemeinsamen Katalog auf dieser Basis prüfen. Eine Anbindung privater Modelloperationen ist weiterhin offen.

## Aktueller Implementierungsplan nach #292

[Abgleich aller 36 Restaufträge und 21 fremden PRs](../research/abgleich-317.md) auf main `a389db1d1`. Die folgenden älteren Abholproben dokumentieren frühere Stände. Bei Abweichungen gilt diese Reihenfolge zusammen mit den direkten Sperren in den Ticketdateien.

1. **Jetzt in #317** die gespeicherte Spur aus 60 mit der gewählten Abstandskopie vergleichen ([66](../issues/66-spurvergleich.md)). Manuell begonnen, ohne Änderung an der automatischen Abholung. Kein neuer Speicher, keine Ausführung.
2. **Ereignisse in #317.** [Prüfmatrix und Migration](../research/ereignisse-317.md) für testarchitektur/95, erweiterungen/51 und 05 auf main nach #305. Die [Bilanz 07](../research/registrierungen-317.md) und die Ereignisintegration stehen zur Abnahme. [Inbox und Canvas](../../../docs/howto/plugin-aktivitaet.md) verwenden den gleichen Host-Vertrag. Die Prüfspalte bleibt eine Sperre für die automatische Abholung. Nach Abnahme der Vorgänger folgt 15 → 27 → 28 → 59. Parallel ab 05 die Workflow-Aufträge 18–23 und getrennt die Freigabe 57 bearbeiten. Bei 28 und 59 den gespeicherten Stand der drei Markierungsquellen aus #317 wiederverwenden. Bei 59 die Gegenprobe aus 66 nutzen, sobald sie abgenommen ist. Einen Vergleichsstand niemals als Testergebnis werten.
3. **Nach Integration der externen Verträge** ab #79 die Whiteboard-Anbindung 25, ab #280 den Katalog 33 und die Adapter 34–35 sowie 38 → 40 bearbeiten. Für 26 bleibt die Teamübergabe gesperrt. 29 wartet zusätzlich auf die produktive Grundlage zu #163.
4. **Übergabe und Veröffentlichung getrennt prüfen.** 29 führt über 30 und 31 zu 32 und 41. Aus 41 folgen 61 und mit den Adaptern 42 → 47. 62 braucht denselben Katalog. 43 führt zu 44, 45 und 63, danach folgt aus 44 und 45 der Marktplatz 46. 48 und 65 bleiben persönliche Prüfungen.

### Öffentlicher Zugriff in #317

Der [ECS-Katalog](../../../docs/howto/ecs-cli-mcp.md) deckt den öffentlichen Teil von 33, 35 und 62 ab. Für private Modelloperationen weiterhin die Identitäts- und Zugriffstickets in #280 abwarten. Bei der Übernahme die vorhandenen Definitionen und Paritätstests verwenden. Die [Erweiterungsmessungen](../../../docs/howto/erweiterung-messen.md) gehören der Host-Instanz. Sie geben kein Recht auf Eingriffe. Als nächstes unabhängiges Inkrement bietet sich der Weg von einer beobachteten Registrierung zur überprüften Quelle in 15 an.

## Grundlage

**Erweiterung am 22.12.2026.** Zu den ursprünglichen 48 Tickets kommen [17 Aufträge für deklarative Systeme](#deklarative-systeme). Die ursprünglichen Nummern und die früheren Abholproben bleiben erhalten. Die Markierungsregel ist der erste Fachfall. Die neue Serie verwendet die Fähigkeiten aus 02, 04, 10–12 und 14. Bereits bestehende Freigaben gelten weiter.

**Umsetzung in #292 ab 21.12.2026.** Die Arbeitskopie enthält die zwölf weiteren Studio-Aufträge 08–13, 16, 17, 24, 36, 37 und 39. In der App unter Studio → Produktmodell öffnen. Die Bibliothek führt zu Regeln, Projektobjekten und dem eingebetteten Workflow-Editor. Für Ideen stehen zwei lokale Vorlagen und optional eine isolierte Claude-Anfrage zur Verfügung. Diese zeigt den zu sendenden Inhalt und verlangt eine einmalige Freigabe. Die Tests verwenden einen Testanbieter. Kein echter Dienst wurde aufgerufen.

Die allgemeine Freigabe fremder Pakete bleibt von der [gefilterten Lesesicht](../../../docs/adr/0040-gefilterte-ereignissicht.md) und dem gemeinsamen Host abhängig. Laufidentität und Umgebungstrennung aus #301 und #302 wurden gemeinsam geprüft. Bei Erweiterungsereignissen stammt die Umgebung aus der geprüften Herkunft, bei Kernereignissen aus dem jeweils festgelegten Vertrag.

### Integration am 22.12.2026

[Gemeinsamer Stand, Konflikte und Prüfwege](../research/integration-292.md). #289 und #304 sind in main `5e353b026` enthalten. B1–B3 sind in #292 korrigiert. 18 Studio-Aufträge warten auf Abnahme. Unter den übrigen 30 haben 05, 07, 15, 18, 27, 28 und 38 nutzbare Teilumsetzungen. Eine Teilumsetzung gibt keine produktiven Schreibrechte frei.

### Abgleich der 31 weiteren Studio-Aufträge

Stand 21.12.2026 auf main `f55e43140`, Ausgangsstand von #292 `0027580be`. [Prüfprotokoll und Ausführungsfolge](../research/blocker-292.md). Die vier Vorarbeiten der Projektkarte sind auf #292 umgesetzt. 14 ist im Produkt erreichbar und steht mit 17 weiteren Studio-Aufträgen in der Prüfspalte. Für 38 funktionieren lokale Einträge einschließlich bestätigter Löschung, die Anbindung an alle Eigentümer und den gemeinsamen Katalog ist noch offen. Von den ursprünglichen 31 verbleiben 30 mit mindestens einer offenen Voraussetzung.

| Erste offene Grundlage | Direkt und nachgelagert betroffene Tickets | Voraussetzung |
|---|---|---|
| Gemeinsamer Host und Lesesicht | 05, 07, 15, 18, 19, 20, 21, 22, 23 | Nach den Korrekturen in #292 müssen erweiterungen/51 und testarchitektur/95 den Vertrag für reine Anzeigen belegen. 19 benötigt zusätzlich workflows/21. |
| Produktive Projektkarte | 14 | In #292 über projektkarte/02–05 umgesetzt. Feature und Ticket verweisen mit dem gleichen Schlüssel auf dieselbe Definition. |
| Whiteboard und gemeinsame Bearbeitung | 25, 26 | whiteboard-canvas/27 und /28 sowie der Dienst in workflows/26. Lokale Konfliktprüfung über 04 und 24 bleibt nutzbar. |
| Rekonstruktion und Abnahme | 27, 28, 29, 30, 31, 32 | Laufzeitquellen, Projektkarte, Whiteboard und für 29 die produktive Grundlage aus #163. Keine Abnahmekopien aus dem Prototyp ableiten. |
| Einheitlicher Zugriff und Übergabe | 33, 34, 35, 38, 40, 41, 42 | Gemeinsamer Operationskatalog und Aufruferrechte aus #280, Erweiterungs-Host aus #289 und die jeweiligen vorgelagerten Studio-Aufgaben. 38 hat eine nutzbare lokale Teilumsetzung. |
| Pakete, Veröffentlichung, Migration und Endabnahme | 43, 44, 45, 46, 47, 48 | Die Einzelabhängigkeiten unten gelten weiter. Herausgeber, Moderation, Widerruf und Betrieb sind vor einer Veröffentlichung persönlich zu entscheiden. |

Seit f5654391c enthält [#292](https://github.com/MichaelKayos/Minimap/pull/292) main (dafd60385) einschließlich #125, #276 und #288. Zielzweig ist main. Die Projektkarte aus [#268](https://github.com/MichaelKayos/Minimap/pull/268) bleibt enthalten. Die Liste unten ist eine Planung, kein Startprotokoll. Den aktuellen Stand der Durchführung zeigen die Tickets.

Die Nummern D1–D6 bezeichnen die Bedienentscheidungen in der [Spec](../spec.md#bedienung). D7 ff. präzisieren die Übergabe. Die folgenden technischen Festlegungen sind Arbeitsvorgaben für die Umsetzung. Sie ergänzen die Abnahmekriterien, ohne produktive Rechte zu vergeben.

## Arbeitsvertrag

- **Grenze je Ticket.** Den genannten Ausschnitt im vorhandenen Modul ergänzen. Keine Kopie von Clickdummy-Code, keine zweite Workflow-Engine, kein neuer Eventbus und keine automatische Installation von Erweiterungen. Der Prototyp zeigt Bedienung und Testdaten. Die maßgeblichen Regeln stehen im Ticket und in den dort genannten Entscheidungen.
- **Identität und Stand.** Fachquellen behalten ihre Kennungen. Für neue Kennungen die bestehende Studio-ID-Konvention verwenden. Der fachliche Bezug besteht aus Umgebung, Typ und stabiler ID. Eine fixierte Referenz trägt zusätzlich die Revision. Anzeige, Zoom und Auswahl gehören nicht zur fachlichen Revision. Änderungen prüfen den erwarteten Stand und liefern einen geschlossenen Fehlergrund. Beim ersten Anlegen darf ein zweiter Versuch mit derselben Kennung nicht duplizieren.
- **Ablage.** Bestehende Daten verbleiben beim fachlichen Eigentümer. Neue freigegebene Definitionen werden projektbezogen unter `.minimap/studio/ecs/` über die bestehenden Dateiports versioniert. Persönliche Auswahl, Rechte, Laufspuren und nicht geteilte Entwürfe verbleiben im lokalen Profil. Versionswechsel bei einem unbekannten Schema nicht speichern. Keine fremden Dateien überschreiben.
- **Lesen und Ausführen.** Keine Mutation beim Öffnen, Filtern, Importieren, Abspielen oder Wiederherstellen. Eine Simulation verwendet ausschließlich Testadapter und eine steuerbare Uhr. Bestätigung und Erfolg getrennt modellieren. Die Anzeige nennt bei jeder Wirkung die gültige Fassung. Aufrufe ohne Rechte, unklare Ergebnisse und unbekannte Grundlagen halten vor der Wirkung an.
- **Prüfbarkeit.** Die automatisierte Prüfung gehört in die vorhandene Teststruktur. Ein roter Test muss die zu ergänzende Regel sichtbar machen. Bei einer UI-Änderung die Interaktion zusätzlich über Tastatur, in beiden Sprachen und bei 700, 1030 und 1280 Pixeln nachstellen. Alle Tests mit lokalen Beispielen, nie mit echten Agentenaufträgen oder privaten Sitzungen. Bei fachfremden Änderungen nur die eigene Arbeit abgeben.
- **Übergabe.** Die zugehörigen Prüfpläne sind Erwartungen. Die umsetzende Session dokumentiert je erfülltem Kriterium den tatsächlich verwendeten Stand und Befund. Menschliche Bestätigungen und unabhängige Reviews liegen danach in der Prüfspalte. Nur eine berechtigte Person schließt. Bei fehlendem Fremdvertrag den genauen Pfad, erwarteten Typ und betroffene Kriterien dokumentieren. Keinen Ersatzvertrag erfinden.

## Prüfung der PRs

**Nachtrag nach dem Architekturreview.** Der [Umsetzungsplan](../../architecture/specs/plugin-app-core.md) enthält die fachlichen Voraussetzungen für 05 und 34. Es gibt zwei zusätzliche direkte Blocker je Ticket. Sie sind im vorliegenden Branch tatsächlich angelegt. Ihr Status beginnt in der Triage. Die Rollen der 48 Studio-Tickets ändern sich nicht.

Die Prüfung verglich die geöffneten PRs, die Ticketdateien ihrer Git-Stände und die vorhandenen Quellen im Zielzweig. Eine PR-Nummer ist keine gültige Tracker-Abhängigkeit. Eine automatisch auflösbare Kante hat die Form Bereich/Nummer. Im Zielzweig fehlende Vorgänger blockieren in `src/shared/workflow/board.ts` über `openBlockers` ebenfalls. Ein Commit in einem fremden Worktree oder eine grüne CI allein löst einen Blocker nicht auf. Bei einem umnummerierten Ticket zuerst Überschrift und Vertrag vergleichen und die Kante berichtigen.

| PR und Stand | Befund | Auswirkung auf studio-ecs |
| --- | --- | --- |
| [#268](https://github.com/MichaelKayos/Minimap/pull/268) · 2058a44da | Der Entwurf stammt aus #268. Ideen, Graph, Seite und Liste wurden in #292 implementiert. | Für 14 die beiden Wege zu derselben Definition und den Fall ohne Bezug prüfen. |
| [#288](https://github.com/MichaelKayos/Minimap/pull/288) · integriert in main | Stand 499e3d8a0 vom 21.12.2026. [Integrationsprobe gegen #292](../../architecture/specs/plugin-app-core.md). | prozesse-und-zusammenbau/13 ordnet die kollidierenden Nummern zu. Für 07 und 18 die tatsächlichen Dienste und Tests auf dem Zielzweig prüfen. |
| [#280](https://github.com/MichaelKayos/Minimap/pull/280) · 9b9ca7015 | Auf dem Quellzweig sind agenten-zugriff/07 und /14 in der Prüfspalte. /15 und /16 sind noch offen. Der Katalog fehlt in #292. | 33 setzt die Übernahme des gemeinsamen Katalogs und seiner Rechteprüfung voraus. 35 benötigt zusätzlich /15 und /16. Keine zweite Tür aufbauen. |
| [#289](https://github.com/MichaelKayos/Minimap/pull/289) · integriert | Der Host und die Korrekturen aus 45/46 liegen gemeinsam vor. | Vor 34 die gemeinsame Prüfung 95 und die Rechteumstellung 51 abschließen. |
| [#276](https://github.com/MichaelKayos/Minimap/pull/276) · integriert | workflows/29–32 stehen auch in #292 in der Prüfspalte. | Für 23 bleibt die Abnahme der vier Aufgaben offen. |
| [#79](https://github.com/MichaelKayos/Minimap/pull/79) · 77c279746 | Mergekonflikt. whiteboard-canvas/27–30 warten auf Klärung. | 25 braucht 27 und 28 für Quellen und Auswahl. /29 und /30 betreffen spätere Actor- und Abnahmewege. |
| [#72](https://github.com/MichaelKayos/Minimap/pull/72) · b5b1c416d | Mergekonflikt. Teamräume und Übergaben sind Ideen ohne ausführbare Dienstaufgabe. workflows/26 wartet auf den Koordinationsdienst. | Keine verteilte Exklusivität ohne vereinbarten Dienst. |
| [#163](https://github.com/MichaelKayos/Minimap/pull/163) · d6d6048db | Methoden und Abnahmekopien M14, M18–23 sind spezifiziert. Es gibt nur Grilling und Prototyp. | Ein Merge des Textes oder der Abschluss von studio-methoden/02 reicht als Grundlage für 29 nicht aus. |
| [#125](https://github.com/MichaelKayos/Minimap/pull/125) · integriert | always-on-agents/23, /24 und /27 stehen auch in #292 in der Prüfspalte. [Zusammenbau mit Diagnose](../../architecture/specs/plugin-app-core.md). | 30 bleibt von 19, 29 und der Abnahme der drei Vorgänger abhängig. Kein stiller Push oder Start durch das Studio. |
| [#115](https://github.com/MichaelKayos/Minimap/pull/115) · 4e0dd469a | Der Harness unterscheidet T/N/M/H. Die Werkzeuganbindung für native Claude-Sessions in agentenwerkzeuge/04 wartet auf Klärung. | 06 meldet nur belegbare Fähigkeiten. 35 prüft die Adapter mit Testidentitäten. Keine Änderung der nativen Session-Startregeln. |
| [#75](https://github.com/MichaelKayos/Minimap/pull/75) · 3b5325da9 | Eigene Interaktionsformate für Studio, Inbox und Wartezustände. | Bei 19 und 24 nur vorhandene Antwort- und Vorschlagsverträge verwenden. Keine Abhängigkeit von einem zusätzlichen Renderer. |

Die bestehenden Workflow-Module und `verified-delivery` liefern bereits Code. Ein vorhandener, unverändert genutzter Vertrag ist im Arbeitsauftrag genannt. Offene, für die Aufgabe noch zu bauende Fremdfunktionen stehen dagegen unter „Blocked by“ oder als fehlende Voraussetzung im Ticket. Die übrigen offenen PRs zu Arbeitspaketen, Tabs, Nutzerkonten, Handbuch, Release, Sandbox, Routinen und weiteren Ansichten liefern keinen zwingenden neuen Vertrag für den hier abgegrenzten Umfang.

## Einzelprüfung

Übergabe für 40 Aufgaben. 2 bleiben bei einer Person, 6 warten auf Klärung. Die automatische Reihenfolge gilt innerhalb dieses Bereichs und bei unveränderter Spaltenzuordnung.

| Ticket | Typ | Vorgänger | Urteil | Grund |
|---|---|---|---|---|
| [01 · Identität und Verweise je Umgebung](../issues/01-identitaet.md) | task | – | Autopilot | Abgrenzung und zwei Fassungen sind prüfbar. |
| [02 · Komponenten und Systeme registrieren](../issues/02-register.md) | task | 01 | Autopilot | Vertrag und negative Fälle mit zwei Anbietern. |
| [03 · Sicht aus Fachquellen aufbauen](../issues/03-projektion.md) | task | 02 | Autopilot | Startstand und Lücken per Testquelle prüfbar. |
| [04 · Änderungen und Varianten speichern](../issues/04-revisionen.md) | task | 01, 02 | Autopilot | Konflikt und Wiederanlauf mit temporärer Ablage. |
| [05 · Ereignisse mit dem Kern verbinden](../issues/05-ereignisse.md) | task | 03, testarchitektur/95, erweiterungen/51 | Teilumsetzung | Die Projektkarte liest ticket.created über die gefilterte Sicht des Katalogs. Gleiche und verspätete Meldungen aktualisieren den Stand nicht doppelt. Der Adapter fordert bei abgelaufenem Cursor eine Neulesung an. Der Weg zu echten Folgeaufträgen bleibt bis erweiterungen/51 und testarchitektur/95 gesperrt. |
| [06 · Laufzeiten erfassen und abgleichen](../issues/06-runtimes.md) | task | 03 | Autopilot | Registrierung je Start mit Testanbietern. |
| [07 · Watcher und Abonnements bilanzieren](../issues/07-watcher.md) | task | 05, 06 | Teilumsetzung | Der vorhandene Verteiler bilanziert Dateiwächter und deren Verbraucher je Umgebung einschließlich letzter Meldung und Abmeldung. Andere Abonnements, Timer und Polling bleiben offen. |
| [08 · Simulation und Ereignisspur](../issues/08-simulation.md) | task | 03, 04 | Autopilot | Virtuelle Uhr und isolierte Spur ohne produktiven Bus. |
| [09 · Studio-Bibliothek und Inspektor](../issues/09-bibliothek.md) | task | 03, 04 | Autopilot | Statische Beispiele und gesperrte Werte sind prüfbar. |
| [10 · Regelgraph visuell bearbeiten](../issues/10-editor.md) | task | 08, 09, 36 | Autopilot | Schema aus 36, vorhandene Canvas-Bedienung. |
| [11 · Eingebaute Entscheidung über Markierungen ausführen](../issues/11-markierungen.md) | task | 08, 10 | Autopilot | Grenzfälle der bestehenden Produktregel liegen vor. |
| [12 · Kopien vergleichen und lokal aktivieren](../issues/12-varianten.md) | task | 04, 11 | Autopilot | Original und Kopie mit festem Punktepaar. |
| [13 · Visualisierungen und Animationen ableiten](../issues/13-visualisierung.md) | task | 08, 09 | Autopilot | Gleiche Schritt-ID für Liste und Wiedergabe. |
| [14 · Projektkarte mit Studio verbinden](../issues/14-projektkarte.md) | task | 09, 13, projektkarte/04, projektkarte/05 | Prüfspalte | In #292 mit produktiver Karte und Liste verbunden. |
| [15 · Inventar im Studio untersuchen](../issues/15-inventar.md) | task | 06, 07, 09 | Teilumsetzung | Unter Studio → Produktmodell → Laufzeiten lassen sich Anbieter, beobachtete Instanzen und Verbraucher eines Dateiwächters filtern und aktualisieren. Quellnavigation mit Revision und der Zuordnungsdialog stehen aus. |
| [16 · BPMN und ECS zusammenführen](../issues/16-workflow-modell.md) | task | 03, 09 | Autopilot | BPMN-Modell ist im Zielzweig vorhanden. |
| [17 · Workflow-Varianten und Veröffentlichung](../issues/17-workflow-version.md) | task | 04, 16 | Autopilot | Fassungsvergleich und Validierung sind definiert. |
| [18 · Workflow-Auslöser und Wartepunkte](../issues/18-workflow-ausloeser.md) | task | 05, 17 | Teilumsetzung | Das Workflow-Modell zeigt Auslöser, Nachholregel und Wartepunkte am jeweiligen Diagrammknoten. Die Vorschau aktiviert keinen Ablauf. Produktive Freigabe und Wiederaufnahme bleiben beim Workflow-Dienst. |
| [19 · Menschen, Prompts und Agenten binden](../issues/19-workflow-akteure.md) | task | 17, 18, workflows/21 | Autopilot | Verwaltete Auswahl braucht workflows/21. |
| [20 · Dienste, Git und Kompensation absichern](../issues/20-workflow-dienste.md) | task | 17, 18 | Autopilot | Bestehende Dienstwege mit Testadaptern prüfen. |
| [21 · Kontrollfluss und Laufgrenzen abbilden](../issues/21-workflow-steuerung.md) | task | 08, 19, 20 | Autopilot | Nur Projektion vorhandener Engine-Zustände. |
| [22 · Monitor, Journal und Wiederanlauf](../issues/22-workflow-monitor.md) | task | 12, 13, 21 | Autopilot | Stand der Kopie über Monitor und Journal belegen. |
| [23 · Workflow-Austausch und Skill-Ausgabe](../issues/23-workflow-austausch.md) | task | 17, 20, workflows/29, workflows/30, workflows/31, workflows/32 | Autopilot | Skill-Ausgabe aus #276 als Fremdblocker. |
| [24 · Visualisierung aus der Produktidee vorschlagen](../issues/24-ideen.md) | task | 04, 10, 13 | Autopilot | Modellantworten mit Testadapter reproduzierbar. |
| [25 · Whiteboard-Platzierungen anbinden](../issues/25-whiteboard.md) | task | 01, 13, 24, whiteboard-canvas/27, whiteboard-canvas/28 | Autopilot | Bezug und Auswahl aus #79 fehlen noch. |
| [26 · Parallele Beiträge und Teamübergaben](../issues/26-team.md) | task | 04, 19, 24, 25, workflows/26 | Klärung | Lokal über 04 und 24. Fernübergabe wartet auf den Koordinationsdienst aus workflows/26 und #72. |
| [27 · Bestehende Projekte erschließen](../issues/27-rekonstruktion.md) | task | 03, 11, 15, 24 | Teilumsetzung | Die lokale Quellenprüfung der Markierungsregel ermittelt Pfad, Zeile und Version aus Code, Test und Ticket. Fehlende oder mehrdeutige Treffer bleiben offen. Agentische Rekonstruktion und alle fünf Fälle sind noch ausstehend. |
| [28 · Lebende Dokumentation mit Standvergleich](../issues/28-dokumentation.md) | task | 05, 13, 27 | Teilumsetzung | Erneute Prüfung vergleicht die Versionen innerhalb der geöffneten Ansicht. Ein dauerhafter Vergleich über Neustarts, die Zuordnung zu Releases und der Export fehlen noch. |
| [29 · Methoden und Abnahmen versionieren](../issues/29-abnahme.md) | task | 04, 24, 25, 28 | Klärung | Nur ECS-Anbindung. Produktive Deliverables und Abnahmekopien aus #163 fehlen. Vor Freigabe den Implementierungsauftrag binden. |
| [30 · Aufträge für den Autopiloten ableiten](../issues/30-autopilot.md) | task | 19, 29, always-on-agents/23, always-on-agents/24, always-on-agents/27 | Autopilot | Nach Übernahme von main Anspruch, Prüfbremse und Vorlagen auf dem Zielzweig bestätigen. 29 wartet weiter auf die produktive Grundlage aus #163. |
| [31 · Prüfnachweise an Verhalten binden](../issues/31-nachweise.md) | task | 22, 29 | Autopilot | Vorhandene Belegbasis und fester Standvergleich. |
| [32 · Review nach längerer Abwesenheit](../issues/32-review-uebersicht.md) | task | 14, 30, 31 | Autopilot | 14 ist umgesetzt. Nach Abnahme von 14, 30 und 31 mit einem festen Vergleichsbestand prüfen. |
| [33 · Gemeinsamer Operationskatalog für ECS](../issues/33-operationskatalog.md) | task | 02, 04, 08, agenten-zugriff/07, agenten-zugriff/14 | Autopilot | Katalog und Zugriffsprüfung aus #280 abwarten. |
| [34 · Nutzererweiterungen mit ECS verbinden](../issues/34-extensions.md) | task | 33, erweiterungen/26, erweiterungen/35, testarchitektur/95, erweiterungen/51 | Autopilot | Host, Anbieterwahl, Leserechte und gemeinsame Vertragsprüfung abwarten. |
| [35 · CLI und MCP aus dem Katalog ableiten](../issues/35-cli-mcp.md) | task | 33, agenten-zugriff/15, agenten-zugriff/16 | Autopilot | CLI und Aufrufer aus #280 abwarten. |
| [36 · Objekttypen und Eigenschaften ohne Code definieren](../issues/36-objekttypen.md) | task | 02, 04, 09 | Autopilot | Geschlossene Feldtypen und Migrationsvorschau. |
| [37 · Index und Detailseite automatisch erzeugen](../issues/37-objektindex.md) | task | 03, 36 | Autopilot | Index aus freigegebenen Typen und Daten. |
| [38 · Einträge anlegen, bearbeiten und löschen](../issues/38-eintraege.md) | task | 33, 37 | Teilumsetzung | Lokale Eingabe und Löschvorschau vorhanden. Nach 33 die Eigentümerbefehle im Katalog registrieren. |
| [39 · Eigenschaften und Aktionen im Detail untersuchen](../issues/39-bausteindetails.md) | task | 10, 37 | Autopilot | Detail und Rückweg über stabile Bezüge. |
| [40 · Geführter Einstieg für Design und Technik](../issues/40-einstieg.md) | task | 24, 38, 39 | Autopilot | Tastaturpfad prüfbar. Nutzertest folgt separat. |
| [41 · Maschinenlesbarer Auftrag ohne stille Annahmen](../issues/41-auftrag.md) | task | 29, 30, 31, 40 | Autopilot | Versionierter Export mit Negativfällen. |
| [42 · Vollständigkeit der vier Zugänge sichern](../issues/42-paritaet.md) | task | 34, 35, 38, 39, 41 | Autopilot | Paritätsmatrix je Operation und Adapter. |
| [43 · Pakete exportieren und isoliert erproben](../issues/43-pakete.md) | task | 12, 23, 34, 39 | Autopilot | Deklarative Pakete ohne Fremdcode. |
| [44 · Paketupdates und Rückkehr verwalten](../issues/44-updates.md) | task | 43 | Autopilot | Update und Rückkehr in zwei Testprofilen. |
| [45 · Veröffentlichung und Vertrauen für den Marktplatz klären](../issues/45-vertrauen.md) | grilling | 43, erweiterungen/50 | Person | Verantwortliche entscheiden über Herausgeber, Moderation und Widerruf. |
| [46 · Marktplatz für deklarative Pakete](../issues/46-marktplatz.md) | task | 44, 45 | Klärung | Betrieb und Transport hängen vom Ergebnis 45 ab. Vor Implementierung Dienst, Endpunkte und autorisierte Testumgebung festlegen. |
| [47 · Umstellung eingebauter Funktionen planen und prüfen](../issues/47-migration.md) | task | 12, 15, 16, 42 | Autopilot | Inventar und verlinkte Lücken kontrollierbar. |
| [48 · Gesamtabnahme von der Idee zum Nachweis](../issues/48-gesamtabnahme.md) | review | 26, 32, 41, 42, 44, 47 | Person | Abnahme und Beurteilung durch Beteiligte erforderlich. |

## Deklarative Systeme

**Stand 68bf09d3b.** 29 der 65 Studio-Tickets stehen zur Abnahme. Für 54, 55, 56, 58, 60 und 64 liegen 18 Nachweise vor. Alle sechs bleiben bis zur persönlichen Prüfung offen. In der Serie ab 49 warten noch 57, 59, 61, 62, 63 und 65 auf ihre Voraussetzungen. Die frühere Übergabe der ersten 48 und die 23 zur Prüfung vorgelegten Aufgaben beim ersten Durchstich beschreiben historische Stände.

[Zweiter Umsetzungsschritt mit Prüfbildern](../research/revisionen-und-regeln.md). Die Reihenfolge für die gemeinsame Umsetzung war 54, 55 und 60 parallel, 56 nach 54 und 55, 58 nach 54 sowie 64 nach 55. Die übrigen direkten Vorgänger waren bereits im Produkt vorhanden. Die persönliche Abnahme bleibt getrennt.

Für die restlichen Aufgaben ist der kürzeste Weg zu einer produktiv verwendbaren eigenen Regel die Freigabe je Lauf mit Altbestandsprüfung in erweiterungen/51, der gemeinsame Nachweis in testarchitektur/95 und der Abschluss des Ereigniswegs 05 vor 57. Unabhängig davon kann das Inventar über 07 und 15 und die Rekonstruktion über 27 und 28 die Gültigkeitsanzeige 59 vorbereiten. 61, 62 und 63 warten weiter auf ihre Fachverträge. 65 bleibt bei einer Person.

[ADR 0041](../../../docs/adr/0041-deklarative-entscheidungen.md) · [Untersuchung und Vergleichsversuch](../research/deklarative-systeme.md)

Die Tabelle nennt direkte Voraussetzungen. Ein Pfeil in der folgenden Übersicht bedeutet „vorher umsetzen und prüfen“. Für den Autopiloten zählt weiterhin die Abnahme jedes Vorgängers. Der vom Nutzer beauftragte erste Durchstich wurde in #292 auf dem bereits integrierten Code begonnen. Er schließt keinen Prüfauftrag automatisch.

| Auftrag | Direkte Vorgänger | Übergabe |
| --- | --- | --- |
| [49 · Geordnete Entscheidungstabellen prüfen und ausführen](../issues/49-entscheidungstabelle.md) | 02 | Prüfspalte |
| [50 · Zielzuordnung aus einer einzigen Definition ausführen](../issues/50-markierungsdefinition.md) | 11, 49 | Prüfspalte |
| [51 · Die entscheidende Zeile im Studio zeigen](../issues/51-entscheidung-erklaeren.md) | 10, 50 | Prüfspalte |
| [52 · Lokale Aktivierung an die geprüfte Fassung binden](../issues/52-regelbindung.md) | 12, 50 | Prüfspalte |
| [53 · Quellen und Entscheidungswege gemeinsam prüfen](../issues/53-regel-nachweise.md) | 14, 50 | Prüfspalte |
| [54 · Produktdefinitionen als typisierte Revisionen lesen](../issues/54-typisierte-definitionen.md) | 04, 52 | Prüfspalte |
| [55 · Eingaben und Operatoren aus dem Vertrag ableiten](../issues/55-operatoren.md) | 49, 51 | Prüfspalte |
| [56 · Tabellenkopien als bearbeitbaren Graphen speichern](../issues/56-regelentwurf.md) | 54, 55 | Prüfspalte |
| [57 · Ausführbare Pläne und erlaubte Wirkungen trennen](../issues/57-freigabeplan.md) | 05, 52, 56, erweiterungen/51 | Nach Vorgängern |
| [58 · Betroffene Regeln und Nachweise bestimmen](../issues/58-wirkungsgraph.md) | 03, 53, 54 | Prüfspalte |
| [59 · Nachweise bei fachlichen Änderungen gezielt entwerten](../issues/59-beleg-gueltigkeit.md) | 28, 58 | Nach Vorgängern |
| [60 · Entscheidungen mit aufgezeichneten Eingaben wiederholen](../issues/60-deterministische-wiedergabe.md) | 08, 16, 53 | Prüfspalte |
| [61 · Orchestrator-Aufträge aus verifizierten Beispielen erzeugen](../issues/61-pruefauftrag.md) | 41, 58, 60 | Nach Vorgängern |
| [62 · Entscheidungen über denselben Katalog erklären](../issues/62-entscheidungszugang.md) | 33, 34, 35, 51, 60 | Nach Vorgängern |
| [63 · Deklarative Systeme samt Prüfbeispielen transportieren](../issues/63-paketvertrag.md) | 43, 54, 60 | Nach Vorgängern |
| [64 · Änderungskosten mit einer zweiten Entscheidung prüfen](../issues/64-aenderungskosten.md) | 51, 53, 55 | Prüfspalte |
| [65 · Abnahme des deklarativen Produktwegs](../issues/65-deklarative-abnahme.md) | 57, 59, 61, 62, 63, 64 | Persönliche Prüfung |

### Ausführungsfolge

Stand 819066e77 liegen 23 von 65 Studio-Aufträgen zur Prüfung vor, darunter 49–53. Kein Ticket wurde geschlossen. Die nächsten voneinander unabhängigen Arbeiten sind 54 (Revisionen), 55 (Operatoren) und 60 (Wiedergabe). Vor der automatischen Abholung bleiben die jeweils genannten Abnahmen erforderlich.

Von 49–65 aus wurden auch die Vorgänger anderer Bereiche rekursiv verfolgt. Die 156 erreichbaren vorhandenen Karten sind kreisfrei. Nicht vorliegende Vorgänger sind whiteboard-canvas/27 und /28 sowie agenten-zugriff/07 und /14–16. Für diese Kanten ist der Stand des jeweiligen Quellzweigs beim späteren Zusammenführen fachlich zu bestätigen.

Der Abgleich mit `readTicket` am 22.12.2026 findet 65 eindeutige Studio-Tickets, 51 Prüfpläne in den 17 neuen Aufträgen und keinen Kreis innerhalb des Bereichs. Alle neuen direkten Kanten sind im Zweig vorhanden. Die sechs externen Lücken der ursprünglichen Serie bleiben für die nachgelagerten Schritte wirksam. Die Nummern mit einem Bereich davor, etwa erweiterungen/51, bezeichnen andere Aufträge als die gleich nummerierten Studio-Tickets.

1. **49 → 50 → 51, 52 und 53.** Die drei letzten Aufträge sind nach dem gemeinsamen Auswerter parallel prüfbar. Weder der Agentenkatalog noch ein Teamdienst ist für den ersten Fall nötig. Der manuelle Prüfweg führt über Studio → Produktmodell → Regeln → Kopie anlegen → Mindestabstand 32 → Wie kommt die Entscheidung zustande? Bei 95 und 64 mit Schlüssel die erste passende Zeile mit der aktiven Vorgabe vergleichen, speichern, ausdrücklich aktivieren und zurücksetzen.
2. **54 und 55 parallel.** Die typisierten Revisionen hängen von der lokalen Bindung ab. Der Operatorenkatalog benötigt die Anzeige. Nach beiden folgt 56. Mit 55 und 53 kann 64 die Kosten einer zweiten Entscheidung prüfen, auch wenn produktive Rechte noch fehlen.
3. **58 und 60 unabhängig von 56.** Der Wirkungsindex braucht typisierte Revisionen und Quellen. Die Wiedergabe braucht die bestehende Simulation und Ablaufspur. Die dauerhafte Gültigkeitsanzeige 59 wartet zusätzlich auf den Bestandsabgleich 28.
4. **57, 61, 62 und 63 getrennt freigeben.** Für produktive Wirkungen gelten 05 und erweiterungen/51. Der Orchestrator-Auftrag baut auf 41 auf. Die lesende Operation für alle Zugänge setzt den gemeinsamen Katalog 33 und dessen Adapter 34–35 aus dem Umfeld von #280 voraus. Pakettransport wartet auf 43. Keiner dieser Schritte umgeht Widerruf, Eigentümer oder Abnahme.
5. **65 ist eine persönliche Abnahme.** 48 bleibt die bisherige Gesamtabnahme. 65 bewertet zusätzlich die Wiederverwendung des deklarativen Ansatzes, bevor weitere Systeme migriert werden. Die vorhandenen Karten 18–23 bleiben Eigentümer der Workflow-Semantik.

## Abholreihenfolge

**Fortschritt am 21.12.2026.** 01 und systemmonitor/05 sind auf 9567906cf mit [grüner PR-Prüfung](https://github.com/MichaelKayos/Minimap/actions/runs/50782063175) vorhanden. Die Folgeaufträge 02 und systemmonitor/06 wurden manuell auf diesem Stand begonnen. Die folgenden Angaben beschreiben die ursprüngliche Abholprobe, keine Aufforderung zum erneuten Start. Triage, Prüfung und Abschluss bleiben je Ticket unabhängig.

Nur 01 ist zu Beginn frei. Nach Auflösung von 01 folgt 02. Nach 02 sind 03 und 04 unabhängig. Bei einer gleichzeitigen Session gewinnt unter den jeweils abholbaren Tickets die kleinste Nummer. Andere Bereiche, Sperren, laufende Sessions und eine lokale Feature-Auswahl können die tatsächliche Abholung verändern. In der Repository-Konfiguration ist Ready die Auslöserspalte, Build die Zielspalte, Verify die Prüfspalte. Personenaufgaben sind zusätzlich durch Typ und Status von der automatischen Abholung ausgeschlossen.

## Gegenprobe mit der Warteschlange

Zur Kontrolle die 48 Markdown-Dateien mit readTicket und die Auswahl mit autopilotQueue aus dem Zielbranch prüfen. Für den Prüflauf keine Sessions oder Worktrees simulieren und nur studio-ecs auswählen. Eine gesetzte Rolle ready-for-agent gibt Arbeit frei, sie übergeht keine Vorgänger. Bei jeder Einzelprobe muss ein Vorgänger in Verify den Start verhindern. Beim nächsten Abgleich die PR-Nummern, abweichende Titel und die tatsächlichen Verträge erneut kontrollieren.

Im Probelauf mit den vorgeschlagenen Rollen startete allein 01. Die 39 anderen Aufgaben in Ready blieben gesperrt. Bei serieller Ausführung und angenommener Abnahme jeder jeweils verfügbaren Arbeit, aber ohne Auflösung der fremden Blocker und Klärfälle, ergab sich im Prüfszenario die Folge 01 → 02 → 03 → 04 → 06 → 08 → 09 → 13 → 16 → 17 → 36 → 10 → 11 → 12 → 24 → 37 → 39. Das ist keine Ausführung der Tickets.

Die vier externen Erweiterungsaufträge 25, 26, 35 und 37 liegen seit #289 vor. Sechs externe Ticketdateien fehlen weiter (whiteboard-canvas/27–28, agenten-zugriff/07 und /14–16). Eine vorhandene Datei in der Prüfspalte bleibt ein offener Vorgänger. workflows/21 und workflows/26 sind weiter offen.
