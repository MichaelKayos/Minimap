# Designprüfung · Entscheidungen

Der Nutzer hat die erste Fassung des [Clickdummys](index.html) am 15. Dezember 2026 im Stand `eb2a17b19` abgenommen. Die Abnahme umfasst die simulierten Abläufe in Agenten- und Terminal-Sessions sowie den Bereich „Entscheidungen“ mit dem Zugang zu „Komponenten“ am Ende der Liste. Der technische Nachweis mit einem echten Agenten bleibt Teil von Phase 1.

[Neue Simulation öffnen](index.html). Die Dateien im Ordner zusammenlassen. Ein lokaler Browser genügt. Die frühere [einzelne Diff-Frage](clickdummy.html) ist zum Vergleich erhalten.

## Erweiterung vom 16. Dezember · als Designgrundlage bestätigt

Die Bestätigung Q81 gilt für den Stand `7de90824f` mit geführtem Grilling, Quiz, Bericht, eingebetteten Chatabläufen und Terminal-Links. Die echten Provider- und Gerätetests bleiben eigene Abnahmen.

- [Geführtes Grilling](index.html#grilling) · Öffne „Warum diese Empfehlung?“ und fordere bei Bedarf Hintergrund bei der Session an. Wähle das Pilotteam, überspringe die Rückmeldung und kommentiere die Dauer. Öffne die Übersicht und ändere die Zielgruppe zu „Alle Nutzer“. Es darf nur der Starttag erscheinen. Wechsle zurück und prüfe den erhaltenen Entwurf. Die Sammelwahl gilt nur für die sichtbaren Empfehlungen. Erst die bestätigte Übersicht sendet die Antworten an die simulierte Produktplanung.
- [Quiz](index.html#quiz) · Im Lernmodus eine Aufgabe absichtlich falsch beantworten und später gezielt wiederholen. Im Selbsttest eine Antwort markieren, vor der Abgabe ändern und anschließend die Auswertung prüfen. „Ergebnis teilen“ zeigt vorab den Umfang. Einzelantworten bleiben lokal.
- [Interaktiver Bericht](index.html#report) · Prüfe die beiden Codebelege, vergleiche die simulierten Prüfstände und wähle einen Befund aus. Filtere nach offenen Prüfungen. Im Ticketentwurf sollte nur der zuvor gewählte Befund stehen. „Entwurf bestätigen“ speichert lokal im Beispiel.

Die Beispiele sind im Bereich „Entscheidungen“ und in der jeweiligen Session verfügbar. „Onboarding“ und „Code-Review“ erfordern keine Nutzerentscheidung. Der Zähler bleibt bei vier offenen Fragen. Die [Produktprobe](../../specs/fuehrung.md) vergleicht später die Verständlichkeit der Abläufe.

## Nativer Chat und Terminal · Erweiterung vom 16. Dezember

| Einstieg | Prüfen |
| --- | --- |
| [Grilling im Gespräch](index.html#session) | Nachricht tippen, „Rückfrage“ nutzen und zum erhaltenen Entwurf zurückkehren. „Eigene Antwort“ nutzt den Composer lokal. Auswahl bestätigen, Quittung einklappen und wieder aufrufen. |
| [Quiz im Chat](index.html#chat-quiz) | Ohne Ansichtswechsel lernen oder den Selbsttest auswerten. Vor dem Teilen Umfang prüfen. |
| [Report im Chat](index.html#chat-report) | Beleg öffnen und im selben Verlauf einen kommentierten Ticketentwurf prüfen. |
| [Coding und Review](index.html#code) | Diffzeile kommentieren, Fehler aufklappen, Freigabe ablehnen oder einmalig erteilen. Lauf anhalten oder nur die Anzeige pausieren. Währenddessen einen Folgeauftrag vormerken. |
| [Wissensarbeit](index.html#arbeit) | Daten als Tabelle und Balken prüfen, Quelle auswählen, Zitat übernehmen und Übergabe lokal vormerken. |
| [Terminal-Grilling](index.html#terminal-grilling) · [Terminal-Quiz](index.html#terminal-quiz) · [Terminal-Bericht](index.html#terminal-report) | Jeweils die separate Terminal-Simulation öffnen und über den unterstrichenen Link einsteigen. Über „Terminal“ zurückkehren und den Entwurf prüfen. |

Der echte Browser führt beim ausdrücklichen Klick „Kopieren“ und den CSV-Download aus. Der Testlauf, die Bedienelemente für Code, Gespräch und Übergabe und die Beispieldaten sind simuliert. Die [Komponentenübersicht](../../specs/chatverlauf.md) trennt demonstrierte Abläufe von Anforderungen an die Produktintegration.

## Zielbild für Gestaltung und Architektur

- [Stil im Chat wählen](index.html#chat-stil) · Grundrichtung und Farbwelt festlegen, die Farbwelt fixieren, dann eine andere Richtung ausprobieren. „Vergleichen“ hält den Stand für einen Vorher-Nachher-Vergleich. Prüfe lange Texte, schmale Breite und den Fehlerfall. „Weitere Variante“ variiert lokal eine freie Eigenschaft. Stelle einen früheren Stand wieder her und prüfe die Änderungen vor dem Senden.
- [C4 im Chat](index.html#chat-architektur) · Minimap im Kontext wählen. Über die Elementdetails nacheinander Container, Komponenten und Code öffnen. Den Geltungsbereich und die Quellstelle prüfen, eine Rückfrage stellen und über „Zurück“ zur vorherigen Ebene springen.
- [C4-Werkzeuge](index.html#architektur) · In der Auswahl Landschaft, Ablauf und Deployment testen. Bei „Ablauf“ die Schritte durchgehen. Einen Änderungsvorschlag bearbeiten und übernehmen, in „Versionen“ vergleichen und als neuen Stand wiederherstellen. Unter „Prüfung“ einen Hinweis auswählen und den Auftrag prüfen.
- [Terminal](index.html#terminal-architektur) · Über den Link einsteigen. Über „Modell bearbeiten“ ein neues Modell anlegen. Neue Elemente zunächst ohne Aufnahme in die Sicht anlegen, wenn sie zu einer anderen Ebene gehören. Danach Beziehung und passende Sicht anlegen. Alternativ Modell-JSON einfügen. Unbekannte IDs müssen die Übernahme verhindern. [Stilauswahl im Terminal](index.html#terminal-stil).
- Modell-JSON, SVG, HTML-Bericht und DESIGN.entwurf.md werden bei ausdrücklichem Klick als echte Browserdownloads erzeugt. Die Layoutautomatik ist für kleine Beispiele ausgelegt. Komplexe Netze können überlappen. Das HTML enthält die aktive Sicht und die modellweiten Hinweise. Der lokale Editor prüft Struktur und ausgewählte Modellregeln. Er liest keinen Quellcode ein. Quellenlinks öffnen GitHub. Agentenvorschläge, Ticketübergabe und Versand sind simuliert. Der Zustand lebt bis zum Neuladen.

## Prüfrunde

1. **Eingang ansehen.** Über „Sessions“ zur [nativen Agenten-Session](index.html#session) wechseln. Direkt im Verlauf arbeiten und die Aufgabe mit „Einklappen“ verkleinern. Die [Terminal-Session „Frontend“](index.html#terminal) öffnet dagegen einen simulierten Claude-Code-Verlauf. [Einfache Frage](index.html#frage) demonstriert die Antwort direkt im Gespräch. Im Ribbon sind vier Entscheidungen offen. Die Architekturansicht zählt nicht mit.
2. **Grilling durchführen.** Über „Kommentar“ eine Anmerkung eingeben und mit „Fertig“ oder Escape einklappen. In der Übersicht die Antworten prüfen, senden und anschließend die Übernahme in die Beispieldatei prüfen.
3. **Varianten vergleichen.** „Entscheidungen“ und „Navigation vergleichen“ öffnen. Eine Variante auswählen, Unterschiede einblenden und die Seitenleiste kommentieren. Die simulierte Antwort ändert Abstände. Den Chat schließen, über V2 die erste Fassung zurückholen, anschließend die Antwort prüfen.
4. **Konfiguration ändern.** Unter „Benachrichtigungen“ Anlass und Abstand ändern. Über „Andere Antwort“ eine eigene Antwort anstelle der Auswahl senden. Über das Menü mit drei Punkten anheften.
5. **Rechte prüfen.** In „Architektur erkunden“ „Geplanten MCP-Weg ansehen“ wählen und die drei Knoten anwählen. Daten anfragen, für die Interaktion erlauben und in „Einstellungen“ widerrufen.
6. **Komponente testen.** Unter „Entscheidungen“ über den Button „Komponenten“ ein Beispiel ausprobieren und über „Zu den Komponenten“ zur bisherigen Simulation zurückkehren. „Neu starten“ setzt das Beispiel zurück.

## Zwei Session-Typen

In „Sessions“ hat jede Session einen festen Typ. In der nativen Session bleiben die Sprechblasen und der Composer neben der eingebetteten Aufgabe verfügbar. Auf kleinen Flächen öffnet das Listensymbol im Sessionkopf die Auswahl. In „Entscheidungen“ führt der Sessionname zurück zur Quelle.

- [Produktplanung](index.html#session) zeigt das Gespräch, die Antwortkarte und das Eingabefeld. Eine [einfache Frage](index.html#frage) gehört zur separaten Session „Zusammenfassung“ und zählt nicht als Interaktionsseite.
- [Frontend](index.html#terminal) zeigt den Claude-Code-Aufruf im Terminal. Den unterstrichenen Link „Navigation vergleichen · Entscheidung öffnen“ anklicken oder mit Tab und Enter öffnen. Eine Variante senden und im Register „Terminal“ den Eingang prüfen. Derselbe Link öffnet jetzt die Antwort. Der App-Rahmen bleibt als zweiter Einstieg verfügbar. Die Simulation schreibt keine Eingabe in ein echtes Terminal.
- „Desktop“ und „Technik“ zeigen Konfiguration und Informationsseite. Die Entwürfe der einzelnen Sessions bleiben beim Wechsel getrennt.

[Technische Prüfung und Grenzen](../../specs/native-sessions.md).

## Was simuliert ist

Die Seite läuft auf Deutsch im Browser. Antworten und Zustände leben bis zum Neuladen im Arbeitsspeicher. Dialoge, Agentenmeldungen, Dateidiff, Status und Berechtigungen verwenden Beispieldaten. Es gibt keine Anbindung an MCP, Projektdateien, laufende Sessions oder eine echte Sandbox. Nur der ausdrückliche Klick auf eine Quellstelle öffnet GitHub. Grilling verwendet bekannte lokale Bedingungen. Freitext wird ohne automatische Interpretation weitergegeben. Der Bericht zitiert den festen Quellstand 97a83bd4b. Seine Verlaufsdaten sind simuliert. Das Quiz umfasst vier automatisch auswertbare Aufgaben. Die weiteren Aufgabenarten und eine manuelle Bewertung sind in der Spezifikation beschrieben. Die Chatantwort im offenen Vergleich verwendet eine kompakte Variante unabhängig vom Nachrichtentext.

Bereichskommentare verwenden vorgegebene Anker. Versionen demonstrieren Abstände. Der Komponentenkatalog zeigt sieben geführte Abläufe und sieben weitere Alltagsbeispiele. Die Konfiguration ist ein zweistufiges Formular auf einer Seite. Einstellungen veranschaulichen die Optionen. Echte Fensterübergabe, freie Punktannotation, vollständiger Katalog, Export, persistente Zustellung und Providerprüfung gehören zum [Umsetzungsplan](../../specs/umsetzung.md).

## Leitfragen der Designprüfung

- Ist klar, wann die Auswahl lokal bleibt, wann der Agent sie erhält und wann das Projekt geändert würde?
- Welche Informationen fehlen beim Wechsel zwischen Terminal, Übersicht und einer weiteren Frage?
- Bleiben die App-Aktionen neben den vom Agenten gestalteten Inhalten eindeutig erkennbar?

## Alltagskomponenten ausprobieren

Im [Katalog](index.html#komponenten) ein Beispiel öffnen, die Eingabe ändern und „Antwort prüfen“ wählen. „MCP-Beispiel anzeigen“ zeigt die Argumente des Agenten und die geplante Antwort. Die Katalogvorschau sendet nichts.

Im [Gespräch](index.html#session) über das Plus im Composer „Komponenten für den Alltag“ öffnen. Eine vorhandene Nachricht bleibt beim Wechsel im Eingabefeld. Die simulierte Antwort kann erst nach Prüfung an das Gespräch übergeben werden. Ein Wechsel zu einer anderen Komponente erhält den lokalen Entwurf pro Session. Neuladen verwirft die Simulation.

- [Tagesplanung](index.html#budget) · Zeit reduzieren und die Auswahl neu ordnen.
- [Auftragsrahmen](index.html#scope) · Aufgabe, Grenzen und prüfbares Ziel festlegen.
- [Quellenauswahl](index.html#sources) · Nur einzelne Belege auswählen und die übertragenen IDs prüfen.
- [Entscheidungsmatrix](index.html#matrix) · Gewichtungen verschieben und eine eigene Wahl treffen.
- [Sammelreview](index.html#batch) · Drei Vorschläge unabhängig voneinander einordnen.
- [Fehlerprotokoll](index.html#bug) · Beobachtung und Erwartung getrennt erfassen.
- [Übergabe](index.html#handoff) · Ergebnis und nächsten Schritt mit Zuständigkeit vorbereiten.

Die sieben Beispiele ergänzen die sechs bisherigen Ansichten. Die Übergabe ist ein Entwurf ohne echten Empfänger. Der MCP-Entwurf enthält keine laufende Provider-Verbindung.

## Entwicklung und eigene Komponenten

Öffne den [Katalog](index.html#komponenten) oder im nativen Gespräch das Plus-Menü und „Komponenten für den Alltag“. Die sechs neuen Werkzeuge verwenden Beispieldaten. Der [Fachplan](../../specs/komponenten.md) beschreibt die Rückgaben.

- [Architekturentscheidung](index.html#adr) · einen Nachteil abwägen und die Wahl begründen.
- [API-Vertragsvergleich](index.html#api) · betroffene Verbraucher prüfen und Migrationsweg wählen.
- [Datenbankmodell](index.html#database) · Pflichtfeld aktivieren, den vorgeschlagenen Wert für Bestandsdaten prüfen und einen ungültigen Namen versuchen.
- [Ausfallsimulation](index.html#failure) · zwei Wiederholungen mit 250 ms Pause einstellen. Versuch drei startet nach 2.100 ms und gelingt.
- [Berechtigungsmatrix](index.html#access) · Rohdaten für Gäste auswählen und die Begründungspflicht prüfen.
- [Änderungsfolgen](index.html#impact) · Ausgangspunkt wechseln und in der Vorschau nur noch erreichbare Prüfbereiche erwarten.

Im [Baukasten](index.html#baukasten) eine Agentendefinition einfügen oder das Release-Beispiel ändern. „Vorschau prüfen“, speichern und beantworten. Danach „Neue Version“ wählen. Vorherige Antworten dürfen nicht übernommen werden. Nach einem Neuladen bleibt die gespeicherte Definition in diesem Browser verfügbar, die Sessionantworten werden verworfen. Ein Klick auf „Definition exportieren“ erzeugt einen echten JSON-Download. „Neu starten“ setzt die Simulation zurück und lässt gespeicherte Definitionen im Browser bestehen.
## Dev-Browser

[Lokale Vorschau öffnen](dev.html#stil) oder im Gespräch über „+“ und „Dev-Browser öffnen“ starten. In der eigenen Ansicht eine Richtung auswählen, Stelle markieren und kommentieren. Im Prüftab eine andere Richtung ausprobieren. Die eigene Auswahl bleibt erhalten. Der direkte HTML-Weg simuliert den Agenten. Für echte Agentenaktionen den [stdio-Prototyp](../../specs/dev-browser.md) verwenden.
