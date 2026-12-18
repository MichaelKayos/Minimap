# Stilauswahl und C4-Architektur

Erweiterung des Zielbilds vom 16. Dezember 2026. [Wettbewerbsvergleich](../research/auswahlseiten/wettbewerb.md) · [Stilauswahl](../prototype/auswahlseiten/index.html#stil) · [C4-Werkzeuge](../prototype/auswahlseiten/index.html#architektur)

## Stilauswahl

Ein Agent zeigt mehrere Richtungen am gleichen Inhalt und nennt den Einsatzbereich und den Nachteil jeder Richtung. Der Minimap-Rahmen bleibt unverändert. Die Daten, der betrachtete Zustand und die Breite dienen als Vergleichsbasis. Der erste angezeigte Entwurf ist eine Vorschau. Erst der ausdrückliche Versand erzeugt eine Entscheidung.

1. Grundrichtung auswählen und Aufbau, Farbwelt, Schrift und Abstände unabhängig anpassen. Fixierte Eigenschaften bleiben bei einem Wechsel oder einem weiteren Vorschlag erhalten. Eigene Entwürfe je Richtung merken.
2. Einen Stand anheften und mit einer zweiten Fassung vergleichen. Breite und Zustand separat prüfen. Lade-, Leer- und Fehlerzustände sowie lange Texte gehören in die Vorschau. Die lokale Prüfung benennt ihre Grenzen.
3. Hinweise an die betrachtete Fläche und Version binden. Eine weitere Variante darf nur freie Eigenschaften verändern. Früheren Stand wiederherstellen und die Unterschiede zur Basis vor dem Versand zeigen.
4. DESIGN.md als Textentwurf prüfen und auf Wunsch speichern. Ein Projektupdate oder Wechsel ins Design Studio erfolgt bewusst über die vorhandenen Freigabewege. Keine globale Änderung von Minimap.

Der Clickdummy stellt drei lokale Entwürfe dar. „Weitere Variante“ variiert eine freie Eigenschaft deterministisch. Zwei Kontrastwerte und horizontaler Überlauf werden tatsächlich berechnet. Die Browserdatei ist ein Regelentwurf. Ein produktiver Übergang ins Studio und die Prüfung beliebiger fremder Oberflächen sind noch umzusetzen.

## C4-Modell

Die [offizielle Übersicht](https://c4model.com/diagrams) definiert vier Abstraktionsebenen und drei ergänzende Sichten. Der Agent soll die kleinste hilfreiche Sicht erzeugen. Das Erstellen aller Ebenen ist keine Voraussetzung. Die [Notationshinweise](https://c4model.com/diagrams/notation) verlangen verständliche Titel, Legenden, Elementarten, Aufgaben und gerichtete, beschriftete Beziehungen.

| Sicht | Fokus und Inhalt | Im Beispiel |
| --- | --- | --- |
| [1 · Systemkontext](https://c4model.com/diagrams/system-context) | Ein System mit direkt beteiligten Personen und Nachbarsystemen | Entwicklerin, Minimap, Claude Code |
| [2 · Container](https://c4model.com/diagrams/container) | Anwendungen und Datenspeicher in einem System, Technik und Verbindungen. Ein Container ist hier eine Anwendung oder Datenhaltung. | Renderer und Hauptprozess |
| [3 · Komponenten](https://c4model.com/diagrams/component) | Verantwortlichkeiten innerhalb eines Containers mit den beteiligten Nachbarn | IPC-Route, Antwortprüfung und Adapter |
| [4 · Code](https://c4model.com/diagrams/code) | Ausgewählte Implementierungselemente einer Komponente, etwa Klassen, Funktionen oder Entitäten | Aufruf und Prüfung von answer |
| [Systemlandschaft](https://c4model.com/diagrams/system-landscape) | Mehrere Systeme und beteiligte Rollen im gemeinsamen Kontext | Zusätzlicher externer Modelldienst als Annahme |
| [Dynamik](https://c4model.com/diagrams/dynamic) | Geordnete Interaktionen eines Anwendungsfalls mit Bezug zu statischen Beziehungen | Antwort im nativen Chat zustellen |
| [Deployment](https://c4model.com/diagrams/deployment) | Konkrete Umgebung, verschachtelte Deployment-Knoten, Infrastruktur und referenzierte Instanzen | Arbeitsplatz, Electron und CLI |

### Modellieren und navigieren

- Ein Modell enthält title, revision, elements, relations und views. Personen und Systeme sind eigenständig. Container gehören zu Systemen, Komponenten zu Containern und Codeelemente zu Komponenten. Deployment-Knoten dürfen andere Knoten enthalten. Infrastruktur und Instanzen liegen in einem Knoten. Eine Instanz referenziert ein System oder einen Container.
- Stabile IDs überleben Umbenennungen. Jede Beziehung enthält Quelle, Ziel, Aktion und Protokoll oder Aufrufart. Statische Sichten verwenden dieselbe Beziehung jeweils einmal, Abläufe dürfen sie wiederholen. Ansichten referenzieren Mitglieder und Links per ID. Die Reihenfolge der Links legt die Schrittfolge fest. Untergeordnete und übergeordnete Sicht sind direkt erreichbar.
- Elemente, Beziehungen und Ansichten lassen sich neu anlegen, bearbeiten und entfernen. Der Editor unterstützt direkte Formulare, eine geordnete Schrittliste, automatische Ableitung von Sichten und JSON. Vor jeder Übernahme die gesamte Kandidatenfassung prüfen. Bei Fehlern bleibt der vorherige Stand sichtbar. Entfernen eines referenzierten Elements erfordert vorherige Auflösung der Verweise.
- Für den Betrieb Layout mit lesbaren Beschriftungen, Gruppierung nach Grenze, Zoom, Verschieben, Textalternative und Tastatur vorsehen. Bei großen Graphen den Ausschnitt einschränken und ausgelassene Elemente benennen. Kein stilles Abschneiden fachlich wichtiger Belege.

### Vom Befund zum Auftrag

Die Startansicht zeigt den vorhandenen Weg einer nativen Antwort am Stand 144876501. Die geplante MCP-Seite ist separat gekennzeichnet. Die Codebelege führen zu genau dieser Revision. Quellenlose Angaben bleiben Modellannahmen. Ein lokaler Modellvergleich ist kein Nachweis einer geänderten Laufzeit.

Die Prüfung trennt blockierende Modellfehler von Hinweisen wie Zyklen in den fachlichen Beziehungen, ungenutzten Elementen, unklaren Aktionen und fehlender Evidenz. Der Nutzer kann die erreichbaren Elemente in beiden Richtungen verfolgen und ausgewählte Befunde gesammelt an die Session zurückgeben. Ein Agentenvorschlag zeigt die betroffenen Sichten. Annahme erzeugt eine neue Version. Wiederherstellung kopiert den gewählten Stand in eine weitere Version. Die Herkunft bleibt erhalten.

JSON transportiert das Modell, SVG eine Sicht und der lokale HTML-Bericht die aktive Sicht mit Hinweisen. Für die spätere Produktintegration gilt der Exportvertrag von Ticket 24. Vor Dateizugriffen, Projektänderungen, neuen Tickets und externen Übergaben entscheidet ausschließlich der App-Rahmen. Der Import von Structurizr DSL, LikeC4 oder PlantUML ist keine zugesagte Kompatibilität.

## MCP und Abnahme

Die beiden Kurztypen stehen in [quick.mjs](mcp/quick.mjs). Der Agent erzeugt mit create_interaction eine Stilentscheidung oder eine informative Architekturansicht. Die Modellfelder liegen im content-Objekt. Der Transport liefert interactionId und version. Eingaben an den Agenten referenzieren zusätzlich die betroffene Element- oder Richtungs-ID. Eine Änderung verwendet update_interaction mit requestKey und baseVersion. Veraltete Vorschläge werden vor einer Übernahme neu abgeglichen. Der Agent erzeugt keine separaten Serverwerkzeuge pro Sicht.

| Aufgabe | Nutzereingabe | Ergebnis |
| --- | --- | --- |
| style | Auswahl bestätigen | answer mit directionId, layout, palette, typeface, density, locked, target und optionalem comment |
| architecture | Modell betrachten, zoomen, durch Ebenen navigieren | Kein Versand und kein Zählerbeitrag |
| architecture | Rückfrage senden | request mit revision, viewId, elementId und text |
| architecture | Hinweise übernehmen | request mit Modellstand, Auswahl, Text und gewünschtem Folgeschritt |
| Modell oder Design bearbeiten | Vorschlag ablehnen oder annehmen | Unveränderter Stand oder neue Modellversion. Keine Projektänderung ohne eigene Freigabe. |

**Prüfwege.** [Direkteinstiege und Arbeitsabläufe](../prototype/auswahlseiten/README.md#zielbild-für-gestaltung-und-architektur). Prüfe außerdem ungültigen Import, zyklische Eltern, falsche Ebenen, fehlende Beziehungen, wiederholte dynamische Schritte, Umgebungswechsel, veraltete Quellen, kleine Kacheln und Tastaturbedienung. Die Beispieldaten sind lokal. Der Entwurf simuliert Agentenvorschläge und eine Projektableitung mit hinterlegten Belegen. Er ist kein Parser für beliebige Repositories.
