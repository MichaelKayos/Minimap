---
title: "Studio für interaktive Produktmodelle"
description: "Ideen mit Agenten in verständliche Abläufe, Objekte und prüfbare Aufträge übersetzen und das Produkt über seine Entwicklung hinweg nachvollziehen."
epic: "software-design"
---

# Studio für interaktive Produktmodelle

[Quellnavigation im Inventar](specs/quellnavigation.md) · Nächstes Inkrement nach #317 und #280.

**Regelentwürfe und Wiedergabe.** [Prüfweg mit Abbildungen](research/revisionen-und-regeln.md) für typisierte Revisionen, bearbeitbare Bedingungen, Reihenfolge, Wiederholung und Wirkungsanalyse. Das Speichern einer Tabelle aktiviert sie nicht.

**Deklarative Systeme ab 22.12.2026.** Die Zielzuordnung ist die erste integrierte Entscheidung mit einer gemeinsamen Datendefinition für Produkt, Erklärung und Simulation. [Zielarchitektur](../../docs/adr/0041-deklarative-entscheidungen.md) · [Untersuchung](research/deklarative-systeme.md) · [Arbeitsfolge 49–65](specs/autopilot.md#deklarative-systeme)

[Clickdummy und Prüfwege](../projektkarte/prototype/projektkarte/README.md) · [Review und Feinschliff](research/review.md) · [Architektur](../architecture/research/ecs.md) · [Produktmodell](../architecture/research/ecs-studio.md)

**Stand 03 und 04.** [Lesesicht und Varianten](../../docs/howto/architektur-einstieg.md#vom-fachobjekt-zur-variante) sind getrennte Dienste im Hauptprozess. Die Tests verwenden Fachadapter und temporäre Projektordner. Die produktive Verkabelung mit Fachquellen und Editor folgt separat.

## Bedienung

Eine Designerin beschreibt eine Kundenanfrage. Sie erstellt das Objekt „Anfrage“ mit Absender, Frist und Status. In seiner Detailansicht legt sie zwei Beispiele an. Sie öffnet die Eigenschaft „Status“, folgt dem Verweis zur Aktion „Antwort anfordern“ und spielt den Fehlerfall durch. Vor der Übergabe legt sie fest, was bei einer fehlenden Frist passieren soll. Ein Entwickler öffnet die technische Sicht auf dieselben Daten. Der Orchestrator erhält einen eindeutig gebundenen Auftrag mit Akzeptanzfällen.

1. Idee, Objekte, Ablauf und Übergabe sind die Einstiege. Technische Kennungen, Ereignisse und Schnittstellen sind bei Bedarf sichtbar. Alle Zustände haben ein Wort.
2. Jedes Objekt erhält automatisch einen Index seiner sichtbaren Einträge und Ansichten zum Anlegen, Lesen, Bearbeiten und Löschen. Fachrechte, Validierung und Versionen gelten für alle Wege. Referenzierte Daten und Instanzen gehören nicht automatisch in eine Vorlage oder einen Agentenauftrag.
3. Jede Komponente und jedes System haben eine Detailansicht. Die Oberfläche nennt sie Eigenschaften und Aktionen. Ein Nutzer kann sowohl einzelne Regeln als auch ganze Systeme in einer lokalen Kopie verändern. Navigieren bleibt ohne Schreibwirkung.
4. Eine Vorschau nennt ihre Grundlage. Die eigene Simulation und das fremde BPMN-Beispiel sind getrennt. Beobachtete Ergebnisse, manuelle Prüfungen, Produktentscheidungen und Entwürfe behalten ihre Herkunft.
5. Der geführte Ablauf soll vermeidbare Rückfragen verhindern. Ein Agent bereitet Änderungen mit ihren Folgen vor. Ein offener Zielkonflikt bleibt eine Frage, bis eine zuständige Person entscheidet. Jede neue Grundlage erfordert eine neue Zuordnung der Nachweise.
6. Das ECS ist der gemeinsame Unterbau für die Ansichten. Die fachlichen Schreibwege und die Hoheit über laufende Sessions bleiben bei ihren Modulen. Das Studio nutzt dieselben Definitionen wie Erweiterungen. Kopien erhalten keine zusätzlichen Rechte.

7. Die Projektkarte bleibt lesend. Der Weg über das Feature und über das Ticket wählt dasselbe Verhalten. Eine fehlende Aktion wird zuerst als Vorschau gezeigt. Nur „Am Ende hinzufügen“ ändert den Ablauf. Das Canvas-Beispiel und die eigene Simulation bleiben sichtbar getrennt.
8. Minimap erschließt auch bestehende Projekte. Zum Start wird die Zuordnung der Markierungen in Minimap an fünf Fällen rekonstruiert. Jede Aussage nennt ihren Geltungsbereich und Fundort. Absicht, implementierter Stand und überprüftes Verhalten bleiben getrennt. Ungeklärte Auswirkungen bleiben sichtbar.
9. Die erste Ideenbeschreibung löst einen Vorschlag für Objekte, Eigenschaften, Aktionen und Visualisierungen aus. Ändern der Eingabe entwertet ältere Vorschläge. Der Nutzer sieht und bestätigt Auswirkungen auf den Entwurf vor der Übernahme.
10. Minimap führt seine eigenen fachlichen Regeln aus derselben Bibliothek aus, die das Studio zeigt. In einer Kopie dürfen Nutzer die Regel oder den gesamten Zusammenhang anpassen. Jede aktive Entscheidung hat genau eine zuständige Fassung. Der erste Vergleich ist „Ziel zuordnen“ mit 95 und 64 Punkten und Mindestabstand 30 gegenüber 32.
11. Darstellung, Animation, Interaktion, Automation, Simulation und Dokumentation teilen sich Modellkennungen und Revisionen. Der Ereigniskatalog liefert Tatsachen, das Workflow-System koordiniert Wirkungen und Warten. Laufzeiten, Watcher und Verbraucher sind separat erfassbar. Fundstellen, lebende Instanzen und unbekannter Zustand dürfen nicht zusammengezählt werden.
12. Alle fachlichen Operationen sind über Studio, Erweiterungen, Agenten-CLI und MCP erreichbar. Identische fachliche Regeln und unterschiedliche Rechte je Aufrufer gelten gleichzeitig. Die bestehende Freigabe für Ansichten ist keine Schreiberlaubnis.
13. Der Orchestrator erhält einen versionierten, menschen- und maschinenlesbaren Auftrag mit Umfang, Ausschlüssen, Erfolgs- und Fehlerpfaden, Prüfweg, fixierten Quellen und offenen Entscheidungen. Eine geänderte Grundlage entwertet die Bestätigung. Entwurf, Simulation und Export beginnen keine produktive Arbeit.
14. Ein abgenommenes Ergebnis bleibt bis zum exakten Stand und Prüfnachweis navigierbar. Der persönliche Lesestand erledigt keine Prüfung. Mehrfach platzierte Objekte werden einmal gezählt. Nach Unterbrechungen wird die Sicht aus dauerhaften Quellen abgeglichen.
15. Eigene Erweiterungen lassen sich als Pakete exportieren, teilen und nach Prüfung lokal einsetzen. Für den späteren Marktplatz liefert Ticket 45 die verantwortliche Entscheidung vor der öffentlichen Umsetzung. Installation und Übernahme lokaler Rechte sind getrennt.
16. Zwei Beiträge auf demselben lokalen Stand lassen sich ohne Teamdienst vergleichen. 04 prüft die Revision, 24 zeigt die Vorschläge und erhält bei Konflikten die Auswahl. Erst 26 übergibt zwischen Rechnern. Es bleibt bis zum abgestimmten Dienst gesperrt.
17. Bei 29 ist nur die ECS-Anbindung beauftragt. Die produktive Abnahme mit stabiler Kennung und unveränderlichen Kopien ist eine Voraussetzung aus dem Studio-Methoden-Bereich. Ein Prototyp oder die Spezifikation aus #163 genügt nicht.
18. Die ursprünglichen 48 Nummern bleiben erhalten. Zu große Aufträge werden bei Bedarf über konkrete Vorgänger und abgegrenzte Teilaufträge geschnitten. Am 21.12.2026 wurden die 40 in der Einzelprüfung als Autopilot ausgewiesenen Aufgaben für Draft-PR #292 bestätigt. Kein Merge und kein Start durch die Übergabe.

## Integration und Reihenfolge

Der [Integrationsplan für App, Kern und Erweiterungen](../architecture/specs/plugin-app-core.md) ordnet die Korrekturen aus #288 und #289 vor dem produktiven Ereignis- und Hostanschluss ein. Für 05 und 34 werden testarchitektur/95 und erweiterungen/51 zusätzlich benötigt. 07 und 18 folgen über 05, 42 und 43 über 34. Die lokale Simulation 08 bleibt davon unabhängig.

Der erste lokale Durchstich umfasst 01–04, 08–12 und den Typeditor 36. 08 braucht keinen produktiven Eventbus. Der geführte Weg bis zum Schreiben von Einträgen setzt zusätzlich 33 und 37–40 mit ihren Vorgängern voraus. Er belegt die Entscheidung im laufenden Studio, die Eintragsverwaltung und den geführten Weg. Danach folgen vollständige Workflow-Anbindung, Bestandsanalyse, Zusammenarbeit und Übergabe. Die Reihenfolge pro Ticket steht unter „Blocked by“. Die Nummern sind keine lineare Baufolge. Der Marktplatz setzt eine gesonderte Entscheidung voraus.

Die offenen PRs sind Abgleichpunkte. Vor der Triage jedes Anschlusses die verfügbare Fassung feststellen und fehlende Verträge benennen. Keine zweite Implementierung eines fremden Vertrags. [#268](https://github.com/MichaelKayos/Minimap/pull/268) trägt die Karte, [#163](https://github.com/MichaelKayos/Minimap/pull/163) die Abnahmen, [#115](https://github.com/MichaelKayos/Minimap/pull/115) die Laufgrenzen, [#125](https://github.com/MichaelKayos/Minimap/pull/125) die verteilte Übernahme, [#276](https://github.com/MichaelKayos/Minimap/pull/276) die Skills, [#280](https://github.com/MichaelKayos/Minimap/pull/280) den Agentenkatalog und [#288](https://github.com/MichaelKayos/Minimap/pull/288) die Ereignisse. Eigene Tickets hier betreffen jeweils die ECS-Anbindung.

## Prüfbasis

Für den Schreibweg aus 04 gilt der [Arbeitsvertrag](specs/autopilot.md#arbeitsvertrag). Unveränderte Nutzdatenblöcke im Originaltext lassen. Für geänderte Blöcke die erwartete Revision und das Schema über den zuständigen Dateiport prüfen. Eine unbekannte Hauptversion lässt sich nicht überschreiben. Das Register aus 02 benötigt keinen Profilspeicher.

**Umsetzungsstand für 01 und 02.** Die reine Auflösung und das [Register](../../src/shared/studio/ecs-registry.ts) liegen unter `src/shared/studio/`. Registrierte Namen bestehen aus Anbieter und lokalem Namen, getrennt durch einen Doppelpunkt, und unterscheiden Groß- und Kleinschreibung. Die erste Fassung unterstützt Text, Wahrheitswerte und endliche Zahlen. Für Version 1.x sind die deklarierten Felder Pflicht. Eine fremde Hauptversion wird nicht aktiviert. Die ursprüngliche Zeichenfolge bleibt bei der Weitergabe erhalten. Eine Änderung einzelner Felder und das Speichern gehören zum Schreibweg aus 04, die Anbindung des Erweiterungs-Hosts zu 34.

[Prüfung der 48 Tickets und Abhängigkeiten](specs/autopilot.md). Die Freigabe zur Umsetzung ist keine Abnahme. Der Clickdummy ist ein lokaler Entwurf. Keine simulierte Prüfung gilt als Produktabnahme. Die Implementierung folgt [Architektur](../../docs/architecture.md) und [Tracker](../../docs/agents/issue-tracker.md). Für sichtbare Änderungen gehören deutsche und englische Texte, Tastaturbedienung und ein Prüfweg in der App dazu. Für Agenten- und Laufzeitpfade werden isolierte Testdaten und Port-Adapter verwendet.

## Gemeinsame Daten und sichere Ausführung

- [01 · Identität und Verweise je Umgebung](issues/01-identitaet.md)
- [02 · Komponenten und Systeme registrieren](issues/02-register.md)
- [03 · Sicht aus Fachquellen aufbauen](issues/03-projektion.md)
- [04 · Änderungen und Varianten speichern](issues/04-revisionen.md)
- [05 · Ereignisse mit dem Kern verbinden](issues/05-ereignisse.md)
- [06 · Laufzeiten erfassen und abgleichen](issues/06-runtimes.md)
- [07 · Watcher und Abonnements bilanzieren](issues/07-watcher.md)
- [08 · Simulation und Ereignisspur](issues/08-simulation.md)

## Bibliothek, Regelgraph und Projektkarte

- [09 · Studio-Bibliothek und Inspektor](issues/09-bibliothek.md)
- [10 · Regelgraph visuell bearbeiten](issues/10-editor.md)
- [11 · Eingebaute Entscheidung über Markierungen ausführen](issues/11-markierungen.md)
- [12 · Kopien vergleichen und lokal aktivieren](issues/12-varianten.md)
- [13 · Visualisierungen und Animationen ableiten](issues/13-visualisierung.md)
- [14 · Projektkarte mit Studio verbinden](issues/14-projektkarte.md)
- [15 · Inventar im Studio untersuchen](issues/15-inventar.md)

## Workflows und Automationen

- [16 · BPMN und ECS zusammenführen](issues/16-workflow-modell.md)
- [17 · Workflow-Varianten und Veröffentlichung](issues/17-workflow-version.md)
- [18 · Workflow-Auslöser und Wartepunkte](issues/18-workflow-ausloeser.md)
- [19 · Menschen, Prompts und Agenten binden](issues/19-workflow-akteure.md)
- [20 · Dienste, Git und Kompensation absichern](issues/20-workflow-dienste.md)
- [21 · Kontrollfluss und Laufgrenzen abbilden](issues/21-workflow-steuerung.md)
- [22 · Monitor, Journal und Wiederanlauf](issues/22-workflow-monitor.md)
- [23 · Workflow-Austausch und Skill-Ausgabe](issues/23-workflow-austausch.md)

## Vom Entwurf zur überprüfbaren Umsetzung

- [24 · Visualisierung aus der Produktidee vorschlagen](issues/24-ideen.md)
- [25 · Whiteboard-Platzierungen anbinden](issues/25-whiteboard.md)
- [26 · Parallele Beiträge und Teamübergaben](issues/26-team.md)
- [27 · Bestehende Projekte erschließen](issues/27-rekonstruktion.md)
- [28 · Lebende Dokumentation mit Standvergleich](issues/28-dokumentation.md)
- [29 · Methoden und Abnahmen versionieren](issues/29-abnahme.md)
- [30 · Aufträge für den Autopiloten ableiten](issues/30-autopilot.md)
- [31 · Prüfnachweise an Verhalten binden](issues/31-nachweise.md)
- [32 · Review nach längerer Abwesenheit](issues/32-review-uebersicht.md)

## Zugänge für Erweiterungen und Agenten

- [33 · Gemeinsamer Operationskatalog für ECS](issues/33-operationskatalog.md)
- [34 · Nutzererweiterungen mit ECS verbinden](issues/34-extensions.md)
- [35 · CLI und MCP aus dem Katalog ableiten](issues/35-cli-mcp.md)

## Objekte, Detailansichten und Übergabe

- [36 · Objekttypen und Eigenschaften ohne Code definieren](issues/36-objekttypen.md)
- [37 · Index und Detailseite automatisch erzeugen](issues/37-objektindex.md)
- [38 · Einträge anlegen, bearbeiten und löschen](issues/38-eintraege.md)
- [39 · Eigenschaften und Aktionen im Detail untersuchen](issues/39-bausteindetails.md)
- [40 · Geführter Einstieg für Design und Technik](issues/40-einstieg.md)
- [41 · Maschinenlesbarer Auftrag ohne stille Annahmen](issues/41-auftrag.md)
- [42 · Vollständigkeit der vier Zugänge sichern](issues/42-paritaet.md)

## Pakete und Marktplatz

- [43 · Pakete exportieren und isoliert erproben](issues/43-pakete.md)
- [44 · Paketupdates und Rückkehr verwalten](issues/44-updates.md)
- [45 · Veröffentlichung und Vertrauen für den Marktplatz klären](issues/45-vertrauen.md)
- [46 · Marktplatz für deklarative Pakete](issues/46-marktplatz.md)

## Migration und Abnahme

- [47 · Umstellung eingebauter Funktionen planen und prüfen](issues/47-migration.md)
- [48 · Gesamtabnahme von der Idee zum Nachweis](issues/48-gesamtabnahme.md)
