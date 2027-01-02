# Implementierungsplan für App, Kern und Erweiterungen

21. Dezember 2026 · [Architekturreview](../research/plugin-app-core/README.md) · [Schnittstellen und Abnahme](../research/plugin-app-core/schnittstellen.md) · [Studio-Plan](../../studio-ecs/specs/autopilot.md)

**Ziel.** Der Einstieg der App kennt konkrete Adapter. Der Kern entscheidet über Zuständigkeit, Berechtigung und Ausführung. Ein Plugin bekommt einen begrenzten Kontext, einen verantwortlichen Lebenszyklus und dokumentierte Wege für Abfragen, Befehle, Ereignisse und Fähigkeiten. Ein fremdes Plugin erhält keine neuen Rechte aus der bloßen Registrierung. Der Einsatz des ECS im Studio baut auf diesen Verträgen auf.

## Aktueller Integrationsstand

22. Dezember 2026 · [Prüfprotokoll der Integration](../../studio-ecs/research/integration-292.md). Der gemeinsame Host liegt in #292 vor. Die folgenden älteren Standvergleiche dokumentieren die Herleitung.

Offen bleiben insbesondere der wiederholte Hostwechsel in 48, die Status- und Fokusprüfung in 49, das Laufrecht in 51 sowie der gemeinsame Nachweis in 95. Die Nummern 13 und 14 sind persönliche Prüfaufträge.

Erweiterungen 45–47, Prozesse und Zusammenbau 15 und Testarchitektur 94 stehen zur Prüfung.

## Geprüfte Stände

**Integriert in f5654391c.** Die sieben Konflikte gegen main (dafd60385) sind gelöst. Der Start über `prepareProcess` erzeugt den Diagnosezugang. Git bleibt das erste Plugin. Der Monitor allein erhält seine Messfabrik. Die Ereignisse zum Speicherdruck und die Eingriffe in die Plugin-Routen bleiben erhalten. Die nachfolgenden Proben vor dem Zusammenführen dokumentieren die Ausgangslage. Damals war #289 noch separat.

**Aktualisierung nach #125.** `git merge-tree --write-tree --name-only --no-messages` gegen main (`dafd60385`) liefert für die Projektkarte (`2058a44da`) keine Konflikte. Für den Studio-Code (`37a306aed`) sind es sieben Dateien. Zu den sechs unten genannten kommt `src/main/app/compose.ts` hinzu. #289 (`e5a636146`) basiert noch auf `499e3d8a0` und hat zwölf Konfliktdateien gegen denselben Studio-Code. Die Zahlen stammen aus getrennten Proben und lassen sich nicht addieren.

1. Beim späteren Zusammenführen den gemeinsamen Start für Fenster und fensterlosen Betrieb aus #125 behalten. [prepareProcess](https://github.com/MichaelKayos/Minimap/blob/dafd603856127c35b48f9b51fce03f8e18f68150/src/main/app/app-entry.ts#L72) erzeugt das Prozessprotokoll genau einmal. Dort `traces` übernehmen, die Ausgabeoption `!headless` erhalten und den Messzugang nur im erfolgreichen Rückgabewert weiterreichen.
2. In `build` zuerst den gesperrten Start beenden. Im Fensterbetrieb `traces.ports` an `routeAll` übergeben. Weder der gesperrte noch der fensterlose Start darf den Monitor abonnieren. Beide Startarten und die Abmeldung eines von zwei Fenstern getrennt prüfen.
3. Vor der Übernahme von #289 die Probe mit dem dann aktuellen Host wiederholen. Die Zuordnung von Ereignissen und die Rechte für Plugins bleiben eigene Prüfungen.

**Nachtrag vom 21.12.2026.** [Der gemeinsame Stand abe4cc3e0](../research/plugin-app-core/ausgangsstand.md) enthält inzwischen dc3faa709 aus #288 und den geprüften main-Stand. Die frühere Konfliktzahl ist ein historischer Befund. Vor einer weiteren Integration prüfen, welche Arbeiten bereits enthalten sind. Die zehn fachlichen Abweichungen bestehen auf dem gemeinsamen Stand fort.

