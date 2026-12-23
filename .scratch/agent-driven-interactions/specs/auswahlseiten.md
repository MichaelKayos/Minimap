# Entscheidungen in Minimap

Der Produktumfang umfasst [Q1–Q80](entscheidungen.md) und die [Erweiterung für geführte Entscheidungen, Quiz und Berichte](fuehrung.md). Dieser Plan ersetzt die frühere Skizze einer einzelnen Auswahlfrage.

## Wann die Seite hilft

Einfache Rückfragen bleiben im Gespräch. Bei einer räumlichen, visuellen oder mehrteiligen Entscheidung darf der Agent eine Seite anbieten. „Interaktiv darstellen“ übergibt den ausgewählten Gesprächsbeitrag oder Inhalt auf Wunsch an die zugehörige Session. Aus einer CSV kann ein konfigurierbares Diagramm werden, aus einem Diff ein Review. Die Quelle bleibt unverändert.

Der Agent wählt den einfachsten geeigneten Weg. Quick erzeugt aus Daten eine Standardansicht. Compose kombiniert lokale Bausteine. Custom liefert vollständige Seiten samt eigener Logik. Alle drei können dieselbe Antwort zurückgeben. Die Seite läuft lokal und bleibt ohne Agent lesbar. Funktionen mit Agentenbedarf zeigen ihre Abhängigkeit und den Zustand der Verbindung.

## Was passieren muss

| Anliegen | Was der Nutzer erlebt | Was der Agent erfährt |
| --- | --- | --- |
| Entscheidung nötig | Eine blockierende Frage wartet, auch über Neustarts hinweg. | Der betroffene Arbeitsschritt wartet auf Antwort, Ablehnung oder expliziten Abschluss. |
| Unabhängig weiterarbeiten | Mehrere Fragen einer Session lassen sich in beliebiger Reihenfolge beantworten. | Der Agent erhält jede Entscheidung mit ID und Version. |
| Erkunden | Ein Bericht bleibt interaktiv ohne offenen Auftrag. | Lokale Bedienung erzeugt keine Antwortpflicht. |
| Nachbessern | Eine Markierung und ein Kommentar führen zu einer neuen Variante. Die letzte Fassung bleibt erreichbar. | Der Agent erhält nur die bewusst freigegebene Anfrage. |
| Korrigieren | Original und Berichtigung bleiben sichtbar. | Eine neue Entscheidung verweist auf das frühere Ereignis. Bereits erfolgte Arbeit bleibt bestehen. |

## Referenzablauf Grilling

Der Agent ermittelt alle derzeit entscheidbaren Fragen. Die App zeigt zunächst eine Frage mit Folgen und einer begründeten Empfehlung ohne Vorauswahl. Eine kompakte Übersicht bleibt jederzeit erreichbar. Die Sammelwahl betrifft nur bereits sichtbare Empfehlungen und warnt vor dem Überschreiben eigener Antworten.

„Weiter“ navigiert lokal. Bei lokal bekannten Bedingungen erzeugt die Runde einen einzigen bestätigten Versand. Muss der Agent eine Folgefrage erzeugen, nennt die App vor dem Versand den Empfänger und begrenzt die Übergabe auf die gezeigten Antworten. Zurückgestellte Pflichtfragen bleiben offen. Die Zusammenfassung zeigt die aktiven Antworten und Kommentare. Nach dem Versand prüft der Nutzer die vorgeschlagene Änderung an der Feature-Spezifikation separat.

## Dauerhafte Nutzung

Die Historie gehört zur Umgebung. Der Nutzer kann Ergebnisse anheften, mit Tickets verbinden, als bereinigte Vorlage speichern oder zum Werkzeug mit eigenen Daten machen. Bei Übergabe über die Agent Inbox werden Empfänger, Leserechte, Antwortziel und übertragener Stand vorab sichtbar. Ein Team teilt bewusst exportierte Vorlagen über das Repository. Fremde Vorlagen bekommen keine Sonderrechte.

Ein Workflow kann auf eine bestimmte Entscheidung warten. Ablehnung, Ablauf und fehlende Zustellung sind keine Zustimmung. Eine erneute Zustellung löst den nächsten Schritt höchstens einmal aus. Design Studio übernimmt eine gewählte Fassung als Prototyp. Der Rückweg stellt einen konkreten Studio-Stand zur Entscheidung.

## Abnahme über alle Phasen

Deutsch und Englisch aus dem Katalog, Tastaturbedienung, sichtbarer Fokus, Status als Wort, reduzierte Bewegung und schmale Kacheln gehören zu jeder Oberfläche. Agenteninhalte bleiben in ihrer gelieferten Sprache. Offline-Nutzung umfasst Darstellung, Eingaben, Historie und lokale Werkzeuge. Ein externer Provider kann für neue Inhalte eine Verbindung benötigen. Keine Hooks, keine unbemerkten Projektänderungen, nie zwei Schreiber für dieselbe Session.

[Bedienung](bedienung.md) · [Technische Grenzen](sicherheit.md) · [Phasen und Abnahme](umsetzung.md)
