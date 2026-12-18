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

- **Q22** Versionierter Server minimap-interactions mit acht Kernwerkzeugen.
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
- **Q87** Die Entscheidungen sind eine Kern-Erweiterung (`interactions`) wie die Inbox und in den Einstellungen unter „Erweiterungen“ abschaltbar. Abgeschaltet bekommt kein Lauf den MCP-Server `minimap-interactions`, Seite „Entscheidungen“, Knopf über dem Raster und Gäste sind weg. Gespeicherte Fragen bleiben unberührt und sind nach dem Einschalten wieder da.
