# Visuelle Entscheidungen in Agentenprodukten

Recherche vom 16. Dezember 2026. Grundlage sind öffentlich verfügbare Produktdokumentation und Projektbeschreibungen. Diese zeigen Funktionen und Positionierung. Vergleichende Usability-Tests oder Aussagen über den Funktionsumfang jeder Tarifstufe lassen sich daraus nicht ableiten.

## Was bereits angeboten wird

| Produkt | Belegtes Muster | Konsequenz für Minimap |
| --- | --- | --- |
| [Impeccable · Richtungen](https://impeccable.style/docs/new-work/) und [Live](https://impeccable.style/docs/live/) | Gestaltungsrichtungen für dasselbe Produkt vergleichen, die Begründung lesen, ein Element auswählen und Varianten vor Ort nachjustieren. | Dieselben Daten in allen Vorschauen. Einen Stand merken, Eigenschaften fixieren, Varianten prüfen und die Entscheidung samt Begründung zurückgeben. |
| [Google Stitch](https://blog.google/innovation-and-ai/models-and-research/google-labs/stitch-ai-ui-design/) | Designregeln lassen sich über DESIGN.md zwischen Projekten und Werkzeugen austauschen. | Den gewählten Stil als prüfbaren Regelentwurf mit Unterschieden zur Basis erhalten. Eine Übernahme bleibt separat. |
| [Cursor Design Mode](https://cursor.com/blog/design-mode) | Eine Anweisung kann ein konkretes Element und dessen räumlichen und technischen Kontext referenzieren. | Feedback an Ziel und Version binden. Der Nutzer sollte die Position im Chat nicht noch einmal beschreiben müssen. |
| [Claude Visuals](https://support.claude.com/en/articles/13979539-custom-visuals-in-chat-and-cowork) | Interaktive Visualisierungen im Gespräch, Detailansicht und iterative Anpassung. | Für alltägliche Entscheidungen bleibt das Gespräch die Arbeitsfläche. Vergrößern ist optional. |
| [Storybook Visual Tests](https://storybook.js.org/docs/writing-tests/visual-testing) | Visuelle Änderungen werden mit einem gespeicherten Referenzbild verglichen. | Eine Referenz pro Zustand und Breite. Anzeige und Bestätigung von Änderungen getrennt behandeln. |
| [Archify](https://github.com/tt-a1i/archify) und [Architecture Diagnosis](https://github.com/tt-a1i/archify/blob/main/archify/modules/code-analysis/docs/USAGE.md) | Offline-Ansichten, Erklärseiten, Architekturdiagnose mit Quellbelegen und Folgeaufträgen. | Von Befund und Quellstand zu einer expliziten Folgefrage oder einem Ticketentwurf. Modellprüfung und tatsächliche Codeanalyse getrennt kennzeichnen. |
| [IcePanel Flows](https://docs.icepanel.io/visual-storytelling/flows) | Nachrichtenfolgen aus Sicht eines Anwendungsfalls erklären. | Schritte, Beteiligte und bestehende Beziehungen wiederverwenden. Eine detailliertere Ebene muss dieselbe Geschichte erzählen. |
| [LikeC4](https://likec4.dev/) und [Structurizr DSL](https://docs.structurizr.com/dsl/language) | Eine gemeinsame Modellquelle ermöglicht mehrere Ansichten, Hierarchie und Navigation. | Stabile IDs, Beziehungen, Instanzen und Ansichten getrennt vom Layout speichern. Keine zweite Modellkopie pro Ansicht. |
| [Eraser MCP](https://docs.eraser.io/mcp) | Agenten können Diagramme anlegen, lesen und iterativ bearbeiten. | Regelmäßige Änderungen als validierte Deltas an einer bekannten Version ausdrücken. |
| [Google Code Wiki](https://developers.googleblog.com/introducing-code-wiki-accelerating-your-code-understanding/) | Verknüpfung von Erklärungen, Diagrammen, Code und Fragen zum Repository. | Quellstelle und Commit mitführen. Bei fehlender Evidenz die Annahme benennen. |

## Welche Komponenten besonders helfen

| Priorität | Alltagssituation | Baustein und Rückgabe |
| --- | --- | --- |
| 1 | „Das gefällt mir, aber die Schrift aus B war besser.“ | Stil kombinieren und Eigenschaften fixieren. Rückgabe mit Ausgangs-ID, Änderungen und betroffener Stelle. |
| 1 | „Welche Teile betrifft diese Änderung?“ | Abhängigkeitsansicht mit Richtung, Belegen und Reichweite. Ein möglicher Einfluss bleibt eine Hypothese. |
| 1 | „Was hat sich seit der letzten Runde geändert?“ | Vergleich einer gespeicherten Version mit dem aktuellen Stand. Ausgewählte Änderungen einzeln übernehmen oder nachfragen. |
| 2 | „Wie sieht der Fehler auf schmalen Flächen aus?“ | Zustandsvergleich mit Daten, leeren Inhalten, Wartezeit, Fehler und langem Text. Referenz und Breite im Feedback mitführen. |
| 2 | „Warum ist diese Schnittstelle so gebaut?“ | Entscheidungsvorlage für ein ADR mit Alternativen, Wirkung, offenem Risiko und den betroffenen Modell-IDs. |
| 2 | „Welche Änderung bricht bestehende Clients?“ | Vertragsvergleich für API, Ereignisse und Datenbankschema mit Beispieldaten, betroffenen Verbrauchern und Migrationsvorschlag. |
| 3 | „Was geschieht, wenn dieser Dienst ausfällt?“ | Ablauf mit alternativem Fehlerpfad, Zeitüberschreitung und Wiederholung. Annahmen bleiben von beobachteten Laufzeitdaten getrennt. |
| 3 | „Wer darf diese Daten sehen?“ | Rollen- und Datenflussmatrix mit Systemgrenzen und Eigentümern. Die Auswahl ist keine echte Berechtigungsänderung. |

Die ersten vier Muster sind im [Zielbild](../../specs/gestaltung-c4.md) erprobt. ADR, Vertragsvergleich, Ausfallsimulation und Rollenmatrix sind Ideen für spätere Produktentscheidungen. Von besonderem Wert ist die durchgehende Zuordnung von Auswahl, Modellversion, konkreter Quellstelle und Folgeauftrag zum ursprünglichen Gespräch.
