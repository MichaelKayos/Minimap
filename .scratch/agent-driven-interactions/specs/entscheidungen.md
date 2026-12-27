# Grilling · 15. Dezember 2026

Alle achtzig Empfehlungen wurden in neun Runden vom Nutzer bestätigt. Die Formulierungen unten halten die Ergebnisse fest. Konkrete Beispielfristen, Codebeispiele und Tastenbelegungen sind Entwurfsdetails. Die Übergabe zur Umsetzung wird im [Übergabeprotokoll](uebergabe.md) festgehalten.

## Vision

- **Q1** Eigene HTML-, CSS- und JavaScript-Seiten laufen isoliert mit definiertem Rückweg.
- **Q2** Auswahl, Vergleich, Konfiguration, Priorisierung, Exploration und Review gehören zum Umfang.
- **Q3** Agenten dürfen passende Interaktionen selbst anbieten. Einfache Fragen bleiben im Gespräch.
- **Q4** Mehrere Dialogschritte und Aktualisierungen derselben Seite sind möglich.
- **Q5** Abgeschlossene Seiten und Entscheidungen bleiben als Momentaufnahme erhalten.
- **Q6** Ein Vertrag für MCP-fähige Provider, Claude Code zuerst.

## Integration

- **Q7** Eigene Sessionansicht mit Terminalwechsel und Maximierung im Hauptbereich.
- **Q8** Nur in aktiver Session ohne laufende Eingabe automatisch öffnen, sonst dezent melden.
- **Q9** Mehrere offene Interaktionen pro Session mit Titel, ID und Status.
- **Q10** Blocking wartet auf eine Entscheidung, non-blocking erlaubt parallele Arbeit, informational erfordert keine Antwort.
- **Q11** Die Umgebung hat eine Übersicht mit Session-, Status- und Zeitfilter.
- **Q12** „Interaktiv darstellen“ fordert eine Darstellung beim zugehörigen Agenten an.
- **Q13** Auslagern und erneutes Andocken erhalten den Zustand.

## Seiten

- **Q14** Optionale Bibliothek mit Auswahl, Vergleich, Ranking, Slider, Annotation, Schritten, Diagramm und Diff.
- **Q15** Minimap-Tokens als Ausgangspunkt, eigene Gestaltung für Experimente.
- **Q16** Geprüfte, versionierte Bibliotheken stehen lokal bereit. Erweiterungen brauchen Freigabe.
- **Q17** Die Seite erhält gezielte Daten und Dateikopien ohne freien Dateizugriff.
- **Q18** Explizite Nutzeraktionen können weitere Agentenarbeit anfordern.
- **Q19** Vollständige Versionen und gezielte Teilaktualisierungen erhalten unberührte Eingaben und Leseposition.
- **Q20** Mehrseitige Abläufe mit Zurück, Zwischenspeicherung, bedingten Fragen und Zusammenfassung.
- **Q21** Feedback durch Markierungen und Kommentare auch ohne Unterstützung der Seite.

## Kommunikation

- **Q22** Versionierter Server minimap-interactions mit acht Kernwerkzeugen. _Ersetzt durch [ADR 0047](../../../docs/adr/0047-ein-server-minimap-fuer-agenten-api-und-interaktionen.md): Die Werkzeuge kommen vom Server `minimap`._
- **Q23** Automatisch bereitgestelltes JavaScript-SDK minimap für Antworten und Anfragen.
- **Q24** Optionales JSON-Schema prüft die strukturierte Antwort vor Übermittlung.
- **Q25** Änderungen bleiben lokal bis zur Aktion oder explizit freigegebenen Live-Übertragung.
- **Q26** Eigene Antwort im App-Rahmen ist auch bei festen Optionen möglich.
- **Q27** Korrekturen sind neue Ereignisse mit Bezug zum Original, ohne automatisches Rückgängigmachen.
- **Q28** Aktive Zustellung soweit unterstützt, sonst sichtbar ausstehend. Neuer Lauf nur mit Berechtigung.
- **Q29** Explizite Übergabe über Agent Inbox mit begrenzten Rechten.
- **Q30** Isolierter Prüflauf mit Screenshots, Bedienung und Fehlern. Testantworten zählen nie.

