# Vorbereitung für den Autopiloten · 16. Dezember 2026

Alle **71 Tickets** bleiben wie die bisherige Auswahl auf `needs-triage`. Der Nutzer hat die Vorbereitung auf [Draft-PR #75](https://github.com/MichaelKayos/Minimap/pull/75) beauftragt. 67 Aufträge sind für die spätere unbeaufsichtigte Umsetzung vorbereitet. 05, 25, 33 und N50 erfordern eine Person. Es wurde kein Start freigegeben.

01–63 gehören zu Agent Driven Interactions. N46–N53 gehören zu Native Agenten-Sessions. **46** prüft die MCP-Kurzformate, **N46** liefert die nativen Inhaltsblöcke. Die bereits bestehenden nativen Tickets 01–45 bleiben unberührt.

## Ablauf

Die [Designentscheidungen](entscheidungen.md) und die [Prüfwege](../prototype/auswahlseiten/README.md) gelten zusammen mit den Kriterien des einzelnen Auftrags. Die [Abnahmeregeln](umsetzung.md#gemeinsame-abnahme) gelten für alle Tickets. Die Verweise im Abschnitt Aufträge sind Einstiegspunkte. Nur den beschriebenen Umfang bearbeiten. Keine reale Nutzersession oder persönlichen Konten für unbeaufsichtigte Tests verwenden.

- Die Konfiguration in .minimap/workflow.json ordnet ready-for-agent der Spalte Ready und sessionTarget der Spalte Build zu. Ein manueller Auftrag steht mit ready-for-human in Verify. Der Autopilot überspringt ihn.
- Von dieser Liste sind 01 und N46 ohne Blocker. Die tatsächliche Reihenfolge richtet sich nach Epic, Bereich und Nummer unter den abholbaren Tickets. Lokale Auswahl, andere laufende Arbeiten und Parallelität wirken zusätzlich.
- 01 öffnet 02, 03 und 06. Danach sind 04 und 26 möglich. 40 automatisiert den Durchstich nach 04. Erst die begleitete Prüfung 05 mit echtem Claude öffnet 07, 08 und 10. Die unabhängigen Chat-Grundlagen starten bei N46. N47 wartet zusätzlich auf 07. 18 wartet auf N47.
- Blocker zählen erst als erledigt, wenn sie im geöffneten Hauptordner resolved sind. Der Orchestrator stellt die Arbeit in die Prüfspalte. Prüfung, Zusammenführung und Abschluss der Voraussetzungen bleiben erforderlich.
- Die Bereitstellung im PR aktiviert den lokalen Autopiloten nicht. Die ausgewählte Umgebung muss die freigegebenen Tickets auf ihrem ausgecheckten Branch enthalten.

## Alltag und MCP

- 42 setzt nach 04 und 08 auf den bestehenden Controller auf. Der erste Nachweis verwendet choice und einen Test-Renderer. So hängt das Kernprotokoll nicht von einer vollständigen Oberfläche ab.
- 43 nutzt den nativen Entwurf aus N47. 44 und 45 können mit lokalen Komponententests unabhängig davon umgesetzt werden. 46 prüft anschließend die elf ursprünglichen Kurztypen über den realen Katalog, den Chat und den Terminal-Link.
- Die Zuordnung zu Phasen, die Aufgaben der manuellen Prüfungen und die [Prüfung vor Entwicklungsbeginn](umsetzung.md#vor-dem-ersten-lauf) gelten für die gesamte Liste. Die Spalte „Empfehlung“ ist eine Einschätzung der Eignung, kein Startsignal.

Die Ergänzung 47–52 umfasst Stilauswahl und C4. Die ursprüngliche Übergabe Q84 gilt für 54 Tickets. Die sechs weiteren Einträge sind ebenfalls nur Empfehlungen. 52 prüft die Erweiterung auf 13 Kurztypen.

Die Aufträge 53–58 sind die sechs Fachkomponenten. 59 definiert und versioniert agentenerstellte Bausteine, 60 verwendet sie im Chat und über den Terminal-Link. Die Prüfungen aus 47–52 wurden um konkrete Testgrenzen und ausführbare Beispiele ergänzt. Pro Typ gilt der eigene Nachweis, insgesamt sind 20 Erstellformate vorgesehen. Nur die vier bereits benannten manuellen Prüfungen brauchen reale Personen.

## Dev-Browser

Alle drei Aufträge sind für die spätere unbeaufsichtigte Umsetzung vorbereitet. 61 benötigt den Studio-Austausch aus 20 und die Terminal-Verknüpfung aus 34. Die native Composer-Anbindung N47 ist über 20 und 18 abgedeckt. 62 baut auf 61 auf. 63 verwendet 62 und den Versionsvertrag aus 17. Die [Produktabnahme](dev-browser.md#referenzprüfung-und-produktabnahme) trennt den lokalen Versuch von den benötigten App-Tests. Die Zuordnung zum Autopiloten ändert gemäß Q86 keinen Boardstatus.

## Zuständigkeiten

| Ticket | Typ | Blocker | Empfehlung | Status bei Vorbereitung | Grund |
| --- | --- | --- | --- | --- | --- |
| [01](../../agent-driven-interactions/issues/01-vertrag.md) | task | – | Autopilot | needs-triage | Vertrag und Zustandsautomat |
| [02](../../agent-driven-interactions/issues/02-mcp.md) | task | 01 | Autopilot | needs-triage | Lokaler Transport mit Fake |
| [03](../../agent-driven-interactions/issues/03-vorschau.md) | task | 01 | Autopilot | needs-triage | Isolierter Gast mit Negativtests |
| [04](../../agent-driven-interactions/issues/04-session.md) | task | 02, 03, 06 | Autopilot | needs-triage | Ein kompletter Auswahlpfad |
| [05](../../agent-driven-interactions/issues/05-durchstich.md) | task | 40 | Person | needs-triage | Echtes Claude-Konto erforderlich |
| [06](../../agent-driven-interactions/issues/06-speicher.md) | task | 01 | Autopilot | needs-triage | Persistenz und Wiederanlauf |
| [07](../../agent-driven-interactions/issues/07-eingang.md) | task | 05 | Autopilot | needs-triage | Übersicht und Zähler |
| [08](../../agent-driven-interactions/issues/08-zustellung.md) | task | 05 | Autopilot | needs-triage | Zustellung mit Fake-Uhr |
| [09](../../agent-driven-interactions/issues/09-fenster.md) | task | 07, 08 | Autopilot | needs-triage | Fensterwechsel und Wiederherstellung |
| [10](../../agent-driven-interactions/issues/10-rechte.md) | task | 05 | Autopilot | needs-triage | Lokale Rechte und Einstellungen |
| [11](../../agent-driven-interactions/issues/11-bausteine.md) | task | 07, 10 | Autopilot | needs-triage | Grundbausteine mit Tastaturtests |
| [12](../../agent-driven-interactions/issues/12-pakete.md) | task | 09, 10, 26, 27 | Autopilot | needs-triage | Paket- und Publikationsprüfung |
| [13](../../agent-driven-interactions/issues/13-katalog.md) | task | 11, 12, 36, 37 | Autopilot | needs-triage | Katalog mit lokalen Beispielen |
| [14](../../agent-driven-interactions/issues/14-skill.md) | task | 13 | Autopilot | needs-triage | Dokumentation und Vertragsbeispiele |
| [15](../../agent-driven-interactions/issues/15-grilling.md) | task | 14, 26 | Autopilot | needs-triage | Geführtes Grilling |
| [16](../../agent-driven-interactions/issues/16-protokoll.md) | task | 15 | Autopilot | needs-triage | Ende-zu-Ende mit Testprojekt |
| [17](../../agent-driven-interactions/issues/17-versionen.md) | task | 16 | Autopilot | needs-triage | Versionskonflikte reproduzierbar |
| [18](../../agent-driven-interactions/issues/18-feedback.md) | task | 17, native-agent-sessions/47 | Autopilot | needs-triage | Feedback und Widerruf |
| [19](../../agent-driven-interactions/issues/19-projekt.md) | task | 18 | Autopilot | needs-triage | Lesende Projektanbindung |
| [20](../../agent-driven-interactions/issues/20-studio.md) | task | 18 | Autopilot | needs-triage | Studio-Austausch |
| [21](../../agent-driven-interactions/issues/21-uebergabe.md) | task | 19 | Autopilot | needs-triage | Inbox mit zwei Testidentitäten |
| [22](../../agent-driven-interactions/issues/22-workflow.md) | task | 21 | Autopilot | needs-triage | Workflow ohne echten Lauf |
| [23](../../agent-driven-interactions/issues/23-bibliothek.md) | task | 20, 22 | Autopilot | needs-triage | Katalog und Bereinigung |
| [24](../../agent-driven-interactions/issues/24-export.md) | task | 23, 29, 31 | Autopilot | needs-triage | Export in temporäre Dateien |
| [25](../../agent-driven-interactions/issues/25-provider.md) | task | 41 | Person | needs-triage | Realer zweiter Provider |
| [26](../../agent-driven-interactions/issues/26-fragenpfade.md) | task | 01, 06 | Autopilot | needs-triage | Zweigmodell |
| [27](../../agent-driven-interactions/issues/27-quiz-regeln.md) | task | 26 | Autopilot | needs-triage | Deterministische Bewertung |
| [28](../../agent-driven-interactions/issues/28-quiz-ablauf.md) | task | 13, 27 | Autopilot | needs-triage | Quizablauf |
| [29](../../agent-driven-interactions/issues/29-quiz-freigabe.md) | task | 28, 10 | Autopilot | needs-triage | Private Ergebnisse |
| [30](../../agent-driven-interactions/issues/30-bericht.md) | task | 13, 26 | Autopilot | needs-triage | Belege und Prüflücken |
| [31](../../agent-driven-interactions/issues/31-bericht-vergleich.md) | task | 30, 38 | Autopilot | needs-triage | Vergleich und Ticketentwurf |
| [32](../../agent-driven-interactions/issues/32-quiz-pool.md) | task | 29, 39 | Autopilot | needs-triage | Adaptive Abläufe |
| [33](../../agent-driven-interactions/issues/33-produktprobe.md) | research | 16, 29, 30 | Person | needs-triage | Nutzerstudie mit Teilnehmern |
| [34](../../agent-driven-interactions/issues/34-terminal-link.md) | task | 07 | Autopilot | needs-triage | Interner Link mit Fallback |
| [35](../../agent-driven-interactions/issues/35-netz.md) | task | 10 | Autopilot | needs-triage | Begrenzte Netzvermittlung |
| [36](../../agent-driven-interactions/issues/36-vergleich.md) | task | 11 | Autopilot | needs-triage | Vergleich als eigener Baustein |
| [37](../../agent-driven-interactions/issues/37-daten.md) | task | 11 | Autopilot | needs-triage | Datenbausteine |
| [38](../../agent-driven-interactions/issues/38-uebernahme.md) | task | 19 | Autopilot | needs-triage | Schreibweg und Konflikte |
| [39](../../agent-driven-interactions/issues/39-quiz-typen.md) | task | 28 | Autopilot | needs-triage | Zusätzliche Fragetypen |
| [40](../../agent-driven-interactions/issues/40-mcp-e2e.md) | task | 04 | Autopilot | needs-triage | Reproduzierbarer E2E-Test |
| [41](../../agent-driven-interactions/issues/41-codex-adapter.md) | task | 20, 22 | Autopilot | needs-triage | Zweiter Adapter ohne Konto |
| [42](../../agent-driven-interactions/issues/42-mcp-kurzformat.md) | task | 01, 02, 04, 08 | Autopilot | needs-triage | Kurzform und Warteverhalten |
| [43](../../agent-driven-interactions/issues/43-planung.md) | task | 11, 42, native-agent-sessions/47 | Autopilot | needs-triage | Zeitbudget und Entwurfsgrenzen |
| [44](../../agent-driven-interactions/issues/44-matrix-review.md) | task | 37, 42 | Autopilot | needs-triage | Matrix und Einzelentscheidungen |
| [45](../../agent-driven-interactions/issues/45-arbeitskontext.md) | task | 11, 42 | Autopilot | needs-triage | Quellen und strukturierte Freitextangaben |
| [46](../../agent-driven-interactions/issues/46-mcp-beispiele.md) | task | 14, 15, 29, 30, 34, 43, 44, 45 | Autopilot | needs-triage | Katalog und Ende-zu-Ende-Nachweis |
| [47](../../agent-driven-interactions/issues/47-stilwahl.md) | task | 36, 42 | Autopilot | needs-triage | Stilrichtungen vergleichen und kombinieren |
| [48](../../agent-driven-interactions/issues/48-stilpruefung.md) | task | 47, 17, 20 | Autopilot | needs-triage | Zustände testen und Designregeln übergeben |
| [49](../../agent-driven-interactions/issues/49-c4-modell.md) | task | 01, 42 | Autopilot | needs-triage | C4-Modell und Sichten validieren |
| [50](../../agent-driven-interactions/issues/50-c4-navigator.md) | task | 37, 49 | Autopilot | needs-triage | C4-Ansichten navigieren und erklären |
| [51](../../agent-driven-interactions/issues/51-c4-editor.md) | task | 17, 50 | Autopilot | needs-triage | Modelle erstellen und versionssicher bearbeiten |
| [52](../../agent-driven-interactions/issues/52-c4-analyse.md) | task | 24, 31, 46, 48, 51 | Autopilot | needs-triage | Architektur prüfen und Befunde übergeben |
| [53](../../agent-driven-interactions/issues/53-adr.md) | task | 38, 42, 49 | Autopilot | needs-triage | Architekturentscheidungen begründen |
| [54](../../agent-driven-interactions/issues/54-api-vergleich.md) | task | 37, 42 | Autopilot | needs-triage | API-Verträge und Verbraucher vergleichen |
| [55](../../agent-driven-interactions/issues/55-schema.md) | task | 37, 42 | Autopilot | needs-triage | Datenmodell und Migrationsvorschlag anzeigen |
| [56](../../agent-driven-interactions/issues/56-ausfall.md) | task | 11, 42 | Autopilot | needs-triage | Ausfallstrategien lokal durchspielen |
| [57](../../agent-driven-interactions/issues/57-berechtigungen.md) | task | 10, 37, 42 | Autopilot | needs-triage | Rechtevorschläge pro Rolle prüfen |
| [58](../../agent-driven-interactions/issues/58-auswirkungen.md) | task | 42, 50 | Autopilot | needs-triage | Änderungsfolgen und Testumfang auswählen |
| [59](../../agent-driven-interactions/issues/59-definitionen.md) | task | 13, 23, 42 | Autopilot | needs-triage | Komponenten über MCP definieren und versionieren |
| [60](../../agent-driven-interactions/issues/60-wiederverwendung.md) | task | 46, 59, native-agent-sessions/47 | Autopilot | needs-triage | Eigene Komponenten ohne Zusatzcode verwenden |
| [61](../../agent-driven-interactions/issues/61-dev-browser.md) | task | 20, 34 | Autopilot | needs-triage | Quellenbindung und Lebenszyklus |
| [62](../../agent-driven-interactions/issues/62-dev-prueftab.md) | task | 61 | Autopilot | needs-triage | Freigabematrix mit Testuhr |
| [63](../../agent-driven-interactions/issues/63-dev-iteration.md) | task | 62, 17 | Autopilot | needs-triage | Versionierte Hinweise und Übernahme im E2E-Test |
| [N46](../../native-agent-sessions/issues/46-verlaufsbloecke.md) | task | – | Autopilot | needs-triage | Renderer und Rückfälle |
| [N47](../../native-agent-sessions/issues/47-inline-composer.md) | task | 46, agent-driven-interactions/07 | Autopilot | needs-triage | Composer und Inline-Bindung |
| [N48](../../native-agent-sessions/issues/48-codeverlauf.md) | task | 46 | Autopilot | needs-triage | Coding und Review |
| [N49](../../native-agent-sessions/issues/49-quellen-und-daten.md) | task | 46 | Autopilot | needs-triage | Datensichten und Belege |
| [N50](../../native-agent-sessions/issues/50-verlauf-pruefen.md) | task | 51, 52, 53 | Person | needs-triage | NVDA und VoiceOver auf Geräten |
| [N51](../../native-agent-sessions/issues/51-medien.md) | task | 46 | Autopilot | needs-triage | Medien mit Textalternative |
| [N52](../../native-agent-sessions/issues/52-uebergabe-chat.md) | task | 49 | Autopilot | needs-triage | Vorschau mit Testempfänger |
| [N53](../../native-agent-sessions/issues/53-leseposition.md) | task | 47, 48, 49 | Autopilot | needs-triage | Automatisierte Verlaufstests |

## Aufträge

### Auftrag 01

[Interaktionen und Ereignisse modellieren](../../agent-driven-interactions/issues/01-vertrag.md) · [Fachplan](vertrag.md)

Modelliere die Zustandsübergänge und v1-Schemas als reine Funktionen in shared. Nutze eine injizierte Uhr und deterministische IDs für die Tests.

### Auftrag 02

[Lokalen MCP-Server an Claude anbinden](../../agent-driven-interactions/issues/02-mcp.md) · [Fachplan](vertrag.md)

Registriere den stdio-Server in der isolierten Testumgebung mit einem Fake für den Controller. Prüfe Start und Initialisierung im nativen Claude-Adapter gemeinsam. Fremde Server bleiben gesperrt.

### Auftrag 03

[Custom-Seite in einem eigenen Gast ausführen](../../agent-driven-interactions/issues/03-vorschau.md) · [Fachplan](sicherheit.md)

Prüfe BrowserHost mit einer separaten Gast-Policy und einem lokalen Testpaket. Verweigere die Ausführung, falls die Isolation nicht hergestellt werden kann.

### Auftrag 04

[Erste Seite im vertrauenswürdigen App-Rahmen beantworten](../../agent-driven-interactions/issues/04-session.md) · [Fachplan](vertrag.md)

Verbinde einen lokalen Custom-Gast, den v1-Controller und die Outbox für eine einzelne Auswahl im App-Rahmen. Verwende den Test-Provider aus 02.

### Auftrag 05

[Rückweg mit echtem Claude nachweisen](../../agent-driven-interactions/issues/05-durchstich.md) · [Fachplan](native-sessions.md)

Prüfe nach dem automatisierten Durchstich mit einem echten Claude-Konto im isolierten Testprofil die Zustellung an den richtigen Lauf. Dokumentiere Version und Ergebnis ohne Nutzdaten.

### Auftrag 06

[Stand und Zustellauftrag lokal sichern](../../agent-driven-interactions/issues/06-speicher.md) · [Fachplan](architektur.md)

Speichere Antwort, Checkpoint und Zustellauftrag atomar im lokalen App-Speicher. Prüfe die Wiederherstellung mit synthetischen Zuständen und einem unterbrochenen Schreibvorgang.

### Auftrag 07

[Session und zentrale Übersicht verbinden](../../agent-driven-interactions/issues/07-eingang.md) · [Fachplan](bedienung.md)

Baue den Ribbon-Eintrag Entscheidungen und die durchsuchbare Liste mit Status-, Zeit- und Sessionfilter. Prüfe Zähler und Fokus an Testdaten für alle drei Zwecke.

### Auftrag 08

[Warteweisen und Zustellung wiederaufnehmen](../../agent-driven-interactions/issues/08-zustellung.md) · [Fachplan](vertrag.md)

Setze Zustellwiederholung, Ablauf und Korrekturen am Controller mit Fake-Uhr und Provider-Doubles um. Nutze dieselbe Ereignis-ID bis zur Bestätigung.

### Auftrag 09

[Fokusmodus und Fensterwechsel erhalten den Entwurf](../../agent-driven-interactions/issues/09-fenster.md) · [Fachplan](architektur.md)

Übertrage eine Gastansicht zwischen Kachel, Fokusmodus und Fenster über den gesicherten Checkpoint. Teste Besitzwechsel und Gastverlust getrennt.

### Auftrag 10

[Rechte und Einstellungen je Umgebung verwalten](../../agent-driven-interactions/issues/10-rechte.md) · [Fachplan](sicherheit.md)

Ergänze die Aktivierung aus 02 um globale und lokale Einstellungen, widerrufbare Freigaben und geprüfte Dateikopien. Netz bleibt bis 35 gesperrt.

### Auftrag 11

[Quick und Compose mit lokalen Bausteinen rendern](../../agent-driven-interactions/issues/11-bausteine.md) · [Fachplan](bedienung.md)

Rendere Quick und den Compose-Grundbaum mit Auswahl, Schritten, Ranking und Slider. Versionierte Ressourcen und Theme aus dem lokalen Katalog liefern.

### Auftrag 12

[Arbeitsbereich und Veröffentlichungsprüfung bereitstellen](../../agent-driven-interactions/issues/12-pakete.md) · [Fachplan](sicherheit.md)

Überführe lokale Pakete in eine geprüfte, unveränderliche Fassung. Nutze für die Inhaltsprüfung die Regeln aus 26 und 27. Automatisiere Fremdpfad- und Fehlerfälle.

### Auftrag 13

[Standardvorlagen und Suchwerkzeuge liefern](../../agent-driven-interactions/issues/13-katalog.md) · [Fachplan](fuehrung.md)

Implementiere Suche, Abruf und Instanziierung aus dem lokalen Katalog. Die elf Beispiele sind validierte Vorlagendaten. Ausführliche Quiz- und Berichtsfunktionen folgen in 28 und 30.

### Auftrag 14

[Agenten mit Dokumentation und Skill unterstützen](../../agent-driven-interactions/issues/14-skill.md) · [Fachplan](vertrag.md)

Liefere get_docs und einen optional aktivierbaren Skill mit versionierten Beispielen für alle Stufen. Prüfe Beispiele gegen die Schemas und die Aussagen des Skills über dokumentierte Prüffälle.

### Auftrag 15

[Fragerunden und Empfehlungen umsetzen](../../agent-driven-interactions/issues/15-grilling.md) · [Fachplan](fuehrung.md)

Verbinde die geführte Frage mit der kompakten Übersicht auf demselben lokalen Entwurf. Nutze den Release-Ablauf aus dem Clickdummy einschließlich Zweigwechsel und Überspringen.

### Auftrag 16

[Grilling mit geprüfter Übernahme abschließen](../../agent-driven-interactions/issues/16-protokoll.md) · [Fachplan](fuehrung.md)

Spiele den Abschluss mit einem Test-Agenten bis zur Diff-Vorschau und bestätigten Übernahme in eine temporäre spec.md durch. Prüfe Konflikt und erneuten Versand.

### Auftrag 17

[Teilupdates und Versionshistorie verbinden](../../agent-driven-interactions/issues/17-versionen.md) · [Fachplan](architektur.md)

Veröffentliche ganze Fassungen und Teiländerungen mit Versionsprüfung. Zeige den Vergleich und ermögliche die Wiederherstellung als neuen Stand.

### Auftrag 18

[Kommunikationsleiste und Annotationen einbauen](../../agent-driven-interactions/issues/18-feedback.md) · [Fachplan](bedienung.md)

Verbinde versionsgebundene Annotationen und explizit freigegebene Live-Felder mit dem Sessionkanal aus dem Composer. Nutze den vorhandenen Agentenlauf.

### Auftrag 19

[Projektinhalte und Board verknüpfen](../../agent-driven-interactions/issues/19-projekt.md) · [Fachplan](fuehrung.md)

Verknüpfe Seiten mit Feature und Ticket und übergib ausgewählte Projektinhalte als Kopie über den geprüften Dateipfad. Schreibaktionen folgen in 38.

### Auftrag 20

[Austausch mit Design Studio ermöglichen](../../agent-driven-interactions/issues/20-studio.md) · [Fachplan](architektur.md)

Erlaube den beidseitigen Austausch einer konkreten Fassung mit dem Design Studio. Teste Herkunft und Entzug aller Prüfrechte beim Kopieren.

### Auftrag 21

[Agent Inbox für explizite Übergaben nutzen](../../agent-driven-interactions/issues/21-uebergabe.md) · [Fachplan](architektur.md)

Binde die Übergabe an einen explizit gewählten Empfänger über Agent Inbox. Prüfe Abbruch, ausstehende Zustellung und Rechtewechsel mit zwei Principals.

### Auftrag 22

[Entscheidungen in Workflow und Autopilot einbauen](../../agent-driven-interactions/issues/22-workflow.md) · [Fachplan](architektur.md)

Lasse einen Workflow-Zweig auf eine bestimmte Entscheidung warten. Prüfe Ablehnung und Wiederaufnahme mit einem lokalen Fake ohne echte Hintergrundaufträge.

### Auftrag 23

[Vorlagen, Favoriten und Werkzeuge verwalten](../../agent-driven-interactions/issues/23-bibliothek.md) · [Fachplan](sicherheit.md)

Verwalte bereinigte, nach Herkunft getrennte Vorlagen und angeheftete Werkzeuge im bestehenden Katalog. Prüfe Import mit und ohne Agentenverbindung.

### Auftrag 24

[Interaktionen sicher exportieren](../../agent-driven-interactions/issues/24-export.md) · [Fachplan](sicherheit.md)

Exportiere einen geprüften Stand lokal in vier Formaten. Prüfe Ausgabedaten auf private Inhalte, Berechtigungen und unveränderte Zieldateien nach Abbruch.

### Auftrag 25

[Zweiten Provider mit demselben Vertrag anbinden](../../agent-driven-interactions/issues/25-provider.md) · [Fachplan](native-sessions.md)

Prüfe den zweiten Provider anhand des Codex-Adapters mit einem autorisierten, isolierten Konto. Halte die Fähigkeit bei fehlendem Nachweis deaktiviert.

### Auftrag 26

[Fragepfade und lokale Entwürfe berechnen](../../agent-driven-interactions/issues/26-fragenpfade.md) · [Fachplan](fuehrung.md)

Berechne aktive Fragen und abhängige Entwürfe als reine Funktionen über stabile IDs und lokale Checkpoints.

### Auftrag 27

[Quizaufgaben und Bewertung modellieren](../../agent-driven-interactions/issues/27-quiz-regeln.md) · [Fachplan](fuehrung.md)

Implementiere die versionierten Regeln für Quizaufgaben und Punkte inklusive manueller Bewertung und leerer aktiver Menge.

### Auftrag 28

[Lernmodus und Selbsttest anbieten](../../agent-driven-interactions/issues/28-quiz-ablauf.md) · [Fachplan](fuehrung.md)

Baue Lernmodus und Selbsttest für die Grundtypen aus 27. Prüfe beide Abläufe mit dem Agentenwissen-Beispiel und lokaler Fehlerwiederholung.

### Auftrag 29

[Quizversuche kontrolliert teilen](../../agent-driven-interactions/issues/29-quiz-freigabe.md) · [Fachplan](vertrag.md)

Übermittle nur den explizit bestätigten Ergebnisumfang eines Versuchs. Prüfe die vollständige Nutzlast und sämtliche alternativen Lesepfade mit einem Fake.

### Auftrag 30

[Befunde und Belege im Bericht erkunden](../../agent-driven-interactions/issues/30-bericht.md) · [Fachplan](fuehrung.md)

Zeige Befunde, gebundene Quellstellen und offene Prüfungen aus einer lokalen Berichtsfassung. Teste die Ansichten gegen denselben Datenbestand.

### Auftrag 31

[Prüfstände vergleichen und Folgeauftrag vorbereiten](../../agent-driven-interactions/issues/31-bericht-vergleich.md) · [Fachplan](fuehrung.md)

Vergleiche zwei Berichtsstände und erzeuge aus der bewussten Auswahl einen überprüfbaren Ticketentwurf über den Schreibweg aus 38.

### Auftrag 32

[Fragenpool und adaptive Übungen ergänzen](../../agent-driven-interactions/issues/32-quiz-pool.md) · [Fachplan](fuehrung.md)

Ergänze reproduzierbare Aufgabenpools, adaptive Pfade, Zeitregeln und Neubewertung für die bereits verfügbaren Typen.

### Auftrag 33

[Leselast und Entscheidungsqualität vergleichen](../../agent-driven-interactions/issues/33-produktprobe.md) · [Fachplan](fuehrung.md)

Vergleiche mit freiwilligen Teilnehmern Chat, kompakte Liste und geführte Ansicht anhand desselben Nutzungsprotokolls. Dokumentiere Grenzen und beobachtete Fehler getrennt.

### Auftrag 34

[Terminal-Link an die richtige Entscheidung binden](../../agent-driven-interactions/issues/34-terminal-link.md) · [Fachplan](bedienung.md)

Löse interne Terminal-Verweise ausschließlich im zuständigen Sessionfenster auf. Verwende den vorhandenen Linkhandler und Testausgaben für OSC 8 und sichtbaren Text.

### Auftrag 35

[Freigegebene Netzaufrufe vermitteln](../../agent-driven-interactions/issues/35-netz.md) · [Fachplan](sicherheit.md)

Leite eine konkret freigegebene Anfrage durch den Host. Nutze einen simulierten Transport und die Rechte aus 10.

### Auftrag 36

[Vergleich und Diff bedienbar machen](../../agent-driven-interactions/issues/36-vergleich.md) · [Fachplan](bedienung.md)

Baue den Vergleich für zwei Fassungen auf dem Komponentenbaum aus 11 auf. Nutze den Navigationsvergleich als Beispiel.

### Auftrag 37

[Daten, Quellen und Diagramme darstellen](../../agent-driven-interactions/issues/37-daten.md) · [Fachplan](fuehrung.md)

Biete Diagramm, Tabelle und Quellenverweis als Compose-Komponenten an. Nutze lokale Daten und denselben Datensatz in allen Ansichten.

### Auftrag 38

[Geprüfte Dokumentänderungen übernehmen](../../agent-driven-interactions/issues/38-uebernahme.md) · [Fachplan](fuehrung.md)

Erweitere den Diff-Weg aus 16 auf Tickets, ADR, Konfiguration und Entscheidungsprotokoll. Prüfe nur temporäre Testprojekte.

### Auftrag 39

[Weitere Quizaufgaben zugänglich machen](../../agent-driven-interactions/issues/39-quiz-typen.md) · [Fachplan](fuehrung.md)

Ergänze Zuordnung, Reihenfolge, Lückentext und Bildmarkierung im bestehenden Quiz. Nutze feste lokale Beispieldaten.

### Auftrag 40

[Transport und Antwort mit zwei Fakes prüfen](../../agent-driven-interactions/issues/40-mcp-e2e.md) · [Fachplan](vertrag.md)

Automatisiere den Durchstich mit zwei isolierten Test-Sessions über die echte lokale Werkzeugstrecke und einen simulierten Provider.

### Auftrag 41

[Codex-Adapter gegen einen simulierten Provider prüfen](../../agent-driven-interactions/issues/41-codex-adapter.md) · [Fachplan](vertrag.md)

Prüfe am Codex-Adapter die Aushandlung des gemeinsamen Vertrags mit lokalem Provider-Double. Belasse die reale Fähigkeit bis zum Nachweis aus 25 deaktiviert.

### Auftrag 42

[MCP-Kurzformat und Rückweg umsetzen](../../agent-driven-interactions/issues/42-mcp-kurzformat.md) · [Fachplan](mcp/README.md)

Ergänze die bestehende Werkzeugdefinition um das Kurzformat. Implementiere Normalisierung, Typregistrierung und den vollständigen Pfad für choice mit Test-Renderer. Verwende den Controller und die Zustelllogik aus 04 und 08.

### Auftrag 43

[Tagesplanung und Auftragsrahmen bereitstellen](../../agent-driven-interactions/issues/43-planung.md) · [Fachplan](mcp/README.md)

Registriere budget und scope im Quick-Pfad. Binde die bestehenden Eingaben und die Vorschau in Übersicht und nativen Chat ein. Das Ergebnis ist ein Auftragstext mit Grenzen oder eine geordnete Aufgabenliste.

### Auftrag 44

[Matrix und Sammelreview bereitstellen](../../agent-driven-interactions/issues/44-matrix-review.md) · [Fachplan](mcp/README.md)

Implementiere matrix und batch über die Typregistrierung aus 42. Trenne berechnete Rangfolge, persönliche Wahl und bestätigte Entscheidungen. Nutze die Datensichten aus 37.

### Auftrag 45

[Quellen, Fehler und Übergabe strukturiert erfassen](../../agent-driven-interactions/issues/45-arbeitskontext.md) · [Fachplan](mcp/README.md)

Registriere sources, bug und handoff über die vorhandenen Auswahl- und Textfelder. Halte die drei Antworten getrennt und übernimm ausschließlich die ausdrücklich geprüften Felder.

### Auftrag 46

[Komponenten über MCP auffindbar machen](../../agent-driven-interactions/issues/46-mcp-beispiele.md) · [Fachplan](mcp/README.md)

Vervollständige die Typauskunft und die gezielte Hilfe für die elf Kurzformate. Prüfe den vollständigen Rückweg über den lokalen Test-Provider, die bereits implementierten Fachansichten, den Composer und den Terminal-Link.

### Auftrag 47

[Stilrichtungen vergleichen und kombinieren](../issues/47-stilwahl.md) · [Fachplan](gestaltung-c4.md)

Rendere style mit identischen Beispieldaten, stabilen Richtungs-IDs und unabhängigen Entwürfen je Variante.

### Auftrag 48

[Zustände testen und Designregeln übergeben](../issues/48-stilpruefung.md) · [Fachplan](gestaltung-c4.md)

Ergänze die Stilauswahl um Prüfszenarien, Referenzen, Versionsvergleich und Übergabe eines ausgewählten Stands.

### Auftrag 49

[C4-Modell und Sichten validieren](../issues/49-c4-modell.md) · [Fachplan](gestaltung-c4.md)

Definiere versionierte C4-Elemente, Grenzen, Beziehungen und sieben Sichttypen als validierte Daten in shared. Nutze das Beispiel architecture als Referenz.

### Auftrag 50

[C4-Ansichten navigieren und erklären](../issues/50-c4-navigator.md) · [Fachplan](gestaltung-c4.md)

Rendere alle sieben Sichttypen mit Beschriftungen, Gruppierung nach Grenzen, Quellbelegen und tastaturbedienbarer Textalternative.

### Auftrag 51

[Modelle erstellen und versionssicher bearbeiten](../issues/51-c4-editor.md) · [Fachplan](gestaltung-c4.md)

Ermögliche Modellstart, geprüften JSON-Import, Editor für Elemente, Beziehungen und Ansichten, Ableitung von Sichten und Vorschlagsprüfung.

### Auftrag 52

[Architektur prüfen und Befunde übergeben](../issues/52-c4-analyse.md) · [Fachplan](gestaltung-c4.md)

Verbinde beide Kurztypen mit der Kataloghilfe. Bereite aus einer autorisierten Projektkopie eine belegte Modellsicht vor und übergib gewählte Hinweise als Auftrag.

### Auftrag 53

[Architekturentscheidungen begründen](../issues/53-adr.md) · [Fachplan](komponenten.md)

Zeige Architekturvarianten mit Konsequenzen, Begründung und optionaler Wiedervorlage. Binde den geprüften ADR-Entwurf an das aktuelle Modell.

### Auftrag 54

[API-Verträge und Verbraucher vergleichen](../issues/54-api-vergleich.md) · [Fachplan](komponenten.md)

Stelle vorgegebene API-Änderungen samt betroffenen Verbrauchern gegenüber und frage den Migrationsweg ab.

### Auftrag 55

[Datenmodell und Migrationsvorschlag anzeigen](../issues/55-schema.md) · [Fachplan](komponenten.md)

Visualisiere Tabellen mit Schlüsseln und eine neue Spalte samt Beispieldaten und SQL-Vorschau für PostgreSQL.

### Auftrag 56

[Ausfallstrategien lokal durchspielen](../issues/56-ausfall.md) · [Fachplan](komponenten.md)

Berechne eine Zeitachse aus Versuchsdauer, Wiederholungsanzahl und Pause. Erlaube Abbruch oder lokale Kopie als Alternative.

### Auftrag 57

[Rechtevorschläge pro Rolle prüfen](../issues/57-berechtigungen.md) · [Fachplan](komponenten.md)

Biete eine zugängliche Matrix mit Rolle, Ressource und vorgeschlagener Aktion an. Die Matrix dient ausschließlich der Planung.

### Auftrag 58

[Änderungsfolgen und Testumfang auswählen](../issues/58-auswirkungen.md) · [Fachplan](komponenten.md)

Ermittle direkte und indirekte Verbraucher aus einem gerichteten Abhängigkeitsmodell und lasse den Nutzer Prüfbereiche auswählen.

### Auftrag 59

[Komponenten über MCP definieren und versionieren](../issues/59-definitionen.md) · [Fachplan](komponenten.md)

Erweitere den lokalen Katalog um define_component mit validate und save. Nutze strikte Valibot-Schemas, unveränderliche Versionen und den bestehenden Berechtigungsrahmen.

### Auftrag 60

[Eigene Komponenten ohne Zusatzcode verwenden](../issues/60-wiederverwendung.md) · [Fachplan](komponenten.md)

Rendere registrierte Komponenten anhand der Definition. Binde die fünf Feldtypen, Versionsauswahl und Antwortvorschau in Chat, Terminal-Link und Katalog ein.

### Auftrag 61

[Dev-Browser aus der Session öffnen](../issues/61-dev-browser.md) · [Dev-Browser](dev-browser.md)

Öffne über open_dev_browser die registrierte Studio-Quelle der Session und erhalte die Gesprächsposition.

### Auftrag 62

[Prüfaktionen und Widerruf ans Studio-Gateway binden](../issues/62-dev-prueftab.md) · [Dev-Browser](dev-browser.md)

Ergänze die bestehende Studio-Prüfung um Textfelder, Auswahllisten, Scrollen und Viewportwechsel. Binde Ref, Sitzung und Dokumentstand an jeden Aufruf.

### Auftrag 63

[Feedback, Prüfnachweis und neue Fassung verbinden](../issues/63-dev-iteration.md) · [Dev-Browser](dev-browser.md)

Verbinde die bestätigten Studio-Hinweise und die erneute Prüfung mit einer expliziten Übernahme der neuen Fassung.

### Chat 46

[Verlauf um typisierte Inhaltsblöcke ergänzen](../../native-agent-sessions/issues/46-verlaufsbloecke.md) · [Fachplan](chatverlauf.md)

Erweitere die bestehende native Timeline um typisierte Inhaltsblöcke, ID-gebundene Aktualisierungen und sichere Textalternativen. Erhalte bestehende Nachrichtenaktionen.

### Chat 47

[Interaktionen im Chat und Composer bedienen](../../native-agent-sessions/issues/47-inline-composer.md) · [Fachplan](chatverlauf.md)

Verbinde den bestehenden Composer und den nativen Verlauf über eine gemeinsame Interaktions-ID und eine geprüfte Fassung. Verwende repräsentative Testblöcke je Zweck, solange die vollständigen Ansichten fehlen.

### Chat 48

[Coding-Aufträge im Verlauf prüfen](../../native-agent-sessions/issues/48-codeverlauf.md) · [Fachplan](chatverlauf.md)

Ergänze den bestehenden Codeverlauf um kompakte Auftragsansicht, Belegsprünge und Zeilenkommentar. Nutze vorhandene Freigabe- und Reviewpfade.

### Chat 49

[Quellen und Daten im Gespräch erkunden](../../native-agent-sessions/issues/49-quellen-und-daten.md) · [Fachplan](chatverlauf.md)

Rendere Daten und Quellen im Gespräch. Teste sortierbare Tabelle, Diagrammalternative und Zeilenbezug am Pilotdatensatz.

### Chat 50

[Wiederaufnahme und barrierearme Bedienung des Chats prüfen](../../native-agent-sessions/issues/50-verlauf-pruefen.md) · [Fachplan](chatverlauf.md)

Prüfe die fertigen Chatabläufe mit realen Hilfsmitteln auf Windows und macOS. Dokumentiere Bedienweg und verbleibende Barrieren je Plattform.

### Chat 51

[Medien und Alternativen im Chat anzeigen](../../native-agent-sessions/issues/51-medien.md) · [Fachplan](chatverlauf.md)

Ergänze Ressourcentypen für Bilder, PDF-Seiten, Aufnahmen und Transkripte anhand lokaler Fixtures. Nutze bestehende Renderer, soweit verfügbar.

### Chat 52

[Übergabe im Gespräch vorbereiten](../../native-agent-sessions/issues/52-uebergabe-chat.md) · [Fachplan](chatverlauf.md)

Biete aus dem Verlauf eine Vorschau für die Übergabe ausgewählter Ergebnisse und Belege an. Nutze einen Testempfänger ohne echten Versand.

### Chat 53

[Leseposition und Eingaben im Stream erhalten](../../native-agent-sessions/issues/53-leseposition.md) · [Fachplan](chatverlauf.md)

Sichere Lesepunkt, Entwurf und Fokus pro Gespräch. Prüfe mit reproduzierbaren Ereignisfolgen und Tastaturtests.
