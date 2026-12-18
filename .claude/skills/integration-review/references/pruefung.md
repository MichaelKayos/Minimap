# Prüfaufträge

## Erste Runde

Jede Perspektive bekommt eine zuständige Person oder einen Subagent. Verwandte Perspektiven dürfen zusammen geprüft werden. Markiere für nicht betroffene Perspektiven kurz den Grund. Bei einem Gesamtreview auch unveränderte Kernabläufe prüfen.

| Perspektive | Auftrag |
| --- | --- |
| Produktstrategie | Welches Ziel wird einfacher? Wo konkurrieren Begriffe, Einstiege oder Abläufe? Was lässt sich zusammenführen oder weglassen? |
| Visuelles Design | Hierarchie, Dichte, Typografie, Abstände, Kontrast, Icons, Radien, Zustände und Layoutsprünge in echten Ansichten prüfen. Wenn verfügbar, Impeccable für Kritik und Audit rein lesend einsetzen. |
| Interaktion | Wiederkehrende Schritte zählen. Tastatur, Fokus, Menüs, Dialoge, Ziehen, Abbruch, Rückweg und Wiederherstellung erproben. |
| Entwicklung | Mit einem realistischen Auftrag von der Anforderung bis zu einer überprüfbaren Änderung gelangen. Wo muss ein Profi das Werkzeug wechseln? |
| Gestaltung und visuelle Prüfung | Einen Fehler lokalisieren, markieren, weitergeben und die Korrektur am passenden Stand prüfen. Bleiben Ziel und Rückmeldung eindeutig? |
| Dokumente und Geschäftsanwendungen | Informationen sammeln, strukturieren, überarbeiten, vergleichen und zur Entscheidung weiterreichen. Ist das auch ohne Entwicklerwissen verständlich? |
| Organisation und Automatisierung | Auslöser, Zuständigkeit, Warteschlangen, Freigaben, laufende Arbeit und Stoppen nachvollziehen. Nach doppelten Ausführungswegen suchen. |
| Architektur | Abhängigkeiten, Schichtengrenzen, Zustandsbesitz, Verträge, Migrationen und konkurrierende Implementierungen anhand konkreter Änderungskosten beurteilen. |
| Zuverlässigkeit | Teilfehler, veraltete Daten, Abbruch, Neustart, parallele Fenster, verlorene Verbindungen und wiederholte Eingaben mit Testdaten prüfen. |
| Sicherheit und Datenschutz | Defensiv prüfen, wie Vertrauen, Herkunft, Datenweitergabe, Rechte, Widerruf und Projektgrenzen im gesamten Ablauf durchgesetzt werden. Keine offensiven Tests. |
| Leistung | Start, Eingabelatenz, Arbeitsspeicher, CPU, Hintergrundaktivität und Freigabe nach wiederholtem Öffnen messen. Messaufbau, Stichprobe, Streuung und Vergleichsstand nennen. |
| Qualitätssicherung | Abdeckung echter Nutzerwege, Aussagekraft von Attrappen, geänderte Assertions, übersprungene Tests, instabile CI, Paket- und Plattformunterschiede prüfen. |
| Barrierefreiheit und Sprache | Tastaturweg, zugängliche Namen, Vorlesereihenfolge, Statuswörter, reduzierte Bewegung, Zoom, Übersetzungen und lange Texte prüfen. Tatsächliche Screenreader-Tests gesondert ausweisen. |
| Einstieg und Dokumentation | Aus einer frischen Testumgebung anhand der Anleitung beginnen. Verständlichkeit von Voraussetzungen, Einrichtung, Fehlerhilfe und nächstem Schritt beurteilen. |

### Auftrag an einen Prüfer

> Prüfe [Rolle] am Stand [Commit und Testumgebung] für [Nutzerziel]. Lies [Primärquellen]. Halte dich an die Grenzen des Integrationsreviews. Prüfe Erfolg und eine Störung oder Wiederaufnahme. Melde beobachtetes und erwartetes Verhalten, Beleg mit Fundstelle oder reproduzierbaren Schritten, Auswirkung, Gegenbelege, Sicherheit der Aussage, mögliche Abhilfe und Lücken. Nenne auch erhaltenswerte Stärken. Keine eigenen Tickets oder Änderungen. Gib ein Ergebnis auch bei null bestätigten Problemen zurück.