## Schutz und Lebenszyklus

- **Q31** Eigene Sandbox pro Interaktion, direkter Zugriff auf System, Netz und andere Sessions gesperrt.
- **Q32** Konkrete Rechte sind einmalig oder für die Interaktion erteilbar und widerrufbar.
- **Q33** Lokale Wiederherstellung einschließlich Entwurf, Verlauf, Ressourcen, Schritt und ausstehender Zustellung ohne Agentenstart.
- **Q34** Versionen ansehen, vergleichen und als neuen Stand übernehmen.
- **Q35** Standardmäßig lokaler App-Speicher mit explizitem Projektexport.
- **Q36** Seiten überleben ihre Session und können neu zugeordnet werden.
- **Q37** Keine Standardfrist für Entscheidungen. Optionales Ablaufdatum getrennt von Transportfristen.
- **Q38** Antwortvorschau jederzeit verfügbar, gewöhnliche Auswahl ohne zusätzlichen Pflichtdialog.
- **Q39** Ressourcen begrenzen, pausieren, entladen und separat wiederherstellen.
- **Q40** HTML, PDF, PNG und JSON exportieren. Keine aktiven Zugänge im Export.

## Wiederverwendung

- **Q41** Bereinigte Vorlagen aus bestehenden Interaktionen erstellen.
- **Q42** Standardbestand mit Entscheidungen, Vergleich, Grilling, Architektur, Wizard, Ranking, Review, Bericht, Matrix und Diff.
- **Q43** Agenten suchen, lesen und instanziieren Vorlagen über MCP.
- **Q44** Automatische und manuelle Verknüpfungen mit Feature und Ticket.
- **Q45** Übernahme in Spezifikation, Ticket, ADR, Konfiguration und Grilling-Protokoll nur nach Änderungsvorschau.
- **Q46** Prototypen und Interaktionen können in beide Richtungen mit dem Design Studio ausgetauscht werden.
- **Q47** Workflow und Autopilot warten bei Entscheidungsschritten gezielt im betroffenen Zweig.
- **Q48** Vorlagen für App, Person, Projekt und Team unterliegen denselben Prüfungen.
- **Q49** Bewusst aktivierbarer providerübergreifender Skill für Auswahl, Gestaltung und SDK.
- **Q50** Interaktives Grilling ist der erste vollständige Referenzablauf.

## Bedienung

- **Q51** Ribbon „Entscheidungen“ zählt ausstehende Entscheidungen ohne Informationsseiten.
- **Q52** Einklappbare, durchsuchbare Liste und große Inhaltsfläche.
- **Q53** App kontrolliert Kopf, Status, Version, Aktionen, Vorschau und Fußbereich.
- **Q54** Agent schlägt Beschriftung und Typ der Hauptaktion vor. Rechte bleiben separat.
- **Q55** Vergleich mit geteilter Fläche, Ausrichtung, Synchronisierung, Ausblenden, Vollbild und Differenzen.
- **Q56** Optionale Kommunikationsleiste nutzt die zugehörige Session ohne zweiten Schreiber.
- **Q57** Fokusmodus blendet Navigation aus und behält die notwendigen App-Aktionen.
- **Q58** Nach der Clickdummy-Prüfung geändert. Das Sidepanel zeigt Interaktionen ausschließlich als Liste.
- **Q59** Angeheftete Favoriten sind unabhängig vom Status erreichbar.
- **Q60** Kontextabhängige Kürzel respektieren Eingabefelder und vorhandene Belegungen.

## Erstellung