**Integrationsprobe am 21.12.2026.** Auf main (499e3d8a0) ist #288 integriert. Gegen #292 (18fc0a716 auf #268) meldet `git merge-tree` sechs Konfliktdateien. Beim Zusammenführen die Reihenfolge mit `gitMain` und die Rechte für `mainPlugins(traces)` gemeinsam prüfen. In `routeAll` müssen Ereignisse und Interzeptor erhalten bleiben. Beim Monitor den gemeinsamen Speicherdruck über `pressureChanged` und die fensterlokale Diagnose getrennt testen. Betroffen sind die Plugin-Liste, Monitor-Plugin und -Dienst, die Routensammlung sowie die Tests für Monitor und Worktrees. Gegen #289 (1f185d2b2) ergeben sich zwölf Konfliktdateien. Vor der Übernahme die Probe gegen die tatsächlichen Spitzen wiederholen.

| Stand | Befund und Verwendung |
| --- | --- |
| [main · 1d784d2ec](https://github.com/MichaelKayos/Minimap/commit/1d784d2ecd18f7654c0748d70cfdf367f115c303) | Referenz für M1 und M2. Die bestehende Freigabe von Ressourcen bei einem Startfehler erhalten. |
| [#288 · 11c648cd7](https://github.com/MichaelKayos/Minimap/commit/11c648cd72c33496f694ff560be43cdeaecbf1f0) | Nach dem Review von edf0eb492 kamen die Journey 133 und CI-Korrekturen hinzu. Die sieben A-Abweichungen blieben bei der Wiederholung bestehen. Kein Textkonflikt mit dem geprüften main. |
| [#289 · c7474ec88](https://github.com/MichaelKayos/Minimap/commit/c7474ec88823467d11b70cda32883de41a8f67bf) | Drei B-Abweichungen. 23 Konfliktdateien gegenüber main, 68 nach virtueller Integration von #288. Dann sind 38 Quelldateien und 21 Testdateien betroffen. Die Überlappung beider Änderungen beträgt nun 89 statt 86 Pfade. |
| [#292 · 0749a0e1e](https://github.com/MichaelKayos/Minimap/commit/0749a0e1e6a94c20dd7acf58abff6177aa2c44f8) | Beinhaltet den Studio-Plan auf der Projektkarte aus #268. Dieser Branch enthält die künftigen Implementierungen aus #288 und #289 noch nicht. |

Die Proben sind Momentaufnahmen. Für die spätere Prüfung den tatsächlichen Integrationsstand angeben. Ein Merge ohne Konflikt ist kein Funktionsnachweis. Ein Wechsel des Zielstands erfordert keinen neuen Auftrag, solange die Gegenprobe und die betroffenen Verträge unverändert sind.

## Reihenfolge

1. Die gemeinsame Basis aus main und #292 mit den Gegenproben A1–A7 und B1–B3 prüfen. Die persönliche Abnahme von 13 und 14 bleibt getrennt.
2. Die Integrationsaufträge 47–49 und die Abgrenzung der Kernteile aus 15 mit den acht Entfernungsproben und der Kontextprüfung aus 94 abgleichen.
3. Das Laufrecht aus ADR 0040 in 51 einschließlich alter Manifeste durchsetzen. Dann den gemeinsamen Nachweis 95 vervollständigen. Bei einer offenen Pflichtprüfung bleibt ein Lauf angehalten.
4. Über 05 die produktiven Ereigniswege freigeben. Danach 07 und 18, anschließend 15, 27 und 28 im Studio abschließen. Der gemeinsame Katalog für CLI und MCP bleibt von #280 abhängig.

```mermaid
flowchart TD
  P13["Prozesse 13 · #288 zuordnen"] --> E42["Erweiterungen 42 → 43"]
  P13 --> E44["Erweiterungen 44"]
  P13 --> W["Workflows 59 → 60 → 61"]
  P13 --> K["Kern und Ports 10"]
  B19["Erweiterungen 19"] --> E45["Erweiterungen 45"]
  B35["Erweiterungen 35"] --> E46["Erweiterungen 46"]
  E42 & E44 & W & K & E45 & E46 --> P14["Prozesse 14 · beide Stände"]
  P14 --> E47["Erweiterungen 47 → 48"]
  B2537["Erweiterungen 25 und 37"] --> E47
  E47 --> E49["Erweiterungen 49"]
  E47 --> P15["Prozesse 15"]
  E49 & P15 --> T["Testarchitektur 94 → 95"]
  E47 --> E51["Erweiterungen 51"]
  E50["Erweiterungen 50 · Rechte klären"] --> E51
  T & E51 --> S["Studio 05 und 34 · zusätzlich zu den bisherigen Vorgängern"]
  S --> Folgen["05 → 07 und 18 · 34 → 42 und 43"]
```

Die Tabelle pro Abschnitt und die Trackerzeilen enthalten die direkten Abhängigkeiten. Die Grafik fasst Ketten zusammen. Für 95 bleibt 61 zusätzlich als direkte fachliche Voraussetzung sichtbar.

## A Ereignisse und Workflows

| Auftrag | Befund | Direkte Vorgänger |
| --- | --- | --- |
| [prozesse-und-zusammenbau/13 · Ausgangsstand der Ereignisintegration prüfen](../../prozesse-und-zusammenbau/issues/13-ereignisstand.md) | #288 | – |
| [erweiterungen/42 · Live-Ereignisse beim Nachlesen einmal zustellen](../../erweiterungen/issues/42-nachlesen-ohne-verlust.md) | A1 | prozesse-und-zusammenbau/13 |
| [erweiterungen/43 · Abonnement nach einem Transportfehler erneut anmelden](../../erweiterungen/issues/43-abonnement-neuversuch.md) | A2 | erweiterungen/42 |
| [erweiterungen/44 · Pflichtprüfungen beim Hostwechsel erhalten](../../erweiterungen/issues/44-pflichtpruefung-hostwechsel.md) | A3 | prozesse-und-zusammenbau/13 |
| [workflows/59 · Workflow-Ereignisse auf ihre Herkunft begrenzen](../../workflows/issues/59-ereignisherkunft.md) | A4 | prozesse-und-zusammenbau/13 |
| [workflows/60 · Laufkennungen nach Ereignistyp auswerten](../../workflows/issues/60-laufkennung-nach-schema.md) | A5 | workflows/59 |
| [workflows/61 · Live-Auswahl und Journal am Wartepunkt angleichen](../../workflows/issues/61-wartepunkt-journal.md) | A6, A7 | workflows/60 |
| [kern-und-ports/10 · Git hinter einem öffentlichen Port verdrahten](../../kern-und-ports/issues/10-git-verdrahtung.md) | M3 | prozesse-und-zusammenbau/13 |

**Warum die Prüfung 13 nötig ist.** Der Ereigniszweig und ein paralleler Persistenzentwurf verwenden für verschiedene Inhalte dieselben Nummern unter architecture/123–138. Die Zuordnung prüft Titel und Code im ausführenden Arbeitsstand. Bei Kollisionen keine automatische Freigabe allein über die Nummer. Für die Abnahme sind Manifest und Katalog, gemeinsamer Dateiwächter, Git-Port sowie die tatsächlichen Start- und Wartepfade maßgeblich. kern-und-ports/10 ändert nur den Zugang zur Git-Erweiterung. Die breitere Aufteilung des Git-Ordners aus kern-und-ports/08 bleibt separat.

## B Aktivierung und Anbieter

**Stand der Folgeschritte.** B1–B3 bestehen am gemeinsamen Stand. Die Option `--events-only` deckt nur den früheren Ereignisstand ab.

| Auftrag | Befund | Direkte Vorgänger |
| --- | --- | --- |
| [erweiterungen/45 · Gepufferte Ereignisse geordnet an aktive Empfänger liefern](../../erweiterungen/issues/45-aktivierung-in-eingangsfolge.md) | B1, B2 | erweiterungen/19 |
| [erweiterungen/46 · Anbieter nach Zielumgebung auswählen](../../erweiterungen/issues/46-anbieter-je-umgebung.md) | B3 | erweiterungen/35 |

Die Vorgänger 19, 25, 35 und 37 sind seit #289 im Zielzweig vorhanden. Ihre Abnahme bleibt unabhängig vom Ergebnis der Integration.

## C Gemeinsamer Stand

Der [PluginService](plugin-service.md) bündelt den Laufzeitstand aus 48 und 49 auf der Grundlage von 47. Die Vorgänger und die offenen Prüfungen bleiben erhalten.

| Auftrag | Befund | Direkte Vorgänger |
| --- | --- | --- |
| [prozesse-und-zusammenbau/14 · Korrigierte Stände für die Zusammenführung festlegen](../../prozesse-und-zusammenbau/issues/14-integrationsbasis.md) | Integration | erweiterungen/43, erweiterungen/44, erweiterungen/45, erweiterungen/46, workflows/61, kern-und-ports/10 |
| [erweiterungen/47 · Beschreiber, Verträge und Schalter zusammenführen](../../erweiterungen/issues/47-gemeinsamer-beschreiber.md) | Integration | prozesse-und-zusammenbau/14, erweiterungen/25, erweiterungen/37 |
| [erweiterungen/48 · Aktivierung, Filter und Pflichtprüfungen im Host verbinden](../../erweiterungen/issues/48-host-lebenszyklus.md) | Integration | erweiterungen/47 |
| [erweiterungen/49 · Anbieter und Aktivierungsstatus im Fenster angleichen](../../erweiterungen/issues/49-renderer-und-anbieter.md) | Integration | erweiterungen/48 |
| [prozesse-und-zusammenbau/15 · Kern-Plugins nur benötigte Ports übergeben](../../prozesse-und-zusammenbau/issues/15-plugin-kontext.md) | M2 | erweiterungen/48 |
| [testarchitektur/94 · Modulgrenzen durch Architekturtests absichern](../../testarchitektur/issues/94-modulgrenzen-absichern.md) | M1–M3 | prozesse-und-zusammenbau/15, erweiterungen/49 |
| [testarchitektur/95 · Zusammenspiel von Host, Ereignissen und Workflows absichern](../../testarchitektur/issues/95-gemeinsamer-vertrag.md) | Integration | testarchitektur/94, workflows/61 |

Die Entscheidung über zusätzliche öffentliche Operationen in erweiterungen/38 und die Vereinheitlichung der Routenparameter in vertrag-und-ipc/06 bleiben beim jeweiligen Eigentümer. Prozesse und Zusammenbau 15 verengt die tatsächlich übergebenen Objekte. Dafür ist weder ein neuer öffentlicher Zugriff noch eine vollständige Neuordnung der Routen erforderlich. Die Beispiele im Review werden in reguläre Tests übertragen. Für CI und Paketbau sind keine historischen Git-Objekte erforderlich.

## R Rechte

| Auftrag | Befund | Direkte Vorgänger |
| --- | --- | --- |
| [erweiterungen/50 · Lesen und Eingreifen für Erweiterungen verbindlich abgrenzen](../../erweiterungen/issues/50-leserecht-und-eingriff.md) | Rechte | – |
| [erweiterungen/51 · Reine Anzeigen ohne Eingriffsmöglichkeit anbinden](../../erweiterungen/issues/51-lesende-projektion.md) | Rechte | erweiterungen/48, erweiterungen/50 |

Die [Entscheidung vom 21.12.2026](../../../docs/adr/0040-gefilterte-ereignissicht.md) legt für 50 die gefilterte Leseprojektion fest. 51 bindet sie nach der Hostintegration in 48 an. Die Produktfrage, ob und wie ein Marktplatz betrieben wird, bleibt in studio-ecs/45. Bis dahin keine öffentliche Verteilung. Ein gemeinsamer Host ist keine harte Isolation für fremden ausführbaren Code.

## Auswirkungen auf das Studio

Der [Diagnoseplan des Systemmonitors](../../systemmonitor/specs/diagnostik.md) nutzt diese Schichten als ersten vertikalen Schnitt. 05 und 06 sind lokal möglich. Erst die Anbindung des Erweiterungs-Hosts benötigt erweiterungen/48 und /51 sowie prozesse-und-zusammenbau/15. Die Messung von Workflow und ECS baut auf studio-ecs/07 und /18 auf. Diese Abhängigkeiten zeigen zum fachlichen Eigentümer. Der Fachbetrieb wartet nie auf eine Monitoransicht.

| Ticket | Zusätzliche Bedingung |
| --- | --- |
| [05 Ereignisse](../../studio-ecs/issues/05-ereignisse.md) | testarchitektur/95 und erweiterungen/51. Der Leser darf keine Arbeitsabläufe verändern. Nachweispflicht für Zuständigkeit und genau einmal zugestellte Ereignisse. |
| [07 Watcher](../../studio-ecs/issues/07-watcher.md) und [18 Auslöser](../../studio-ecs/issues/18-workflow-ausloeser.md) | Indirekt über 05. Beim Abgleich die Verbraucher des gemeinsamen Wächters und die identische Auswahl im Live- und Journalweg prüfen. |
| [34 Erweiterungen](../../studio-ecs/issues/34-extensions.md) | testarchitektur/95 und erweiterungen/51 zusätzlich zu 33 und den Host-Vorgängern. Falsche Anbieterwahl darf nicht bis in ECS-Schreibbefehle wirken. |
| [42 Parität](../../studio-ecs/issues/42-paritaet.md), [43 Pakete](../../studio-ecs/issues/43-pakete.md) und [47 Migration](../../studio-ecs/issues/47-migration.md) | Indirekt über 34 bzw. 42. Ihre eigenen Prüfungen erweitern die gemeinsame Basis um die fachlichen ECS-Fälle. |
| [45 Marktplatzentscheidung](../../studio-ecs/issues/45-vertrauen.md) | erweiterungen/50 liefert die Rollen und Grenzen. Moderation, Betrieb und Rückruf bleiben eine eigene Entscheidung. |
| [08 Simulation](../../studio-ecs/issues/08-simulation.md) | Unverändert nur 03 und 04. Keine künstliche Abhängigkeit von produktiven Ereignissen, Git oder dem Plugin-Host. |

Diese Planung führt 19 neue Tickets im Status `needs-triage` ein. Die bisherigen 40 Freigaben, sechs Klärfälle und zwei Personenaufgaben im Studio bleiben erhalten. Weder die Ticketanlage noch die Auflösung eines Vorgängers ersetzt die notwendige Neubewertung eines Klärfalls.

## Ursprüngliches Prüfergebnis der Planung

- 19 neue Karten mit 57 Prüfplänen und 48 Studio-Karten mit 144 Prüfplänen. Die Trackerzeilen wurden mit `readTicket` aus dem Studio-Zweig gelesen. Alle 67 Karten sind im gemeinsamen lokalen Graphen kreisfrei.
- 22 direkte Vorgänger außerhalb der 67 Karten. Seit der Integration von #289 fehlen sechs Dateien aus dem [Studio-Plan](../../studio-ecs/specs/autopilot.md). Die vier Vorarbeiten erweiterungen/25, /26, /35 und /37 sind vorhanden. Die sieben neu vorhandenen Aufgaben aus #125 und #276 stehen noch in der Prüfspalte.
- Die zusätzliche Prüfung der bereichsübergreifenden Trackerzeilen über die Quellstände erreichte 188 Tickets ohne offenen Verweis oder erkannten Kreis. Dies ist eine Prüfung der Verknüpfungen, keine Bestätigung der fachlichen Umsetzung. Vor Übernahme bleiben Titel, Stand und abweichende Nummern zu prüfen.
- Der Test mit der echten Funktion `autopilotQueue`, ohne Sessions oder Worktrees, ergab für das Studio einen unmittelbaren Kandidaten (01) und 39 gesperrte Ready-Tickets. Unter der Annahme einer Abnahme nach jeder Aufgabe bleibt die bisherige lokale Folge von 17 Aufgaben erhalten.
