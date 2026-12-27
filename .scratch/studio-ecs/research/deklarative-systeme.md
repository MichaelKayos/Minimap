# Wie eine Regeländerung lokal bleibt

22. Dezember 2026 · Ausgangspunkt [#292 bei 611dca0a0](https://github.com/MichaelKayos/Minimap/tree/611dca0a028e2dfafc87118ef514d9ee1559ba1b) · [Entscheidung 0041](../../../docs/adr/0041-deklarative-entscheidungen.md) · [Plan](../specs/autopilot.md#deklarative-systeme)

## Fragestellung

Wie oft müssen wir dieselbe Entscheidung ändern, wenn sich eine fachliche Regel ändert? Der Referenzfall ist eine Markierung mit passendem Schlüssel und zwei bewerteten Kandidaten. Bei 95 und 64 Punkten beträgt der Abstand 31. Für die Vorgabe 30 reicht das zur automatischen Zuordnung. Für 32 liegen die beiden Kandidaten zu nah beieinander. Die Änderung muss vor dem Speichern sichtbar und nach Aktivierung wiederholbar sein.

## Befunde im Ausgangsstand

| Beobachtung | Auswirkung auf Änderungen | Entscheidung |
| --- | --- | --- |
| [marking-rule.ts](https://github.com/MichaelKayos/Minimap/blob/611dca0a0/src/shared/studio/marking-rule.ts) registrierte das System und las die Parameter über einen JSON-Umweg. Die Reihenfolge der Entscheidungen stand in TypeScript. | Die Bibliothek konnte Feldnamen zeigen, aber der Editor konnte die gewinnende Bedingung nicht aus der Definition erklären. | Die Tabelle besitzt Bedingungen, Priorität und Ergebnis. Die Bindung löst Vergleiche einmal je Plan auf. |
| [reanchor.ts](https://github.com/MichaelKayos/Minimap/blob/611dca0a0/src/shared/studio/reanchor.ts) trennt bereits Bewertung, Entscheidung und Schutz bestätigter Ziele. | Ein Umbau der Bewertung würde die Beurteilung einer Regeländerung erschweren. | Nur die Entscheidung über vorhandene Bewertungen wandert in Daten. Den bisherigen Korpus weiter prüfen. |
| [ecs-graph.ts](https://github.com/MichaelKayos/Minimap/blob/611dca0a0/src/shared/studio/ecs-graph.ts) verwendet bereits die Markierungsentscheidung im Vergleichsknoten. [ecs-simulation.ts](../../../src/shared/studio/ecs-simulation.ts) verwendet die vorhandene Workflow-Engine ohne Ausführungsadapter. | Die Wege lassen sich an einer gemeinsamen Schnittstelle vergleichen. | Vorschau und Produkt nutzen dieselben Vergleiche. Die Vorschau darf auch ohne zweiten Kandidaten laufen. |
| [product-model.ts](https://github.com/MichaelKayos/Minimap/blob/611dca0a0/src/main/studio/product-model.ts) prüfte die Version des Dokuments und die gewählte Revision samt Abstand. | Derselbe Abstand kann bei einer später geänderten Entscheidung etwas anderes bedeuten. | Neue Aktivierungen binden auch den Inhalt der integrierten Tabelle. Die Wahl bleibt lokal. |
| [model-evidence.ts](https://github.com/MichaelKayos/Minimap/blob/611dca0a0/src/main/studio/model-evidence.ts) erkannte den Funktionskopf der bisherigen Regel. | Die Markierung eines unveränderten Adapters könnte eine geänderte Definition übersehen. | Die Referenz verweist auf die Daten. Eine verallgemeinerte Wirkungsanalyse muss später auch Auswerter und Quellen berücksichtigen. |

## Vergleich der Muster

- [Camunda, Trefferregeln für Entscheidungstabellen](https://docs.camunda.io/docs/components/modeler/dmn/decision-table-hit-policy/) unterscheidet unter anderem FIRST und UNIQUE. FIRST erhält die bisherige Priorität bei Überschneidungen. UNIQUE würde solche Fälle ablehnen. Wir übernehmen die geordnete Auswahl ohne vollständigen DMN- oder FEEL-Interpreter. Ein Austausch im DMN-Format ist damit nicht zugesichert.
- [Temporal, deterministische Workflow-Definitionen](https://docs.temporal.io/workflow-definition#deterministic-constraints) beschreibt reproduzierbare Entscheidungen aus einer Historie und die Trennung externer Arbeit. Für Minimap bedeutet das, dass Bewertungen als Eingaben vorliegen. Eine spätere Wiederholung darf weder die Seite erneut messen noch einen Agenten aufrufen. Deshalb braucht jede wiederholbare Spur auch die ursprüngliche Semantik der Operatoren.
- [Microsoft, CQRS](https://learn.microsoft.com/en-us/azure/architecture/patterns/cqrs) trennt Lese- und Änderungsmodelle und beschreibt die Kosten verteilter Projektionen. Für den ersten Fall genügen der heutige Projektspeicher und eine berechnete Ansicht. Ein zweiter Speicher würde zusätzliche Fragen zur Aktualität erzeugen.
- [W3C, PROV-DM](https://www.w3.org/TR/prov-dm/) unterscheidet Artefakte, Aktivitäten und Verantwortliche. Eine Testdatei, die Ausführung eines Tests und die Freigabe durch eine Person bleiben deshalb drei verschiedene Nachweise. Für Minimap genügen zunächst typisierte Verweise, ohne neuen Graphdatenbankbetrieb.

## Versuchsaufbau und Ergebnis

Die eingefrorene Vergleichsfunktion in [marking-rule.test.ts](../../../tests/unit/shared/studio/marking-rule.test.ts) reproduziert den alten Ablauf ausschließlich im Test. Sie prüft 7 Abstände × 10 führende Werte × 9 zweite Werte × 2 Schlüsselzustände. Die 1.260 Vergleiche umfassen auch synthetische Randwerte und sind kein statistischer Beleg für die Qualität der vorgeschalteten Bewertung.

Die Tests ändern außerdem die Zeilenreihenfolge und mutieren die Eingabe nach dem Übersetzen. Ein bereits gebundener Plan behält sein Ergebnis. Doppelte IDs, falsche Versionen und unbekannte Operatoren werden verworfen. Elf Szenarien in [reanchor.test.ts](../../../tests/unit/shared/studio/reanchor.test.ts) vergleichen Zuordnung, Erklärung und Simulation einschließlich der exakten Grenze. Der zusätzliche Grenzfall 90,1 und 60,1 korrigiert eine bisherige Abweichung außerhalb der 1.260 Vergleichsproben. Binäre Subtraktion ergab knapp unter 30 und damit trotz angezeigter 30 eine Mehrdeutigkeit. In ganzen Zehntelpunkten gilt die Grenze exakt. Mit 60,2 bleibt es bei Mehrdeutigkeit. Die ursprünglichen Tests zu Geometrie, Kollisionen und bestätigten Zielen bleiben bestehen.

| Änderung | Erwartete Änderungsorte | Was stabil bleibt |
| --- | --- | --- |
| Abstand einer lokalen Kopie | Eine Auswahl im Studio, explizite Aktivierung | Programmcode, Original und andere Projekte |
| Zusätzliche Zeile mit bekannten Fakten und Ergebnissen | Definition, Fassung und fachlicher Test | Auswerter und Darstellung |
| Neuer Fakt oder Operator | Fachadapter, Operatorvertrag, Übersetzungen und Tests | Unbeteiligte Plugins und App-Zusammenbau |
| Neue Darstellung | Renderer und dessen Tests | Regelrevision und fachliche Nachweise |

Die zweite Zeile ist eine zu überprüfende Zielgröße. Die heutige Probe verändert Beispieldaten im Test. Ticket 64 prüft den Aufwand unabhängig an einer zweiten Entscheidung. Für Laufzeitkosten gibt es hier keine belastbare Vergleichsmessung.

## Prüfung im laufenden Studio

Der Test lief in einem eigenen Windows-Profil mit einer lokalen Kopie der drei Referenzdateien und der Bereichsbeschreibung. Über **Studio → Produktmodell → Regeln** wurde eine Kopie mit Mindestabstand 32 angelegt. Die Gegenüberstellung zeigt bei den Werten 95 und 64 einen tatsächlichen Abstand von 31. Vor Aktivierung bleibt der Standard 30 wirksam. Nach dem Speichern und Aktivieren zeigt das Studio die lokale Kopie mit Revision 1 an. Nach der Rücknahme ist wieder der Standard aktiv. Beim erneuten Öffnen bleibt die Kopie als Entwurf verfügbar. Die Prüfung brauchte weder eine Agentensession noch einen externen Dienst.

![Erklärung der ersten passenden Zeile mit Vergleich zur lokalen Vorgabe](../issues/assets/51-entscheidung-erklaeren-1.png)

## Grenzen und weiterer Umfang

### Prüfläufe des Durchstichs

- [6d60f0478](https://github.com/MichaelKayos/Minimap/actions/runs/50985423956) und der lokale Gesamtcheck meldeten `RuleVariants.vue(74,8) TS2379`. Für die Vorschau ohne Umgebung war die Kennung optional. Der Renderer verwendet für diesen Fall eine definierte leere Kennung.
- [1d0950eed](https://github.com/MichaelKayos/Minimap/actions/runs/50986267343) bestand die Typprüfung, die acht Entfernungsproben und die Linux-Tests. Die Qualitätsprüfung meldete eine zu komplexe Vorlage in `RuleVariants.vue`. Die Variante und die aktive Vergleichsgrundlage werden nun gemeinsam als Eingabe der Erklärung berechnet.
- Nach der Korrektur der Dezimalgrenze bestanden 60 gezielte Tests aus sieben Dateien. Nach Vereinfachung der Vorlage bestanden 14 Tests für Erklärung, Varianten und Produktmodell. Prüfungen aus mehreren Läufen werden nicht addiert.

Der aktuelle Stand [819066e77](https://github.com/MichaelKayos/Minimap/actions/runs/50989514474) bestand die drei Linux-Electron-Gruppen, alle acht Entfernungsproben und 24.345 Tests in 2.539 Dateien. 30 Tests wurden übersprungen. Keine Funktion überschritt die Qualitätsschwellen. Der [frühere Stand db3acb207](https://github.com/MichaelKayos/Minimap/actions/runs/50988147111) hatte den deutschen Testtitel als festen Oberflächentext gemeldet. Die Quellenprüfung verwendet nun die stabile Kennung der Regel. Der lokale Gesamtlauf meldete zusätzlich zum inzwischen korrigierten TS2379 den Textanker und einen Timeout in `EnvironmentView.ssr.test.ts:43`. Im Nachlauf bestanden alle 48 Tests der vier betroffenen Dateien. Der Schnellcheck bestand mit 10.920 Tests. Das Änderungsaudit gegen 611dca0a0 meldete keinen blockierenden Befund in 47 geänderten Dateien und zwei Hinweise auf wiederkehrende CSS-Deklarationen.

### Offene Arbeiten

Nachtrag zum zweiten Durchgang in #292. [Revisionen und Regeln](revisionen-und-regeln.md) beschreibt den inzwischen vorhandenen Tabellenentwurf, die lokale Wiederholung und den zweiten Testfall zur Wiederverwendung des Auswerters. Die folgende Abgrenzung bezieht sich auf den ersten Durchstich bis 53.

Die Tabelle ist als typisierte, serialisierbare Konstante ausgeliefert. Eine Änderung der eingebauten Tabelle erfordert weiter einen Build. Der Editor erklärt diese Tabelle und kann den freigegebenen Abstand einer Variante ändern. Freie Zeilenänderungen, allgemeiner Import, standübergreifende Wiedergabe und produktive Wirkungen folgen eigenen Prüfschritten. Der bisherige lokale Quellenvergleich ist auf die drei bekannten Dateien begrenzt. Die Übertragung auf Workflows soll deren bestehende Engine und deren Lebenszyklus nutzen.
