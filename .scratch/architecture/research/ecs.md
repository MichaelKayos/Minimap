# Ein erweiterbares Entity Component System für Minimap

Diskussionsentwurf vom 21. Dezember 2026. **Minimap nutzt seine eigene ECS-Bibliothek. Alle eingebauten Produktfunktionen sollen im Studio einsehbar, kopierbar und anpassbar sein.** Entwickler per Code und Nutzer im visuellen Editor verwenden dieselben Entitäten, Komponenten und Systeme. Offen sind die technische Umsetzung und die Reihenfolge der Migration.

Nutzer sollen eigene Erweiterungen als Pakete exportieren, teilen und langfristig auf einem Minimap-Marktplatz veröffentlichen können. [Vom Entwurf zur überprüfbaren Änderung](ecs-studio.md) beschreibt den geführten Studio-Prozess, den Paketlebenszyklus und die Anbindung an die offenen PRs.

## Das Studio arbeitet mit einem gemeinsamen Systemmodell

**Produktziel.** Bei der ersten Beschreibung einer Idee bereitet der Agent ein Systemmodell vor. Diagramm, Animation, Interaktion, Automation, Simulation und Dokumentation sind Ansichten oder Ausführungen derselben versionierten Definition. Eigene Erweiterungen, Studio, CLI und MCP sollen den gesamten fachlichen Funktionsumfang erreichen können. Eine Änderung am System muss bis zu ihren Auswirkungen auf betroffene Ansichten und Prüffälle nachvollziehbar sein.

