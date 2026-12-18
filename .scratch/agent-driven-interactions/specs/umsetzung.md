# Umsetzung in sieben Phasen

Der Nutzer hat die erste Fassung des [Clickdummys](../prototype/auswahlseiten/README.md) am 15. Dezember 2026 abgenommen. Die Erweiterung vom 16. Dezember ergänzt [geführte Entscheidungen, Quiz und Berichte](fuehrung.md). Die [Übergabe](uebergabe.md) hält Zuständigkeiten und Prüfschritte fest. Die Nummern 01–05 bleiben erhalten. Ticket 06 liegt fachlich vor 04. Die folgenden Abhängigkeiten bestimmen die Reihenfolge.

## Vor dem ersten Lauf

1. Im ausgecheckten Projekt die [Designentscheidungen](entscheidungen.md), [Architektur](architektur.md), [Schutzgrenzen](sicherheit.md) und die zum Auftrag verlinkten Kriterien lesen. Der [Übergabeplan](uebergabe.md) ordnet beide Bereiche zu. Tickets außerhalb dieser Liste nicht umsortieren.
2. Nur 01 und N46 haben keine fachlichen Blocker. Sie können nach einer künftigen Freigabe unabhängig beginnen. Phasen sind Planungsgruppen. Für jeden Lauf zählen die im Board aufgelösten Abhängigkeiten, nicht die Nummer des Tickets.
3. Der erste App-Pfad entsteht in 04 aus Zustandsmodell, Transport, isoliertem Gast und dauerhaftem Zustellauftrag. 40 prüft mit Test-Providern. Für 05 ist ein echtes, autorisiertes Claude-Profil nötig. Scheitert der Versuch, bleiben Fähigkeit und Folgeaufträge gesperrt. Kein Ausweichen auf eine produktive Session.
4. 07 und N47 verwenden für spätere Inhaltstypen vorab typisierte Testdaten. Die vollständigen Abläufe folgen mit 15, 28, 29 und 30. 34 bindet Links an konkrete Terminal-Sessions. 46 prüft das Zusammenspiel. 13 liefert Vorlagendaten, 14 die Grunddokumentation und 46 die typspezifischen Inhalte von get_docs.
5. Die Produktprobe 33 prüft Leselast mit Teilnehmern. 25 prüft Codex nach 41. N50 prüft die reale Hilfsmittelbedienung nach den automatisierten Tests. Ergebnisse und Grenzen gehören in das jeweilige Ticket. Ein durchgeführter Test mit einem Fake ersetzt keinen dieser Nachweise.

### Prüfdaten und Arbeitsgrenzen

- Die [MCP-Beispiele](mcp/quick.mjs) sind Referenzen. Im Projektordner prüft `node .scratch/agent-driven-interactions/specs/mcp/quick.mjs check` die Beispielfelder und elf fachliche Negativfälle sowie die Komponentenregeln. `all` liefert Eingabeschemas und Aufrufe. Die vollständige Produktprüfung umfasst die Valibot-Validierung und Handler im späteren Code.
- Die [Prüfrunde](../prototype/auswahlseiten/README.md) beschreibt das gewünschte Verhalten. Der Clickdummy ist kein Produktionsmodul. Beispieldaten für Produktprüfungen liegen unter fixtures, Port-Doubles unter tests/fakes. Keine Abhängigkeit von lokalen Konten oder absoluten Rechnerpfaden.
- Gemeinsam bearbeitete Dateien wie Katalog, Router und Übersetzungen erst gegen den jeweils aktuellen Stand integrieren. Stellt ein Vorgänger eine benötigte Schnittstelle noch nicht bereit, die konkrete Lücke dokumentieren, statt die fehlende Implementierung zu simulieren und als erledigt zu melden.

## 1. Fundament

Ein echter Claude-Aufruf erhält die ausgewählte Variante über den vollständigen lokalen Weg.