- **Q61** Quick aus Daten, Compose aus Komponenten und Custom aus HTML teilen einen Vertrag.
- **Q62** Isolierter Dateiarbeitsbereich neben dem Inline-Weg.
- **Q63** Optionale Entwurfsvorschau mit Fortschritt, veröffentlichte Fassung bleibt bedienbar.
- **Q64** Funktions- und Sicherheitsfehler sperren die Veröffentlichung. Gestaltungshinweise gehen an den Agenten.
- **Q65** Viewport, Theme, Sprache, Modus und Eingabegeräte sowie Änderungsereignisse bereitstellen.
- **Q66** Standardisierte Datenübergabe aus Dokumenten, Tickets, Daten, Diffs, Bildern, Recherche und Antworten.
- **Q67** Globale Präferenzen mit Projektüberschreibungen sind per MCP abrufbar.
- **Q68** Lokaler Katalog empfiehlt Darstellungen nach Anwendungsfall ohne weiteren Modellaufruf.
- **Q69** Geeignete Seiten explizit als dauerhaftes Werkzeug speichern, Agentenabhängigkeit kennzeichnen.
- **Q70** Versionsgenaue Dokumentation und Beispiele gezielt über get_docs abrufen.

## Architektur und Umsetzung

- **Q71** Eigenständiges Subsystem mit klaren Anschlüssen innerhalb der Minimap-Architektur.
- **Q72** Gemeinsame technische Grundlagen des Studios nach Eignungsprüfung wiederverwenden.
- **Q73** Interne Module so schneiden, dass spätere separate Veröffentlichung möglich bleibt.
- **Q74** Lokaler Offline-Betrieb ohne eigenes Konto, Cloud-Dienst oder zusätzliche Modellaufrufe.
- **Q75** Globale und umgebungsbezogene Aktivierung ohne dauerhafte Provider-Konfigurationsänderung.
- **Q76** Sieben einzeln überprüfbare Phasen mit durchgehenden Qualitätsanforderungen.
- **Q77** Phase 1 weist die komplette Strecke mit echtem Claude in isolierter Testumgebung nach.
- **Q78** Vor der Umsetzung einen zusammenhängenden Clickdummy bauen und gemeinsam prüfen.
- **Q79** Board Agent Driven Interactions, UI Entscheidungen / Decisions, Katalog Komponenten / Components, Server und Skill minimap-interactions, SDK minimap.
- **Q80** Verbindliche Spezifikation, Protokoll, Recherche, Technik, UX, Plan, Tickets und Prototyp anlegen.

## Ergänzung vom 16. Dezember 2026

Der Nutzer hat die Übernahme der [Recherche zur Leselast](../research/auswahlseiten/leselast.md) in Spezifikation, Tickets und Clickdummy beauftragt. Die [Erweiterung](fuehrung.md) ergänzt Q42 um Quiz als elften Anwendungsfall, konkretisiert Q50 als geführtes Grilling mit Übersicht und vertieft die Berichte aus Q10 und Q42. Die ursprünglichen achtzig Antworten bleiben als Protokoll erhalten.

Die Präzisierung zu Q7, Q12 und Q56 legt den Chat als primären Arbeitsort der nativen Session fest. Nutzerbeiträge bleiben rechts in Sprechblasen. Der Composer kann den aktuellen Inhalt referenzieren. Für Terminal-Sessions bleibt der anklickbare Verweis der direkte Weg. [Chatverlauf](chatverlauf.md).

## Entscheidungen zur erweiterten Fassung · 16. Dezember 2026