## Nutzerwege und laufende Anwendung

Leite konkrete Fälle aus den vorhandenen Fähigkeiten ab. Verwende für jeden Weg eine neue Ausgangslage mit definiertem Datenstand. Diese Muster dienen als Auswahlhilfe, nicht als feste Funktionsliste.

1. Erste Einrichtung bis zum ersten nützlichen Ergebnis.
2. Auftrag planen, durchführen, prüfen und zur Übergabe vorbereiten.
3. Sichtbares Problem reproduzieren, melden, korrigierten Teststand vergleichen und abnehmen.
4. Ein Dokument oder anderes Arbeitsergebnis erstellen, kommentieren, überarbeiten und akzeptieren.
5. Parallele Aufgaben beginnen, Überschneidungen erkennen und Ergebnisse zusammenführen.
6. Einen wiederkehrenden Ablauf konfigurieren, simulieren, bestätigen, anhalten und fortsetzen.
7. Mit offenen Entwürfen oder Entscheidungen unterbrechen, neu öffnen und sicher weiterarbeiten.
8. Einen typischen Arbeitstag mit mehreren Projekten, Ansichten und häufigen Kontextwechseln durchspielen.

Im Gesamtreview alle anwendbaren Wege abdecken. Im fokussierten Review den Kernweg, seine Nachbarbereiche und mindestens eine Fehler- oder Wiederaufnahmesituation wählen. Keine echten Produktänderungen für einen Test durchführen. Vorbereitete oder simulierte Folgestände verwenden.

Prüfe mit den lokalen Testanleitungen des Projekts. Bevorzuge für native Integration die isolierte Electron-App. Ergänze mit Playwright, Webfixtures, Komponenten- und Vertragstests. Verwende keine Formatierer oder Reparaturbefehle. Einen vollständigen Paketlauf nur auf ausdrücklichen Wunsch starten.

Bei UI-Arbeit mindestens die relevanten Ansichten breit, auf einem Laptop und in einem schmalen Feld um 380 px prüfen. Helles und dunkles Design, Deutsch und Englisch sowie 125, 150 und 200 Prozent Zoom risikoorientiert kombinieren. Prüfe leere, laufende, erfolgreiche, gesperrte und fehlerhafte Zustände. Für erhebliche visuelle Befunde Bild, Fenstergröße, Zoom, Sprache und Theme festhalten. Keine sensiblen Inhalte aufnehmen.

Pro Weg Ausgangspunkt, Schritte, erwartetes Ergebnis, Beobachtung, verlorenen Kontext, Umwege, externe Abhängigkeiten, Wiederherstellung und Beleg notieren. Bei Vergleichen offizielle Quellen mit Stand und Datum nennen.

## Zweite Runde und Gegenprüfung

Erstelle aus der Karte eine Matrix der tatsächlich vorhandenen Übergänge. Prüfe beide Richtungen, soweit unterstützt. Verfolge pro relevanter Kante Auslöser, Quelle der Wahrheit, Objekt- und Versionskennung, Rechte, Eigentümer, Bestätigung und sichtbaren Endzustand. Prüfe besonders gemeinsame Suche, Einstellungen, Navigation, Hintergrundarbeit, Anbieterwechsel und Datenablage.

Beispiel für einen Grenzfall: Eine Person prüft einen Entwurf, wechselt das Projekt und erhält danach die alte Antwort. Zeige, wo sie landet, ob etwas ungefragt ausgelöst wird und wie die Person die Arbeit sicher wiederaufnimmt.

Für P0 und P1 eine unabhängige Reproduktion oder einen nachvollziehbaren Codepfad mit zweiter Prüfung anstreben. Wenn das nicht gelingt, Unsicherheit und verbleibendes Risiko ausdrücklich ausweisen. Die abschließende Gegenprüfung sucht gezielt nach übersehenen Folgen, falscher Zuordnung, unnötigem Umfang und Gründen gegen die Empfehlung.