Für 02, 05, 07, 08 und 25 die [zusätzlichen Prüffälle für native Agenten-Sessions](native-sessions.md) beachten. Native Fragen, Interaktionsseiten und Freigaben haben getrennte Antwortwege.

- [01 · Interaktionen und Ereignisse modellieren](../issues/01-vertrag.md)
- [02 · Lokalen MCP-Server an Claude anbinden](../issues/02-mcp.md) nach 01
- [03 · Custom-Seite in einem eigenen Gast ausführen](../issues/03-vorschau.md) nach 01
- [06 · Stand und Zustellauftrag lokal sichern](../issues/06-speicher.md) nach 01
- [04 · Erste Seite im vertrauenswürdigen App-Rahmen beantworten](../issues/04-session.md) nach 02, 03, 06
- [40 · Transport und Antwort mit zwei Fakes prüfen](../issues/40-mcp-e2e.md) nach 04
- [05 · Rückweg mit echtem Claude nachweisen](../issues/05-durchstich.md) nach 40
- [26 · Fragepfade und lokale Entwürfe berechnen](../issues/26-fragenpfade.md) nach 01, 06

## 2. Session-Integration

Mehrere offene Fragen überstehen Ansichtswechsel und Neustart. Die native Integration verwendet vorhandenen Verlauf, Composer und Freigabewege. [Ergänzende Tickets im Bereich Native Agenten-Sessions](chatverlauf.md#zuordnung-der-umsetzung) erfassen die Erweiterung der gemeinsam genutzten Komponenten.

- [07 · Session und zentrale Übersicht verbinden](../issues/07-eingang.md) nach 05
- [08 · Warteweisen und Zustellung wiederaufnehmen](../issues/08-zustellung.md) nach 05
- [09 · Fokusmodus und Fensterwechsel erhalten den Entwurf](../issues/09-fenster.md) nach 07, 08
- [10 · Rechte und Einstellungen je Umgebung verwalten](../issues/10-rechte.md) nach 05
- [34 · Terminal-Link an die richtige Entscheidung binden](../issues/34-terminal-link.md) nach 07
- [35 · Freigegebene Netzaufrufe vermitteln](../issues/35-netz.md) nach 10

## 3. Agent Experience

Eine Seite lässt sich per Daten, Komponenten oder eigenem Paket erstellen und prüfen.

- [11 · Quick und Compose mit lokalen Bausteinen rendern](../issues/11-bausteine.md) nach 07, 10
- [36 · Vergleich und Diff bedienbar machen](../issues/36-vergleich.md) nach 11
- [37 · Daten, Quellen und Diagramme darstellen](../issues/37-daten.md) nach 11
- [27 · Quizaufgaben und Bewertung modellieren](../issues/27-quiz-regeln.md) nach 26
- [12 · Arbeitsbereich und Veröffentlichungsprüfung bereitstellen](../issues/12-pakete.md) nach 09, 10, 26, 27
- [13 · Standardvorlagen und Suchwerkzeuge liefern](../issues/13-katalog.md) nach 11, 12, 36, 37
- [14 · Agenten mit Dokumentation und Skill unterstützen](../issues/14-skill.md) nach 13

### Alltag und MCP

Der [Kurzvertrag](mcp/README.md) ergänzt das ausführliche v1-Format. Die Typregistrierung folgt den implementierten Funktionen. Der Nachweis der elf Basistypen folgt in Phase 4. Die beiden visuellen Erweiterungen kommen in Ticket 52 hinzu.

- [42 · MCP-Kurzformat und Rückweg umsetzen](../issues/42-mcp-kurzformat.md) nach 01, 02, 04, 08
- [43 · Tagesplanung und Auftragsrahmen bereitstellen](../issues/43-planung.md) nach 11, 42, native-agent-sessions/47
- [44 · Matrix und Sammelreview bereitstellen](../issues/44-matrix-review.md) nach 37, 42
- [45 · Quellen, Fehler und Übergabe strukturiert erfassen](../issues/45-arbeitskontext.md) nach 11, 42

## 4. Geführtes Grilling, Quiz und Bericht

Eine geführte Entscheidung endet mit einer geprüften Änderung der Spezifikation. Quiz und Bericht werden separat geprüft. Der Basiskatalog enthält Beispiele für beide Zwecke, bevor die vollständigen Abläufe in Phase 4 umgesetzt werden.

- [15 · Fragerunden und Empfehlungen umsetzen](../issues/15-grilling.md) nach 14, 26
- [16 · Grilling mit geprüfter Übernahme abschließen](../issues/16-protokoll.md) nach 15
- [28 · Lernmodus und Selbsttest anbieten](../issues/28-quiz-ablauf.md) nach 13, 27
- [29 · Quizversuche kontrolliert teilen](../issues/29-quiz-freigabe.md) nach 28, 10
- [30 · Befunde und Belege im Bericht erkunden](../issues/30-bericht.md) nach 13, 26
- [46 · Komponenten über MCP auffindbar machen](../issues/46-mcp-beispiele.md) nach 14, 15, 29, 30, 34, 43, 44, 45
- [33 · Leselast und Entscheidungsqualität vergleichen](../issues/33-produktprobe.md) nach 16, 29, 30

## 5. Zusammenarbeit

Gezieltes Feedback erzeugt eine nachvollziehbare neue Fassung.

- [17 · Teilupdates und Versionshistorie verbinden](../issues/17-versionen.md) nach 16
- [18 · Kommunikationsleiste und Annotationen einbauen](../issues/18-feedback.md) nach 17, native-agent-sessions/47

## 6. Plattformintegration

Ein freigegebener Stand erreicht Studio, Board und den richtigen Workflow-Zweig.

- [19 · Projektinhalte und Board verknüpfen](../issues/19-projekt.md) nach 18
- [20 · Austausch mit Design Studio ermöglichen](../issues/20-studio.md) nach 18
- [21 · Agent Inbox für explizite Übergaben nutzen](../issues/21-uebergabe.md) nach 19
- [22 · Entscheidungen in Workflow und Autopilot einbauen](../issues/22-workflow.md) nach 21
- [38 · Geprüfte Dokumentänderungen übernehmen](../issues/38-uebernahme.md) nach 19
- [31 · Prüfstände vergleichen und Folgeauftrag vorbereiten](../issues/31-bericht-vergleich.md) nach 30, 38

### Dev-Browser und Studio

[Produktvertrag und Prüfgrenzen](dev-browser.md#werkzeugmatrix). 61 verbindet Studio-Quelle und Einstieg, 62 ergänzt isolierte Prüfaktionen, 63 schließt die Rückmeldeschleife. Die Reihenfolge ist durch Blocker gesichert. Für die automatisierten Nachweise genügen lokale Testprojekte, Testuhr und Provider-Doubles.

- [61 · Dev-Browser aus der Session öffnen](../issues/61-dev-browser.md) nach 20, 34
- [62 · Prüfaktionen und Widerruf ans Studio-Gateway binden](../issues/62-dev-prueftab.md) nach 61
- [63 · Feedback, Prüfnachweis und neue Fassung verbinden](../issues/63-dev-iteration.md) nach 62, 17

## 7. Erweiterungen

Wiederverwendung, Export und ein zweiter Provider sind separat abgenommen.

- [23 · Vorlagen, Favoriten und Werkzeuge verwalten](../issues/23-bibliothek.md) nach 20, 22
- [24 · Interaktionen sicher exportieren](../issues/24-export.md) nach 23, 29, 31
- [41 · Codex-Adapter gegen einen simulierten Provider prüfen](../issues/41-codex-adapter.md) nach 20, 22
- [25 · Zweiten Provider mit demselben Vertrag anbinden](../issues/25-provider.md) nach 41
- [39 · Weitere Quizaufgaben zugänglich machen](../issues/39-quiz-typen.md) nach 28
- [32 · Fragenpool und adaptive Übungen ergänzen](../issues/32-quiz-pool.md) nach 29, 39

### Gestaltung und C4

[Umfang und Modellvertrag](gestaltung-c4.md). 47 und 49 können nach ihren Voraussetzungen bereits unabhängig beginnen. Für die Schlussprüfung 52 müssen die beiden Erweiterungen und die bisherige Katalogintegration verfügbar sein.

- [47 · Stilrichtungen vergleichen und kombinieren](../issues/47-stilwahl.md) nach 36, 42
- [48 · Zustände testen und Designregeln übergeben](../issues/48-stilpruefung.md) nach 47, 17, 20
- [49 · C4-Modell und Sichten validieren](../issues/49-c4-modell.md) nach 01, 42
- [50 · C4-Ansichten navigieren und erklären](../issues/50-c4-navigator.md) nach 37, 49
- [51 · Modelle erstellen und versionssicher bearbeiten](../issues/51-c4-editor.md) nach 17, 50
- [52 · Architektur prüfen und Befunde übergeben](../issues/52-c4-analyse.md) nach 24, 31, 46, 48, 51

### Entwicklung und Wiederverwendung

Die [Fachregeln](komponenten.md) und die jeweiligen Ticketkriterien bestimmen die Umsetzung. Die neuen Aufträge können nach ihren tatsächlichen Blockern beginnen. 59 und 60 trennen den Katalogeintrag von der einzelnen Verwendung. Die Beispiele 53–58 benötigen dafür keinen eigenen Server.

- [53 · Architekturentscheidungen begründen](../issues/53-adr.md) nach 38, 42, 49
- [54 · API-Verträge und Verbraucher vergleichen](../issues/54-api-vergleich.md) nach 37, 42
- [55 · Datenmodell und Migrationsvorschlag anzeigen](../issues/55-schema.md) nach 37, 42
- [56 · Ausfallstrategien lokal durchspielen](../issues/56-ausfall.md) nach 11, 42
- [57 · Rechtevorschläge pro Rolle prüfen](../issues/57-berechtigungen.md) nach 10, 37, 42
- [58 · Änderungsfolgen und Testumfang auswählen](../issues/58-auswirkungen.md) nach 42, 50
- [59 · Komponenten über MCP definieren und versionieren](../issues/59-definitionen.md) nach 13, 23, 42
- [60 · Eigene Komponenten ohne Zusatzcode verwenden](../issues/60-wiederverwendung.md) nach 46, 59, native-agent-sessions/47

## Zuordnung der übergreifenden Entscheidungen

- Q76 legt die sieben Phasen fest. Q78, Q80 und Q81 sind mit der [Designgrundlage](../prototype/auswahlseiten/README.md) und den zugehörigen Plänen dokumentiert. Die Freigabe zur Umsetzung wird daraus nicht abgeleitet.
- Q79 bestimmt die Bezeichnungen in beiden Sprachkatalogen und die stabilen Namen von MCP, SDK und Skill. Die Tests aus 07 und 14 prüfen sie.
- Q82–Q85 regeln die [Vorbereitung](uebergabe.md). Der Status bleibt unverändert. Kein automatischer Start und kein Merge.

## Gemeinsame Abnahme

Jede Phase berücksichtigt [Sicherheit](sicherheit.md), [Vertrag](vertrag.md), [Architektur](architektur.md) und [Bedienung](bedienung.md). UI in Deutsch und Englisch aus dem Katalog. Tastatur, Fokus, Statuswort und schmale Ansicht prüfen. Tests für Erfolgs- und Fehlerpfade einschließlich unberechtigter Zugriffe. Neue Adapter bekommen Fakes. Keine Nutzersession für Tests starten, fortsetzen oder beschreiben.

Vor Review die Repository-Regeln anwenden, insbesondere npm run check und npm run quality:change, passende E2E-Prüfung und Live-Prüfung bei UI-Änderungen. Abnahme nur für nachgewiesene Kriterien. Fehler und Prüflücken unter Comments festhalten.