- **Q81** Der Nutzer hat die erweiterte Fassung aus Commit `7de90824f` als Designgrundlage bestätigt. Die Produktprüfung erfolgt je Ticket.
- **Q82** Nur die Übergabe vorbereiten. Alle damals vorliegenden 49 Tickets bleiben in der Triage. Die Empfehlungen erteilen keine Freigabe zur Umsetzung.
- **Q83** Die Vorbereitung geht auf [Draft-PR #75](https://github.com/MichaelKayos/Minimap/pull/75). Der Branch `main` bleibt unverändert.
- **E1** Grilling führt durch eine Frage oder eng verbundene Gruppe. Die Übersicht bleibt erhalten. Lokale Schritte, Recherche, Zurückstellung und Versand sind getrennte Aktionen.
- **E2** Quiz ist der elfte Katalogfall. Lernmodus und Selbsttest verwenden getrennte Versuche, erklärendes Feedback und bewusste Freigabe des Ergebnisumfangs.
- **E3** Interaktive Berichte verbinden Ergebnis, Beleg, Versionsvergleich und geprüften Ticketentwurf. Ungeprüfte Annahmen bleiben sichtbar.
- **E4** Die native Session bietet die Aufgabe direkt im Gespräch an. Der Composer erhält seinen Entwurf über Kontextwechsel hinweg. Die Großansicht ist freiwillig.
- **E5** Im Terminal führt ein klickbarer Link zur gebundenen Entscheidung. Der Sessionkopf bleibt als zweiter Einstieg erhalten.
- **E6** Im nativen Verlauf bleiben die Sprechblasen rechts. Bedienbare Inhalte für Code, Daten und Wissensarbeit folgen der Leseachse. Freigaben bleiben im App-Rahmen.

## Ergänzung zum Arbeitsalltag

- **E7** Der Nutzer möchte weitere Bausteine für die tägliche Zusammenarbeit. Der Entwurf erprobt Tagesplanung, Auftragsrahmen, Quellenauswahl, Entscheidungsmatrix, Sammelreview, Fehlerprotokoll und Übergabe.
- **E8** Der Nutzer möchte einen möglichst einfachen MCP-Zugang. Das [Kurzformat](mcp/README.md) nutzt einen gemeinsamen Erstellaufruf, kontextgebundene Standardwerte und Dokumentation je Typ. Die neuen Aufträge bleiben zur Triage vorgelegt.

- **Q84** Die fünf Aufträge 42–46 für Alltagskomponenten und MCP werden in die Vorbereitung aufgenommen. Die gesamte Liste bleibt in der Triage. Der Nutzer hat den Push auf Draft-PR #75 beauftragt. Es gibt keine Freigabe zum Start oder zum Merge.

- **E9** Der Nutzer möchte eine Stilauswahl nach dem Vorbild von Impeccable. Der Clickdummy zeigt die angestrebten Funktionen einschließlich anpassbarer Eigenschaften und prüfbarer Übergabe.
- **E10** Der Nutzer möchte Architekturschaubilder und Berichte nach dem Vorbild von Archify sowie alle vier C4-Ebenen und drei ergänzenden Diagrammtypen. [Zielbild und Abnahme](gestaltung-c4.md).

- **E11** Sechs weitere Bausteine ergänzen die Arbeit an Architektur, Verträgen, Datenhaltung, Ausfällen, Berechtigungen und Änderungsfolgen. Sie geben prüfbare Entwürfe zurück.
- **E12** Agenten sollen eigene Komponenten durch deklarative Felder ohne Plugin-Code erstellen, prüfen, versionieren und mit frischen Eingaben wiederverwenden. [Vertrag und Beispiele](komponenten.md).
- **Q85** Auch die ergänzten Tickets werden für den Orchestrator vorbereitet. Die Status bleiben unverändert. Veröffentlichung auf Draft-PR #75 ohne Freigabe zum Start.
- **E13** Ein Agent kann für einen zugeordneten Clickdummy einen Dev-Browser öffnen und nach Freigabe interaktiv am Entwurf arbeiten. Nutzeransicht und isolierter Prüftab bleiben getrennt. [Ablauf und Grenzen](dev-browser.md).
- **Q86** Die Dev-Browser-Aufträge 61–63 werden für den Orchestrator vorbereitet. Die Status aller Tickets bleiben unverändert. Veröffentlichung nur über Draft-PR #75 ohne Freigabe zum Start.
- **Q87** Die Entscheidungen sind eine Kern-Erweiterung (`interactions`) wie die Inbox und in den Einstellungen unter „Erweiterungen“ abschaltbar. Abgeschaltet bekommt kein Lauf den MCP-Server `minimap-interactions`, Seite „Entscheidungen“, Knopf über dem Raster und Gäste sind weg. Gespeicherte Fragen bleiben unberührt und sind nach dem Einschalten wieder da. _Seit [ADR 0047](../../../docs/adr/0047-ein-server-minimap-fuer-agenten-api-und-interaktionen.md) fehlen abgeschaltet die Operationen `interactions.*`, der Server `minimap` bleibt._
- **Q88** (19. Dezember 2026) Der Zähler offener Entscheidungen bleibt der Knopf über dem Raster (Q87). Wo 07, 23 und Q51 vom Ribbon-Eintrag sprechen, ist dieser Knopf gemeint; einen eigenen Ribbon-Eintrag gibt es nicht.
- **Q89** (19. Dezember 2026) Kurzformate (Quick und Compose, Ticket 11 und die Typen aus 42) rendern als typisierte Vue-Bausteine im App-Rahmen. Nur Custom-Seiten laufen im isolierten Gast.
- **Q90** (19. Dezember 2026) Die Werkzeuge aus 13, 14 und 59 kommen in denselben Server `minimap-interactions`. Liste und `--allowedTools` wachsen, die Serverversion steigt; Q22 gilt mit dieser Erweiterung. _Ersetzt durch [ADR 0047](../../../docs/adr/0047-ein-server-minimap-fuer-agenten-api-und-interaktionen.md): Server `minimap`, eine Allowlist `mcp__minimap__*`._
- **Q91** (19. Dezember 2026) Für 17 hält der Speicher Revisionen je Interaktion und Version (begrenzte Anzahl) und migriert die alte Datei aus 06. `update_interaction` nimmt zusätzlich Teilersetzungen über Abschnitts-IDs an.
- **Q92** (19. Dezember 2026, vom Orchestrator für den Lauf festgelegt, vom Nutzer nicht einzeln geprüft):
  - Anheften und Favoriten baut 23; 07 zeigt nur die Liste.
  - `quick.grilling`, `quick.quiz` und `quick.report` registriert 46; die Abbildung von `quiz.items` legt 28 fest.
  - 54–58 laufen nach 14 und tragen ihre Fehlerfälle direkt in `get_docs` ein.
  - `open_dev_browser`, `dev_status` und `dev_close` gehören zum Studio-MCP (61).
  - Übergaben (45, N52) verwenden die bestehenden `NativeHandoff*`-Bausteine und das `HandoverPanel`; 21 stellt über die Agent Inbox zu.
  - 48 schreibt über den Weg aus 38.
  - Rangfolge der Schalter: Erweiterung aus (Q87) vor Einstellung der Umgebung vor globaler Vorgabe.
  - Innerhalb dieses Laufs zählt ein auf dem Feature-Branch gebautes Ticket als erledigter Blocker.
- **Q93** (19. Dezember 2026, vom Nutzer früher entschieden: „Pool behalten, Spec anpassen“; ausgestaltet in Ticket 32): Der Aufgabenpool bleibt im Quiz. Die Regeln für Pool, Zeitgrenze, Widerspruch und Neubewertung stehen in [fuehrung.md, Quiz](fuehrung.md#quiz) und in der Quizzeile von [vertrag.md](vertrag.md). Der Widerspruch nutzt `request` statt einer neuen Ereignisart; ein neu bewerteter Versuch wird nicht erneut geteilt.
- **Q94** (20. Dezember 2026, vom Nutzer entschieden: „Blockierende Frage des Agenten“; ausgestaltet in Ticket 22): Ein Autopilot-Lauf wartet auf eine Entscheidung, wenn der Agent seiner Session eine Entscheidungsseite anlegt und mit `wait_for_response` (oder `create_interaction` mit `waitMs`) auf sie wartet. Minimap meldet den Lauf dann selbst an; Session, Umgebung, Ticket, Start und Worktree kommen aus Grant, Buch und Verlauf des Autopiloten, nicht aus Angaben des Agenten. Ein neues Werkzeug gibt es nicht.
  - Endet der Zug der Session, bevor die Antwort da ist, hält Minimap sie an und setzt sie nach der Antwort genau einmal fort. Bekommt der Agent die Antwort im offenen Warten selbst, wird nichts angehalten.
  - Freigabe ist jede gesendete Antwort der gezeigten Fassung, auch eigener Text. Ablehnung, Ablauf und Schließen geben nicht frei; die Session bleibt dann angehalten.
  - Informationsseiten, Quiz und Berichte melden keinen Lauf an. Wartet dieselbe Session erneut auf dieselbe Seite, bleibt es bei einer Anmeldung.
- **Q95** (20. Dezember 2026, vom Nutzer entschieden: „Eigene Herkunft own“; ausgestaltet in Ticket 60): Definitionen, die ein Agent mit `define_component` speichert (Ticket 59), tragen in Suche und Katalog die eigene Herkunft `own` („Eigene“). Sie liegen nur in Minimaps App-Daten dieser Umgebung auf diesem Rechner, nie im Repository. `project` und `team` bleiben dem Klickweg mit Bereinigungsprüfung aus 23 vorbehalten; `list_templates` mit `scope: "own"` findet nur Komponenten, keine Vorlagen.
- **Q96** (21. Dezember 2026, vom Nutzer entschieden: „Ja, wie beim Studio“): Auch Terminal- und Hintergrund-Starts von Claude (`claude --bg` aus dem Dialog, Ticketläufe des Autopiloten) bekommen den Server `minimap-interactions`, aber nur, wenn die Interaktionen für den Ordner an sind (Ticket 10). Wie beim Studio-Werkzeug bekommt der erste Start eine eigene Datei für `--mcp-config` je Session in den App-Daten mit eigenem Token je Prozess; vor jedem Wecken (`--bg --resume`, `claude attach`) schreibt Minimap nur den Inhalt dieser Datei neu, mit neuem Token, oder ohne Server, wenn die Interaktionen inzwischen aus sind. Keine Konfiguration von Claude Code ändert sich (ADR 0028). _Geändert durch [ADR 0047](../../../docs/adr/0047-ein-server-minimap-fuer-agenten-api-und-interaktionen.md): Die Datei je Session bleibt, sie nennt den Server `minimap` mit dem Token je Session, und jede Terminal-Session in einem Ordner mit Agenten-API bekommt sie._
  - Terminal-Sessions bleiben ohne Einschränkungen; der Server kommt nur hinzu. Kein `--strict-mcp-config`, kein `--allowedTools` oder `--disallowedTools`, kein geänderter Modus, kein Skill und keine Isolation des nativen Wegs: Die eigenen MCP-Server, Rechte und Einstellungen des Nutzers bleiben, wie sie sind.
  - Studio- und Erweiterungs-Starts behalten nur ihren eigenen Server. Eine Session, die ohne den Server startete, bekommt ihn beim Fortsetzen nicht: Neue Schalter beim Fortsetzen ergäben eine Kopie (Spike design-studio/06).
- **Q97** (21. Dezember 2026, vom Nutzer entschieden: „Im Terminal bleiben“): Bei einer Terminal-Session wechselt die App nie von selbst zur Seite Entscheidungen; Terminal-Sessions sind der Pro-Modus. Legt ein Agent der aktiven Terminal-Session eine Entscheidung an, steigt nur der Zähler „Entscheidungen · n offen“; die Frage bleibt über den Eintrag im Sessionkopf (`TerminalDecisionEntry.vue`) erreichbar. Im nativen Chat erscheint die Frage wie bisher im Gespräch. Ersetzt das Öffnen beim Eintreffen aus [bedienung.md](bedienung.md) (Ticket 07).
- **Q98** (21. Dezember 2026, vom Nutzer entschieden: „Behalten“): Der Server `minimap-interactions` liefert seine MCP-`instructions` auch an Terminal-Sessions; sie kommen nur dazu, wenn Interaktionen für den Ordner an sind (Nutzerentscheidung 2026-12-21). _Seit [ADR 0047](../../../docs/adr/0047-ein-server-minimap-fuer-agenten-api-und-interaktionen.md) kommen sie vom Server `minimap`._