[Interaktiver Versuch](../../projektkarte/prototype/projektkarte/dist/clickdummy.html#systeme) · [Prüfwege und Grenzen](../../projektkarte/prototype/projektkarte/README.md)

| Gegenstand | Zuständigkeit |
| --- | --- |
| Idee und Vorschlag | Der Agent schlägt Entitäten, Komponenten, Systeme, Beziehungen und fehlende Entscheidungen vor. Die Vorschau zeigt Annahmen und die Basisrevision. Erst die Übernahme erzeugt die eigene Variante. |
| Darstellung | Der Renderer ordnet IDs den Knoten, Übergängen, Ansichten und Bedienelementen zu. Eine Nutzeraktion erzeugt einen fachlichen Befehl. Animationen folgen den beobachteten Übergängen. Bei reduzierter Bewegung bleiben Statuswort und Endzustand sichtbar. |
| Ereignis | Der Katalog aus [#288](https://github.com/MichaelKayos/Minimap/pull/288) beschreibt eingetretene Tatsachen. Eine Wiedergabe einer alten Spur startet keine Automation. Eingriffe vor einem Lauf bleiben getrennte Entscheidungen. |
| Ablauf | Der Workflow bindet das freigegebene Modell, Eingaben, Betriebsart, Grenzen und Rechte. Laufjournal und Prüfpunkte bleiben beim Workflow. Das ECS kann die Sicht auf einen Lauf jederzeit aus diesem Stand wiederherstellen. |
| Runtime und Watcher | Jede Registrierung braucht Eigentümer, Geltungsbereich, Quelle, Start- und Endbedingung, abonnierte und gelieferte Ereignisse. Eine konkrete Instanz ergänzt Laufkennung, letzten erfolgreichen Abgleich und Zustand. Ein Codefund ist kein Lebenszeichen. |
| Dokumentation | Aus der Definition entstehen Ablauf und technische Beschreibung. Der beobachtete Verlauf und die Nachweise beziehen sich auf die konkrete Fassung. Unterschiede zur Abnahme bleiben sichtbar. |

### Ein Operationskatalog und vier Zugänge

Der [Katalog von PR #280](https://github.com/MichaelKayos/Minimap/blob/1049c9e15c9eb707b11f334ebe2de244acfe634d/src/shared/agent-api/catalog.ts) ist der Anschluss für den neuen Bereich `ecs`. Folgende Operationen sind Entwurf. Die Namen unten sind noch keine installierten Befehle.

| Studio | Nutzererweiterung | CLI | MCP |
| --- | --- | --- | --- |
| System ansehen | `api.ecs.inspect` | `minimap ecs inspect` | `ecs_inspect` |
| Änderung vorschlagen | `api.ecs.propose` | `minimap ecs propose` | `ecs_propose` |
| Variante bearbeiten | `api.ecs.edit` | `minimap ecs edit` | `ecs_edit` |
| Simulieren | `api.ecs.simulate` | `minimap ecs simulate` | `ecs_simulate` |

Alle Operationen, auch Registrierung, Typen, Ereignisabos, Visualisierung, Prüfen, Paketimport, Export, Veröffentlichen und Rückkehr zur Vorversion, sollen aus derselben Beschreibung hervorgehen. Diese enthält Eingabe- und Ausgabeschema, Fehlergründe, benötigte Fähigkeit, Versionsbereich, Seiteneffekte und Verhalten ohne Fenster. Der Erweiterungs-Host erhält einen typisierten Adapter. Die CLI und der Server `minimap` nutzen die vorhandene Identität des Aufrufers. Ohne Fenster funktionieren Modellzugriff, Vergleich, Simulation und Dokumentation aus freigegebenen Quellen.

Volle Funktionsabdeckung und Rechte sind getrennte Fragen. Die Stufe „Steuern“ in #280 umfasst Navigation, Zeigen und Markieren. Änderungen, Aktivierungen und Außenwirkungen brauchen eigene Rechte je Operation. Über der erteilten Stufe folgt `access-pending`. Ein widerrufener Zugriff beendet Abos und wird vor der nächsten Wirkung erneut geprüft. Bei veralteter Basisrevision liefert der Handler einen Konflikt mit dem Vergleich zum aktuellen Stand. Die Freigabe einer Erweiterung überträgt sich nicht auf Agenten oder exportierte Pakete.

**Prüfvertrag.** Dieselbe Operation mit identischer Identität, Fassung und Eingabe über alle vier Adapter ausführen. Modell, Fehlergrund und beobachtete Ereignisse müssen übereinstimmen. Negative Fälle sind abgelaufene Rechte, doppelte Zustellung, fehlende Quelle, veraltete Revision und ein Simulationsereignis, das versehentlich einen echten Auslöser erreicht. Vor Produktivbetrieb die statische Inventur gegen die registrierten Laufzeiten und Abonnements vergleichen. Nicht zugeordnete Instanzen bleiben sichtbar.

## Vom sichtbaren Verhalten zur eigenen Variante

Mira fragt sich, warum das Studio eine Markierung nach einer Seitenänderung automatisch wiedergefunden hat. Über „Im ECS öffnen“ gelangt sie von der Markierung zur tatsächlich ausgeführten Fassung der Funktion. Derselbe Einstieg ist über die Bibliothek unter „Minimap → Studio → Markierungen wiederfinden“ erreichbar.

Heute entscheidet [decide](../../../src/shared/studio/reanchor.ts) in TypeScript über bewertete Kandidaten. Für den Versuch wandert diese Entscheidung als erste eingebaute Regel in die Bibliothek. Der Editor zeigt die Bedingungen in ihrer Auswertungsreihenfolge und die Werte eines Beispieldurchlaufs.

1. **Nachvollziehen.** Der beste Treffer hat einen passenden Schlüssel und 95 Punkte, der zweite 60. Der erste erreicht die nötigen 90 Punkte. Sein Vorsprung von 35 erfüllt den Mindestabstand von 30. Die Regel ordnet ihn automatisch zu.
2. **Kopieren.** Mira wählt „Eigene Variante erstellen“. Der Entwurf erhält eine eigene Kennung und merkt sich die genaue Ausgangsfassung. Er verweist weiter auf die vorhandene Kandidatenbewertung. Die Kopie enthält weder echte Rückmeldungen noch erteilte Rechte.
3. **Anpassen.** Mira setzt den Mindestabstand auf 40. Im direkten Vergleich zeigt das Original „Automatisch zugeordnet“ und ihre Variante „Mehrdeutig“. Der Editor hebt beide Bedingungen hervor, die den Abstand verwenden. Mira kann auch den Entscheidungsweg umbauen und etwa eindeutige Treffer zunächst nur vorschlagen lassen.
4. **Verwenden.** Mira wählt „In dieser Umgebung anstelle des Originals verwenden“. Beim nächsten Aufruf wird genau eine Fassung ausgewertet. Das Studio zeigt an der Markierung, welche Variante entschieden hat. Andere Umgebungen und Teammitglieder behalten ihre bisherige Auswahl.
5. **Zurückwechseln.** „Minimap-Standard verwenden“ stellt die eingebaute Regel für künftige Aufrufe wieder her. Miras Entwurf bleibt in der Bibliothek. Bereits bestätigte Zuordnungen bleiben bestehen.

### Was das für die Architektur verlangt

- **Eine ausführbare Definition.** Die App lädt die eingebaute Funktion aus demselben Register wie die eigene Variante. Aus dieser Definition entstehen die Ansicht im Studio und das Verhalten zur Laufzeit. Eine nachgezeichnete Kopie der TypeScript-Logik würde mit der Zeit abweichen. Während der Migration kennzeichnet die Bibliothek noch nicht bearbeitbare Teile ausdrücklich.
- **Bearbeitung bis zur fachlichen Entscheidung.** Wer „Markierungen wiederfinden“ öffnet, kann bis zu den Bedingungen und Ausgaben navigieren. Ein einzelner undurchsichtiger Aufruf der gesamten Funktion würde das Ziel verfehlen. Technische Grundoperationen wie das Lesen des Browserbaums bleiben als Bausteine mit dokumentierten Ein- und Ausgängen sichtbar. Rechteprüfung und exklusiver Zugriff auf laufende Sessions gelten für jede Variante.
- **Eindeutige Auswahl.** Vorschlag für den ersten Versuch ist eine lokale Zuordnung je Umgebung von der eingebauten Funktion zur aktiven Fassung. „Zusätzlich verwenden“ eignet sich für eine zweite Ansicht. Bei einer Entscheidung mit genau einem Ergebnis gilt „Ersetzen“. Eine Kopie allein ändert noch kein Verhalten.
- **Updates mit Herkunft.** Bei einem Update vergleicht das Studio Ausgangsfassung, neue Minimap-Fassung und eigene Variante. Ändert Minimap dieselbe Bedingung wie Mira, entscheidet sie im Vergleich, welche Änderung sie übernimmt. Solange die Variante kompatibel ist, bleibt sie aktiv. Bei fehlenden Abhängigkeiten erklärt das Studio den Konflikt vor der nächsten Ausführung. Ein lokaler Start mit den eingebauten Fassungen muss auch bei einem defekten Studio-Entwurf möglich bleiben.

Für die Migration sind zwei Fragen getrennt zu beantworten. Kann Mira die tatsächlich verwendete Regel austauschen? Und wo werden die Rückmeldungen gespeichert? Für den Versuch bleibt die bestehende Dateiablage erhalten. So lässt sich das erste Ziel ohne vorherigen Austausch aller Datenmodelle prüfen.

## Was soll durch eine Erweiterung einfacher werden?

Eine Erweiterung „Prüfbedarf“ soll an einem Flow-Schritt, einer Studio-Rückmeldung und einem Ticket funktionieren. Im Studio will ich alle offenen Prüfungen finden. Auf dem Whiteboard soll dieselbe Prüfung an jeder passenden Platzierung erscheinen. Im Teamraum möchte ich gezielt eine Prüfung übergeben können. Wie viele Stellen muss die Erweiterung dafür kennen?

Das ist eine stärkere Probe als drei ähnliche Karten zu rendern. Sie verlangt eine gemeinsame Abfrage über fachliche Grenzen hinweg. Gleichzeitig muss etwa das Schließen einer Prüfung vom Schließen eines Tickets unabhängig bleiben.

## Drei Wege für dieselbe Aufgabe

| Ansatz | Wie entsteht die Prüfliste? | Wo fällt der Aufwand an? |
| --- | --- | --- |
| Fachmodule mit Erweiterungspunkten | Die Erweiterung sammelt prüfbare Objekte über die jeweiligen Angebote der Module. | Wenig Infrastruktur. Weitere Erweiterungen müssen dieselben Unterschiede erneut behandeln, sofern es kein gemeinsames Angebot gibt. |
| Gemeinsame ECS-Sicht je Umgebung | Die Fachmodule liefern ausgewählte Komponenten. Die Erweiterung ergänzt eigene Daten und fragt passende Kombinationen ab. | Zuordnung von Identitäten, Aktualisierung und Lebensdauer der Sicht. Bestehende Schreibwege bleiben erhalten. |
| ECS als führendes Modell für alle Entitäten | Sämtliche Änderungen laufen über Systeme, die Komponenten der gemeinsamen Welt ändern. Dateien und Prozesse brauchen Adapter. | Einheitlicher Zugriff. Dafür müssen wir auch externe Dateiänderungen, exklusive Sessionkontrolle, Wiederanlauf und inkompatible Erweiterungsversionen in diesem Modell abbilden. |

**Arbeitshypothese.** Mit der mittleren Variante und ausführbaren Systemen anfangen. Jeder Bereich kann Entitäten für andere sichtbar machen. Ob auch die führenden Daten ins ECS gehören, lässt sich pro Bereich entscheiden. Die beiden technischen Versuche unten ergänzen den fachlichen Durchstich im Studio.

## Eine Entität kann an mehreren Orten vorkommen

Mira platziert den Schritt „Datei verlassen“ auf zwei Boards. Im Hauptboard folgt er dem Entwurf, im Fokusboard dokumentiert er die geprüfte Fassung. Jan verschiebt die Karte im Fokusboard. Mira ändert den Schritt.

| Entität | Komponenten im Versuch | Zuständig |
| --- | --- | --- |
| Schritt S | Titel, aktuelle Revision 8, Bezug zum Feature | Studio |
| Platzierung A | Hauptboard, Position, Verweis auf S in der aktuellen Fassung | Whiteboards |
| Platzierung B | Fokusboard, Position, Verweis auf S in Revision 7 | Whiteboards |
| Prüfung P | Ziel S in Revision 7, Status offen, Prüffrage | Erweiterung Prüfbedarf |

Nach beiden Änderungen zeigt A die neue Fassung. B steht an Jans neuer Position und zeigt weiter Revision 7. P bleibt genau einmal in der Prüfliste. Bei A steht „Frühere Fassung“, bei B „Prüfung offen“. Ein Freigabevermerk für Revision 7 gilt nie automatisch für Revision 8.

Eine **Entität** hat eine stabile Identität im vereinbarten Geltungsbereich. Eine **Komponente** beschreibt Daten mit Schema und Eigentümer. Ein **System** reagiert auf passende Kombinationen. Das System für Prüfhinweise findet Platzierungen mit einem Verweis, löst dessen Revision auf und ordnet die Prüfungen nach Ziel zu. Ein System für die Prüfliste braucht keinerlei Boardposition. Der Verweis zwischen Entitäten ist hier genauso wichtig wie die Komponenten auf einer Entität.

Fehlt S, bleiben die Platzierungen mit „Quelle fehlt“ erhalten. Ein Duplikat des Schritts erhält eine eigene Identität. Eine zweite Platzierung desselben Schritts behält den Bezug. Eine Umbenennung ändert keine Identität. Wie ein Markdown-Ticket über verschiedene Projektkopien hinweg stabil erkannt wird, ist vor einem Teamversuch zu klären.

## Was eine Erweiterung wissen muss

1. Sie meldet über den Erweiterungsmechanismus einen eindeutigen Namen, Schemaversion, erlaubte Zielarten und die zuständige Ablage für ihre Komponenten an. Nur der Eigentümer migriert seine Daten. Unbekannte Versionen bleiben beim Speichern anderer Inhalte unangetastet.
2. Sie fragt über eine begrenzte Schnittstelle die für sie sichtbaren Entitäten mit bestimmten Komponenten ab. Ein Anfangsstand und nachfolgende Änderungen müssen zusammenpassen. Eine aus den Quellen neu aufgebaute Sicht muss dasselbe Ergebnis liefern. Änderungen lösen gezielt neue Berechnungen aus. Ein fortlaufender Spieltakt ist dafür unnötig.
3. Sie stellt eigene Befehle wie „Prüfung anlegen“ bereit. Für fremde Änderungen verwendet sie die Befehle des zuständigen Moduls. Dieses prüft Rechte, Ziel und erwartete Revision beim Ausführen. Ein frei beschreibbares Statusfeld könnte diese Regeln umgehen.
4. Beim Abschalten verschwinden ihre Systeme und Anzeigen. Gespeicherte Prüfungen bleiben erhalten. Nach dem Einschalten muss die Liste ohne Duplikate zurückkehren.

Die ECS-Sicht wäre intern je Umgebung aufgebaut. Über den bestehenden [Vertrag](../../../docs/adr/0024-ein-vertrag-ueber-jede-verbindung-kein-daemon.md) gehen nur zugelassene Abfragen, Ergebnisse und Befehle. Der Versuch soll den [Erweiterungsentwurf](https://github.com/MichaelKayos/Minimap/blob/c7474ec88823467d11b70cda32883de41a8f67bf/.scratch/erweiterungen/spec.md) nutzen. Dort beschreiben Fähigkeiten, was eine Erweiterung anbieten kann. Komponenten beschreiben, welche Daten an einer Entität vorliegen. Eine vorhandene Komponente erteilt keine Berechtigung.

## Studio → ECS

Der eigene Studio-Bereich beantwortet zuerst „Was kann ich wiederverwenden?“. Ein zweiter Blick beantwortet „Warum sehe ich an dieser Karte diesen Hinweis?“.

| Ansicht | Beispiel |
| --- | --- |
| Bibliothek | Nach Entitäten, Komponenten und Systemen sowie nach Minimap oder Erweiterung filtern. Auch ohne geöffnete Projektdaten mit Beispielen durchsuchbar. |
| Detail einer Komponente | „Quellverweis“ zeigt Schema, Version, zuständiges Modul, erlaubte Ziele, Speicherort und die Systeme, die ihn lesen. Von dort zu „Prüfhinweise“ wechseln. |
| System | „Prüfhinweise“ zeigt benötigte Komponenten, Auslöser, abgeleitete Anzeige und einen Fall mit fehlender Quelle. |
| Inspektor | Von B über den Verweis zu S und P navigieren. Angeforderte und aktuelle Revision vergleichen. Nur Werte anzeigen, die der aktuelle Nutzer lesen darf. |

Aus jedem Bibliothekseintrag führt „Verwenden“ in den visuellen Editor. „Als eigenen Entwurf übernehmen“ legt eine unabhängige Definition mit eigener Kennung an. Eingebaute Definitionen bleiben unverändert. Typbeschreibungen und Beispieldaten kommen aus derselben Registrierung wie die Laufzeit. Echte Instanzen erscheinen erst im gewählten Projektkontext. Die Bibliothek muss ohne freigegebene Projekte, laufende Session oder Teamkonto nützlich sein.

### Eine Nutzerin baut „Prüfbedarf“ ohne Code

Mira möchte auf Karten erkennen, welche Fassung bereits geprüft wurde. Sie beginnt mit einer leeren Erweiterung. Links sucht sie Bausteine in der Bibliothek, in der Mitte bearbeitet sie den Entwurf, rechts sieht sie das Ergebnis an zwei Beispielkarten.

1. **Komponente definieren.** Mira legt „Prüfauftrag“ an. Sie fügt eine Pflichtfrage als Text, einen Status mit den Werten „Offen“ und „Erledigt“ und einen Zielverweis mit fester Revision hinzu. Der Editor erklärt, welche Ziele eine feste Revision unterstützen.
2. **Entität zusammenstellen.** Sie kombiniert „Prüfauftrag“ mit dem vorhandenen „Titel“ und speichert die Kombination als Vorlage „Prüfung“. Über „Beispiel anlegen“ erzeugt sie P für Schritt S in Revision 7. Die Vorlage beschreibt den Aufbau. Jede daraus erzeugte Prüfung hat eine eigene Identität.
3. **System zeichnen.** Mira verbindet „Platzierungen mit Quellverweis“ und „Offene Prüfaufträge“ über die gemeinsame Zielkennung. Sie vergleicht die angezeigte mit der geprüften Revision. Bei Gleichheit erscheint „Prüfung offen“, sonst „Frühere Fassung“, sofern die Prüfung älter ist. Ohne passende Prüfung entfällt der Hinweis. Der Editor bietet nur Anschlüsse mit passenden Datentypen an.
4. **In Minimap einbauen.** Als Ausgabe wählt sie „Hinweis an Whiteboard-Karte“. Zusätzlich bindet sie die offenen Prüfungen als Liste im Studio ein. Die Aktion „Prüfung anlegen“ öffnet am ausgewählten Schritt ein Formular mit vorbelegtem Ziel. Damit lässt sich die Erweiterung außerhalb des Editors benutzen.
5. **Ausprobieren.** Mira ändert die Beispielrevision und verfolgt die Werte an jeder Verbindung. Sie markiert P als erledigt. Beide Hinweise verschwinden. „Rückgängig“ stellt den Versuch wieder her. Kein Test schreibt ins Projekt.
6. **Aktivieren.** Die Vorschau nennt betroffene Ansichten, gelesene Daten und mögliche Schreibaktionen. Mira aktiviert eine geprüfte Fassung lokal. Weitere Bearbeitungen bleiben Entwurf. Nach dem Abschalten verschwinden Formular, Liste und Hinweise, ihre Prüfungen bleiben erhalten.

### Was Code und Editor gemeinsam haben

Vorschlag für eine gemeinsame, versionierte Beschreibung je Erweiterung. Sie enthält Definitionen, Abhängigkeiten, benötigte Rechte, Verbindungen und Beiträge zur Oberfläche. Der Editor speichert zusätzlich die Anordnung der Bausteine. Eine verschobene Box ändert das Verhalten nicht.

| Aufgabe | Im Studio | Im Code |
| --- | --- | --- |
| Daten modellieren | Felder, Verweise und Vorlagen kombinieren | Dieselben Definitionen deklarieren und mit Beispielen testen |
| Verhalten ergänzen | Abfragen, Bedingungen, Berechnungen und zulässige Aktionen verbinden | Dieselben Regeln deklarieren oder neue typisierte Bausteine implementieren |
| Oberfläche erweitern | Formular, Liste, Aktion oder Hinweis an einem angebotenen Ort platzieren | Weitere Anzeigearten oder Einbauorte über den Erweiterungsmechanismus bereitstellen |

Deklarative Systeme lassen sich in beiden Richtungen bearbeiten. Für einen programmierten Baustein zeigt der Editor Eingänge, Ausgänge, Rechte und Beispiele. Seine interne Implementierung bleibt im Code. Fehlt die Erweiterung, bleibt die Verbindung sichtbar und das betroffene System inaktiv. Eine Nutzerin kann ihren eigenen Baustein aus mehreren verbundenen Schritten mit benannten Ein- und Ausgängen speichern und in einem zweiten System wiederverwenden.

### Wo ein System endet und ein Workflow beginnt

„Welche Karten brauchen gerade einen Hinweis?“ ist eine laufend neu ausgewertete Abfrage. Sie darf beliebig oft berechnet werden. „Bitte Jan um ein Review und warte auf seine Antwort“ ist ein Auftrag mit einem Anfang, möglichen Nebenwirkungen und einem Ende. Dafür bietet sich der vorhandene [Workflow-Entwurf](../../workflows/spec.md) an. Das ECS kann einen typisierten Auslöser liefern und das Ergebnis anzeigen.

Eine erneute Berechnung darf keine zweite Anfrage senden. Im Versuch löst nur die bestätigte Aktion „Review anfordern“ einen Auftrag aus. Für spätere Automatik wären Übergänge, doppelte Zustellung und Schleifen zu prüfen. Das Öffnen eines Projekts oder der Import einer geteilten Erweiterung aktiviert keine Automatik und übernimmt keine Rechte.

## Was Multiplayer zusätzlich braucht

| Fall | Was das ECS zeigen kann | Welche Entscheidung anderswo fällt |
| --- | --- | --- |
| Teamraum | Vorschau der ausdrücklich gewählten Felder | Wer darf welche Quelle mit wem teilen? Auch verschachtelte Verweise dürfen keine privaten Inhalte nachladen. |
| Teamboard | „In Arbeit bei Mira“ mit Zeitpunkt des letzten Abgleichs | Bei zwei gleichzeitigen Übernahmen muss eine gemeinsame Stelle entscheiden, falls Exklusivität zugesagt wird. Offline ist der Stand unbekannt. |
| Übergabe | Prüffrage, freigegebener Stand und Empfänger | Die Übergabe muss nach Miras Abmeldung abrufbar bleiben. Die Kontrolle über ihre Session bleibt lokal. |
| Whiteboard | Geteilte Platzierung, persönliche Anheftung und flüchtiger Cursor als getrennte Daten | Was gehört in die Projektdatei, ins Profil oder nur zur aktuellen Verbindung? Was passiert bei zwei Bewegungen derselben Karte? |

Für den Versuch bleiben Inhalte standardmäßig lokal. Ein Team erhält eine eigens zusammengestellte Vorschau und nach Bestätigung genau diesen Stand. Änderungen am Quelltext zwischen Vorschau und Versand verlangen eine neue Prüfung. Die bestehende [Canvas-Zusammenführung](../../../src/shared/canvas/merge.ts) ist ein Vergleichsfall für Dateiänderungen. Ihre Konfliktregeln für externe Änderungen entscheiden keine konkurrierende Ticketübernahme.

## Wie wir die Hypothese widerlegen können

**Versuch 1 · Minimap nutzt die Bibliothek selbst.** Die vorhandenen Fälle für die Kandidatenauswahl gegen die eingebaute ECS-Regel prüfen. Vor der Umstellung müssen die Ergebnisse übereinstimmen. Danach den bisherigen Entscheidungsweg aus der App entfernen. Den Fall 95/60 im Studio mit Original, aktiver Kopie, nach Neustart und nach Rückkehr zum Standard prüfen. Die Folge muss „Automatisch zugeordnet“, „Mehrdeutig“, „Mehrdeutig“, „Automatisch zugeordnet“ lauten. Bleibt die Änderung auf die Vorschau beschränkt, ist der Versuch gescheitert.

**Versuch 2 · Erweiterung über mehrere Bereiche.** „Prüfbedarf“ mit denselben Beispieldaten einmal mit Fachmodulen und einmal mit einer ECS-Sicht bauen. Dann „Quellen mit neuerer Fassung“ ergänzen. Für jede Lösung festhalten, welche vorhandenen Module geändert werden mussten, welche Sonderfälle die Erweiterung kennt und welche Daten doppelt gespeichert werden.

- **Erweiterbarkeit** gelingt, wenn die zweite Abfrage bestehende Identitäten und Verweise ohne Änderungen an Studio, Tickets und Whiteboards verwenden kann. Braucht jedes System eigene Fallunterscheidungen je Fachtyp, spricht das gegen das ECS.
- **Korrektheit** zeigen die beiden Platzierungen nach Verschieben, Versionswechsel, Entfernen der Quelle und Neuaufbau. Kein abgeleiteter Zustand darf zur zweiten verbindlichen Datenquelle werden.
- **Zusammenarbeit** prüfen zwei simulierte Clients mit gleichzeitiger Übernahme, Verbindungsabbruch und einer privaten Quelle im geteilten Objekt. Weder der Quelltext noch sein lokaler Pfad darf im freigegebenen Ergebnis stehen.
- **Nutzen der Bibliothek** zeigt sich, wenn jemand allein mit ihr erklären kann, warum P nur auf B als offene Prüfung der angezeigten Fassung erscheint.
- **Visuelle Erweiterbarkeit** ist belegt, wenn eine Person „Prüfbedarf“ ohne vorbereitete Speziallogik oder Code erstellen, an einer echten Karte verwenden und wieder abschalten kann. Eine zweite Person soll anschließend den Revisionsvergleich in einem anderen System wiederverwenden können.
- **Gemeinsames Modell** prüfen wir mit denselben Beispieldaten für die per Code und visuell definierten Regeln. Beide müssen dieselben Hinweise liefern. Nach Öffnen, Bearbeiten und erneutem Laden im Studio dürfen keine Verbindungen oder Rechte verloren gehen.

Erreicht ein einfaches Verzeichnis mit typisierten Verweisen dasselbe Ergebnis mit weniger Regeln, genügt es für diesen Anwendungsfall. Eine Migration aller Entitäten wäre erst begründet, wenn auch die Schreibwege mehrerer Fachmodule nachweislich einfacher werden.

## Projektgrundlagen

Der aktuelle Stand trennt bereits [gespeicherte Studio-Rückmeldungen und abgeleitete Angaben](../../../src/shared/studio/note.ts). Die folgenden Entwürfe liegen auf eigenen Zweigen und sind keine Zusage über ausgelieferte Funktionen.

- [Whiteboards und Produktstudio](https://github.com/MichaelKayos/Minimap/blob/3ad0d41b01fe63f31c3dabda6c5551bd3ed192da/.scratch/whiteboard-canvas/specs/produktstudio.md) und [persönliche und geteilte Ablage](https://github.com/MichaelKayos/Minimap/blob/3ad0d41b01fe63f31c3dabda6c5551bd3ed192da/.scratch/whiteboards/spec.md)
- [Teamräume](https://github.com/MichaelKayos/Minimap/blob/b5b1c416dd78ee6680dedc1dac30aec8aebe3f80/.scratch/teamraeume/spec.md), [Teamboard](https://github.com/MichaelKayos/Minimap/blob/b5b1c416dd78ee6680dedc1dac30aec8aebe3f80/.scratch/teamboard/spec.md) und [Übergaben](https://github.com/MichaelKayos/Minimap/blob/b5b1c416dd78ee6680dedc1dac30aec8aebe3f80/.scratch/teamuebergaben/spec.md)
