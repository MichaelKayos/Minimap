# Agent Inbox V2

Beschlossen am 12.12.2026 · Clickdummy am 12.12.2026 visuell abgenommen ([Ticket 19](../issues/19-v2-clickdummy-v2-abnehmen.md)) · Basis [V1](../spec.md) auf `324d9e2c`.

Eine Unterhaltung ist ein dauerhafter Austausch zwischen logischen Adressen. Veröffentlichung, Empfang und Ausführung haben eigene Nachweise. Der Mensch entscheidet dort, wo seine Mitwirkung nötig ist.

[Architektur, Dateiformat und MCP](inbox-v2-vertrag.md) · [Lieferplan und Abnahme](inbox-v2-lieferplan.md) · [Clickdummy](../prototype/agent-inbox-v2/README.md)

V1 bleibt für bestehende Daten maßgeblich. Bei Überschneidungen gelten die folgenden Entscheidungen. Q53 und Q61 enthalten die Korrektur zum asynchronen Modell. Q84 schränkt Q85–97 ein. Q186 präzisiert Q3, Q167 Q10, Q187 Q11, Q110 Q19, Q188 Q34 und Q71 die frühere P2-Einordnung von MCP.

## Richtung

- **Q35** Die Inbox priorisiert menschliche Eingriffe und hält den übrigen Austausch zugänglich.
- **Q36** V2 darf Layout und Interaktionen der V1-Vorlage ändern. Typografie, Dichte und Zurückhaltung bleiben.
- **Q37** Vertagen und Volltext gehören dazu. Native Codex-Ausführung wartet auf release/07.
- **Q38** Für Dutzende Agenten, Hunderte Unterhaltungen und parallele Arbeit entwerfen. Kleine Projekte bleiben einfach.
- **Q39** Vor dem Bau einen zweiten interaktiven Clickdummy mit Fehler- und Gleichzeitigkeitsszenarien abnehmen.

## Aufmerksamkeit und Navigation

- **Q40** Erstöffnung zeigt bei Handlungsbedarf „Braucht dich“, sonst „Alle“. Rückkehr stellt Ansicht wieder her. Direktziele haben Vorrang.
- **Q41** Braucht dich, Ungelesen und Alle bleiben sichtbar. Menü für In Arbeit, Fehlgeschlagen, Vertagt, Angehalten und Archiv. Aktiven Zusatzfilter anzeigen.
- **Q42** Alle gruppiert nach Bedarf, laufender Arbeit und Rest. Jeweils neueste Aktivität zuerst. Leere Gruppen entfallen. Auswahl während Interaktion stabil halten.
- **Q43** Nur tatsächlich sichtbare Nachrichten nach etwa einer Sekunde bei fokussiertem Fenster lesen. Gelesen über Fenster und Neustarts erhalten. Am Ende sichtbare Eingänge mitlesen. Fragen bleiben offen.
- **Q44** Beim Öffnen zum ersten ungelesenen Eintrag mit Trenner, sonst letzte Position oder Ende. Frage und Suchtreffer gehen vor.
- **Q45** Beim Zurücklesen Position halten. Tastaturfähiger Hinweis „↓ n neue Nachrichten“ führt zum ersten Neuzugang. Am Ende automatisch folgen.
- **Q46** Expliziter Filterwechsel wählt breit den ersten passenden Eintrag, schmal die Liste. Nach Erledigung bleibt der Kontext. Keine Treffer haben einen eigenen Leerzustand.
- **Q47** Fragen, Entscheidungen, Freigaben, kritische Fehler, unklare Ausgänge und eingreifpflichtige Grenzen zählen einzeln. Fälliges Vertagtes kehrt ohne neues Ungelesen zurück. Reine Agentenwechsel und automatische Wartezeiten bleiben ruhig. An Menschen gerichtete Inhalte können ungelesen sein.
- **Q48** Einzeln gelesen oder ab letzter Nachricht ungelesen markieren, alle lesen. Offene Entscheidungen bleiben unverändert.
- **Q49** Pfeile, Enter, Esc, Ende, J/K für Aktionen, Strg/Cmd+F, +Enter und konfliktfreies +N. Textfelder, IME und bestehende App-Kürzel schützen. Mauswege bereitstellen.

## Nachrichten und Schreiben

- **Q50** Linksbündiger chronologischer Verlauf ohne Sprechblasen oder Avatare. Absender betonen, Metadaten leiser.
- **Q51** Gleicher Autor, Art und Empfänger innerhalb fünf Minuten gruppieren. Einzelzeiten, Referenzen und Zustellungen zugänglich halten. Fragen, Entscheidungen und Übergaben separat.
- **Q52** Ab drei aufeinanderfolgenden reinen Agentennachrichten einklappen. Anzahl, Beteiligte und letzte Aktivität zeigen. Menschliche Ziele, Aktionen und Fehler ausnehmen. Suchtreffer entfalten.
- **Q53** Korrigierte Entscheidung: Nur veröffentlichte Nachrichten im Verlauf. Laufende Arbeit als Status an der Zustellung. Kein Streaming, keine Tippindikatoren.
- **Q54** Empfänger, Referenzen, Eingabe und Senden direkt sichtbar. Art, Antworterwartung und Runde im Menü. Abweichungen sichtbar halten.
- **Q55** Antwortziel vor Entwurf, letztem direkt adressierenden Agenten und einzigem verfügbaren Agenten. Sonst explizite Auswahl. Keine implizite Runde.
- **Q56** @ öffnet beim Schreiben eine Auswahl. Auswahl setzt Chip und Erwähnung. Nur Chips adressieren. Text allein aktiviert nie.
- **Q57** Vorab automatische und manuelle Aktivierungen, Pause und Provider-Warten zeigen. Bei mehreren Empfängern Anzahl am Senden-Knopf. Sichere Warteschlange bleibt nutzbar.
- **Q58** Explizite Antwort mit abwählbarem Zitat und Sprung zum Original via reply_to. Entscheidungen behalten eigenen Abschlussweg.
- **Q59** Lokal nach etwa 500 ms und beim Wechsel oder Schließen sichern. Text, Empfänger, Art, Erwartung, Referenzen und Zitat erhalten. „Entwurf“ anzeigen, erst nach Publikation löschen.
- **Q60** Kontextmenü über Fokus, Hover und Rechtsklick: antworten, weitergeben, Text, Markdown oder Link kopieren, Datei, Zustellung und Verlauf öffnen. Korrektur als neue Nachricht.
- **Q61** Standard ist asynchrones Einreihen. Unterbrechung nur in der Zustellverwaltung. Neustart erst nach bestätigtem Stopp, unklarer Ausgang verlangt Entscheidung.
- **Q62** Zwei Zeilen bis ein Drittel der Verlaufshöhe, vergrößerbarer Editor. Markdown, Auswahl und mehrzeiliges Einfügen erhalten. Enter für Umbruch, Strg/Cmd+Enter zum Senden.

## Nachrichtenmodell

- **Q63** Versioniertes Markdown ist das gemeinsame Protokoll. Lokales Journal für Ausführung, Deduplizierung und Wiederanlauf.
- **Q64** Nachrichten während geschlossener App nach sicherem Abgleich zustellen. Erstöffnung, Branchwechsel und Journalverlust bleiben sichere Baselines.
- **Q65** Agenten dürfen im Rahmen ihrer Rechte Unterhaltungen, Fragen, Antworten, Aufträge, Delegationen und reine Informationen initiieren.
- **Q66** Portabler optionaler Skill für Teilnehmer, Schema, Beispiele, atomare Publikation, Antworten, Korrelation, Schleifenschutz und Eskalation.
- **Q67** Auch bei Offlinezustand, Pause, manueller Aktivierung oder ausgeschöpfter Kapazität veröffentlichen. Grund der ausstehenden Ausführung nennen. Deaktivierte nie starten.
- **Q68** Provider, Modell, Zustand, Dauer, Versuche, lesendes Transkript, Stopp und Wiederholung in Zustelldetails.
- **Q69** Logische Adressen wie agent:reviewer bleiben beim Providerwechsel und über die Historie stabil.
- **Q70** Nachricht, Zustellung pro Empfänger und Ausführungsversuch getrennt modellieren. Null bis viele Nachrichten pro Ausführung.

## MCP

- **Q71** MCP vor eigenständiger CLI in den ersten V2-Meilenstein aufnehmen.
- **Q72** Eigenes lokal mitgeliefertes minimap-inbox über stdio, ohne zusätzlich installiertes Node. Offline lesen und veröffentlichen. Desktop steuert automatische Starts.
- **Q73** Zehn Kernwerkzeuge für Entdeckung, Lesen, Schreiben, Delegieren, menschliche Fragen, Empfang und Status. Keine Administration.
- **Q74** Optionale Fähigkeiten und Beschreibung durchsuchbar. Nur erlaubte Ziele offenlegen. Rollenprompts und Geheimnisse bleiben privat.
- **Q75** Identität aus autorisierter Verbindung. Verwaltete Ausführung eng binden. Externe Identität zulassen. Kein freies from.
- **Q76** Persönliches Postfach pro logischem Agenten mit stabilen Cursorn, Filter und expliziter Empfangsbestätigung.
- **Q77** Information ohne Antworterwartung bleibt abrufbar und startet nichts.
- **Q78** Delegation als strukturierte Übergabe mit Ziel, Quelle, Entscheidungen, Artefakten, offenen Fragen und nächstem Schritt. Kette erben.
- **Q79** Menschliche Frage mit Grund, Optionen, Empfehlung und Auswirkung publizieren. Den Turn beenden und nach Antwort regelkonform fortsetzen.
- **Q80** Publikation sofort mit IDs bestätigen. Nur bekannte Zustellstände nennen, offline ausstehenden Abgleich kenntlich machen.
- **Q81** Standard asynchron. Optional später kurz begrenztes wait_for_reply ohne Modellpolling.
- **Q82** Einrichtung mit kopierbaren Client-Beispielen, Verbindungsprüfung, Identitäten, Umgebung und Widerruf. Keine automatische Änderung fremder Konfiguration.
- **Q83** UI, MCP und spätere CLI teilen Validierung, Veröffentlichung, Routing und Richtlinien.

## Identitäten

- **Q84** Zurückgestellt: keine Registrierung, Erkennung oder Zuordnung bestehender interaktiver Minimap-Sessions als Inbox-Empfänger.
- **Q85** Dauerhafte Profile und temporäre, zeitlich begrenzte MCP-Identitäten. Nachrichten bleiben nach Ablauf lesbar. Übernahme als festes Profil möglich.
- **Q86** register_agent kann eine berechtigte Identität anmelden, keine zusätzlichen Rechte vergeben. Unabhängig von interaktiven Sessions.
- **Q87** Lesbare Aliasse mit stabiler interner ID. Anzeigename frei änderbar.
- **Q88** Provider in Auswahl, Verzeichnis, Profil und Ausführungsdetails. Im Verlauf steht der logische Name im Vordergrund.
- **Q89** Verfügbar, beschäftigt, manuell, pausiert, nicht verfügbar und deaktiviert in UI und Entdeckung. Zustellung unabhängig davon.
- **Q90** Beschäftigte Agenten können Nachrichten abrufen. Später automatisch starten, wenn erlaubt. Kein Terminaleingriff oder zweiter Schreiber.
- **Q91** Skill empfiehlt Abruf zum Start, an Meilensteinen und vor Übergabe, ohne Dauerpolling.
- **Q92** Atomarer Anspruch durch authentifizierte Verbindung oder Ausführung. Sperrt parallele Aktivierung. Nach möglicher Arbeit unklar statt blindem Neustart.
- **Q93** Automatisch, nur Postfach, manuell oder deaktiviert. Strategie „Vorhandene Session“ zurückgestellt.
- **Q94** Auch ohne nativen Adapter über MCP entdecken, lesen, senden, übernehmen, bestätigen und Menschen fragen. Dateischreiber können direkt publizieren.
- **Q95** Getrennter verwalteter Kontext je Agent und Unterhaltung. Standard eine Ausführung pro Identität. Zusätzliche Arbeit wartet.
- **Q96** Projektprofile und später global wiederverwendbare Vorlagen mit expliziter Freischaltung je Umgebung. Keine projektübergreifende Zustellung.
- **Q97** Eigenes Verzeichnis für feste und temporäre Agenten, Rechte, Fähigkeiten, offene Arbeit und neue Unterhaltung. Keine Sessionzuordnung.

## Autonomie

- **Q98** Autonome Zusammenarbeit innerhalb freigegebener Kontakte, Rechte und Ketten. Mensch bei Entscheidung, fehlender Freigabe, Unklarheit oder Grenze.
- **Q99** Information, Status und Antwort standardmäßig passiv. Frage, Auftrag, Übergabe und Review können explizit aktivieren. Menschliche Entscheidung geht an den Menschen.
- **Q100** Fortsetzung dauerhaft vormerken, Turn beenden und bei passendem Ergebnis mit Kontext einmalig fortsetzen.
- **Q101** Parallelauftrag mit je einer Zustellung. Alle Ergebnisse, erstes Ergebnis oder keine Fortsetzung. Höchstens eine automatische Fortsetzung.
- **Q102** Erledigt, abgelehnt mit Grund, Rückfrage, blockiert oder weitergegeben. Ablehnung löst keinen stillen Ersatzstart aus.
- **Q103** Abgeleitete Ansicht „Aufträge“ verbindet Verantwortung, Zustand und Unterhaltung. Produkttickets bleiben im Board.
- **Q104** Aktivitätskette mit Auslöser, Herkunft, Grund, Ergebnis, Dauer, Limits und Sprüngen.
- **Q105** Pro Agent getrennte Regeln für Aktivierung, Senden, Delegation, Neuanlage, Fortsetzung, Runde und Ausführungsrechte.
- **Q106** Neue externe Identitäten standardmäßig bestätigen. Einmal, dauerhaft oder ablehnen. Vorabgenehmigung nur im festgelegten Umfang.
- **Q107** Herkunft als verwaltet, MCP-verifiziert, lokal zugeschrieben oder unbekannt kennzeichnen. Datei kann keine Rechte gewähren.
- **Q108** Neue Ausführungen je Umgebung, Agent, Unterhaltung und Kette pausieren. Nachrichten bleiben zugänglich. Separater bestätigter Gesamtstopp mit unklaren Ausgängen.
- **Q109** Startwerte: zwei parallele Ausführungen je Umgebung, eine je Agent, acht Aktivierungen, vier Weitergaben, zehn Minuten je Turn und dreißig je Kette. Frühwarnung und Verbrauch in Details.
- **Q110** Mensch darf einzelne Grenze nur für die gewählte Kette erweitern, Kette beenden oder neuen Auftrag starten. Agenten dürfen das nicht.
- **Q111** Gleiche Aufträge, Übergaben, Kreise ohne Fortschritt, doppelte Bestätigungen und wiederholte Fehler deterministisch erkennen. Verdacht hält automatische Fortsetzung mit Grund an.
- **Q112** Nur das Board ändert Tickets. Ein erledigter Inbox-Auftrag schließt kein Ticket.

## Menschliche Arbeit

- **Q113** „Braucht dich“ listet Aktionen einzeln. Auswahl öffnet die konkrete Nachricht im Kontext.
- **Q114** Dringend, normal oder niedrig. Agenten schlagen vor, blockierte Abhängigkeiten können Dringlichkeit begründen. Beim Schreiben wählbar; Nachrichtenkopf `priority`, ohne Angabe normal (agent-inbox/55, 24. Dezember 2026).
- **Q115** Frage mit Grund, Empfehlung, Alternativen, Auswirkung, Wartenden, Referenzen und Kommentar. Einfache Fragen zulässig.
- **Q116** Eigene Antwort bei normalen Fragen. Rechte nur über dafür vorgesehene Freigabewege.
- **Q117** Entscheiden oder Entscheiden und weiter. Präferenz der laufenden Prüfung merken. Keine ungefragte Navigation.
- **Q118** Weitergeben überträgt Verantwortung, Meinung einholen belässt sie beim Menschen. Menschliche Freigaben bleiben persönlich.
- **Q119** 30 Minuten, eine Stunde, Nachmittag, morgen früh, nächster Arbeitstag oder benutzerdefiniert. Rücknahme, Änderung, Neustart und anderweitige Erledigung berücksichtigen.
- **Q120** Vertagung als wartenden Zustand mit Fälligkeit für MCP sichtbar machen. Kein Modellaufruf.
- **Q121** Stummschalten blendet gewöhnliche Hinweise aus. Fragen, Entscheidungen, Berechtigungen und kritische Fehler bleiben sichtbar.
- **Q122** Desktop-Hinweise optional und standardmäßig aus. Ereignisklassen wählbar, gruppieren und Sperrbildschirm schützen.
- **Q123** Lokale indizierte Suche in Nachrichten, Titeln, Agenten, Entscheidungen, Aufträgen, Referenzen, Artefaktpfaden und Archiv. Treffer hervorheben und anspringen. Transkripte ausnehmen.
- **Q124** Textoperatoren from, to, agent, status, type, ticket, has, is, before und visuelle entfernbare Filterchips.
- **Q125** Lokal anheften über den übrigen Gruppen in Alle, ohne Einfluss auf Ausführung.
- **Q126** Mehrere lokale Labels mit optionaler Farbe und Filter.
- **Q127** Gespeicherte Filter und Suchansichten innerhalb der Inbox.
- **Q128** Archivierung explizit. Optional nach Inaktivität nur ohne offene Arbeit, Fortsetzung, Unsicherheit und Pin. Löschen immer bestätigen.
- **Q129** Schließbare lokale Rückkehrübersicht mit verlinkten Zählern, deterministisch ohne KI.

## Oberfläche

- **Q130** Minimap-Tokens, bestehende Komponenten, beide Themes und zurückhaltende Gestaltung übernehmen.
- **Q131** Liste etwa 320 px, Lesebereich flexibel, Details etwa 300 px oder Overlay. Breiten verstellbar und lokal gemerkt.
- **Q132** Nachrichten, Aufträge, Agenten, Einstellungen. Primäraktion nach Ziel.
- **Q133** Deutsch „Unterhaltung“, „Neue Unterhaltung“, „Nachricht“, „Auftrag“, „Zustellung“, „Ausführung“, „Teilnehmer“. Englisch Conversation, New conversation, Message, Assignment, Delivery, Execution, Participant. Technische Pfade bleiben.
- **Q134** Drei Zeilen mit Titel und Zeit, Absender und Ausschnitt, Zustand und Referenz und Ungelesen. Dezente Trennung.
- **Q135** Standard und kompakte Zweizeilenansicht lokal merken.
- **Q136** Stabiles geometrisches Zeichen, dezenter konfigurierbarer Akzent und Name pro Agent.
- **Q137** Provider-Symbole in Verzeichnis, Auswahl, Profil und Ausführung. Neutrales Symbol für externe Teilnehmer.
- **Q138** Amber für Aufmerksamkeit und Unklarheit, Blau für Arbeit, Grün für Erfolg, Rot für Fehler, ruhige wartende Zustände. Immer ein Wort.
- **Q139** Lesespalte etwa 760–820 px mit sicherem Markdown, Datum, Metadaten und hervorgehobenen Aktionen. Nur Publiziertes.
- **Q140** Übergaben mit Ziel, Quelle, Beteiligten und nächstem Schritt, aufklappbaren Abschnitten und Zugriff auf Markdown. Fallback auf Markdown.
- **Q141** Relative Datei-, Ticket-, Feature-, Epic- und Nachrichtenlinks navigieren zu Minimap-Zielen. Fehlendes sichtbar.
- **Q142** Details mit Teilnehmern, Aufträgen und Referenzen offen, Kette, Zustellungen, Rechte und Metadaten einklappbar. Auswahl merken.
- **Q143** Kompakter unten verankerter Composer mit Entwurf, Empfängern und Konsequenz. Modell und Aufwand im Profil.
- **Q144** Aktionen über Hover, Fokus, Kontextmenü und Mehr-Menü. Wesentliche Entscheidungen dauerhaft sichtbar.
- **Q145** Sortierbares, filterbares Agentenverzeichnis. Seitliches Profil und größere Promptbearbeitung. Sekundärspalten schmal ausblenden.
- **Q146** Sortierbare Auftragsliste mit Details und Sprung zum Ursprung.
- **Q147** Tab, Auswahl, Suche, Filter, Scrollposition, Breiten, offene Details, Dichte, Sortierung und Entwürfe lokal je Umgebung wiederherstellen.
- **Q148** Ab 1200 px drei Spalten, 800–1199 Liste und Verlauf mit Detailoverlay, 560–799 Einzelansicht mit Zurück, darunter verdichten. Maßgeblich ist die Inbox-Breite.
- **Q149** Leere Zustände nur mit passenden Aktionen oder kurzen Zustandsworten. Verzögerter Ladehinweis, Diagnose mit Datei.
- **Q150** Kurze Übergänge, keine pulsierenden Elemente oder springenden Listen. Reduzierte Bewegung respektieren.

## Einrichtung

- **Q151** Sofort nutzbar. Ordner bei Bedarf, optionale Einrichtung ohne Pflichtassistent.
- **Q152** Projekt einrichten mit Vorschau, Komponentenwahl für Protokoll, Skill, Beispielprofile und Git-Regel. Bestehende Anpassungen erhalten.
- **Q153** Optionale Vorlagen für Architektur, Review, Test, Implementierung, Recherche, Dokumentation und Koordination. Nur Implementierung und Dokumentation mit Bearbeitungswunsch. Aktivierung explizit.
- **Q154** Einfaches Profilformular mit Name, Adresse, Anbieter, Modell, Rolle, Aktivierung, Rechten, erweiterten Optionen und Markdown-Vorschau.
- **Q155** Optionale Teamvorlagen Review, Entwicklung, Dokumentation oder individuell. Kontakte und Rechte vorab prüfen und abwählen.
- **Q156** Kommunikation nur mit mir, mit ausgewählten Zielen als Standard oder allen berechtigten Projektagenten. Feine Regeln getrennt.
- **Q157** Optionale editierbare Sender-Empfänger-Matrix ohne Selbstkontakt. Sackgassen anzeigen.
- **Q158** Kopierbare Konfiguration je Umgebung. Pfad zum Server und Projekt sind kein Identitätsnachweis.
- **Q159** get_inbox_info meldet Protokoll, Umgebung, Identität, Fähigkeiten, Rechte, Dispatcher und Arten. Keine Ausführung beim Test.
- **Q160** Verbindungsverwaltung mit Client, Identität, Rechten, Aktivität, Ablauf, Widerruf und Erneuerung. Historie erhalten.
- **Q161** JSON-Schemas aus autoritativen Validierungsdefinitionen generieren, mit versionierten Beispielen für alle Dokumente, Bestätigungen und Ergebnisse.
- **Q162** Bestehende Pfade beibehalten, optionale Dokumentation und Schemas unter .minimap/inbox/. Lokale Zustände in App-Daten.
- **Q163** Profile, Rollen, Fähigkeiten, Kommunikationswünsche und Protokoll teilbar. Nachrichten lokal und Git-ignoriert. Autorisierung, Journal und Präferenzen lokal.
- **Q164** Erweiterte Rechte, geänderte automatische Rollen, Anbieterwechsel oder neue Autonomie verlangen erneute lokale Zustimmung mit Diff.
- **Q165** Eine logische Inbox pro erkanntem Repository, geteilte Worktrees und Fenster, optional isoliert. Start nur im genehmigten Ordner. Keine Zweitinstanz bei Zweifeln.
- **Q166** Optionaler Kontext für Repository, Worktree, Branch, Commit, Feature, Ticket und relative Artefakte. Keine Ausführungsfreigabe daraus ableiten.
- **Q167** Dauerhafter Abgleichpunkt für Offline-Nachrichten. Identitäten und Herkunft statt Zeitstempel allein. Unklare Quelle bestätigen. Erste Öffnung, Branchwechsel und Journalverlust bilden Historie.
- **Q168** Ein lokaler Koordinator je Inbox vergibt Ansprüche und schreibt exklusiv ins Journal. Start bei Bedarf, Annahme auch ohne Desktop.
- **Q169** Standard nur bei geöffneter Umgebung ausführen. Später separat genehmigter Hintergrundbetrieb mit Systemstatus und Stopp.
- **Q170** Diagnose für Dateien, Erreichbarkeit, Verbindungen und Zustellungen, Indexaufbau, Abgleich und bereinigten Export. Keine stillen Wiederholungen.
- **Q171** Markdown- und Ordnerexport, Auszüge kopieren, kompatible Ordner als Historie ohne Aktivierung oder Freigabe importieren.
- **Q172** Versionierte Leser mit Erhalt fremder Felder. Unbekannte Version diagnostizieren. Migration nur explizit mit Vorschau und Sicherung.

## Lieferung

- **Q173** V1 erhalten, eigener V2-Plan im Bereich agent-inbox.
- **Q174** Leitfall: Projekt öffnen, Architektur und Review einrichten, extern via MCP anmelden, Reviewer finden und beauftragen, Review ausführen, menschliche Entscheidung einholen, Ergebnis abholen und Verlauf als Markdown lesen.
- **Q175** V2.0 Nachrichten und Bedienung, V2.1 autonome Koordination, V2.2 Organisation und Erweiterung. Umfang siehe Lieferplan.
- **Q176** Ein gemeinsamer interaktiver Clickdummy für V2.0 und V2.1 sowie ausgewählte spätere Ansichten. Meilenstein nur im Prototypbereich.
- **Q177** Nach Designabnahme zuerst technische Grundlagen und MCP, danach integrierte Bedienung und Abnahme.
- **Q178** Sieben Spikes mit Entscheidung, Evidenz und bei Bedarf ADR vor dem abhängigen Bau.
- **Q179** 12, 13, 15 und 17 bleiben offen. 16 wird für V2.0 erweitert. Codex als externer Teilnehmer möglich, nativer Adapter separat gesperrt.
- **Q180** Messziele mit Geräten, Einzelwerten und wiederholbaren Fixtures prüfen. Zahlen nach Spikes überprüfen.
- **Q181** Leerer Zustand, Einrichtung, Alltag, Last, Provider, Autonomie, Mensch, Fehler, Offline, Worktrees, Rechte und Diagnose direkt anspringbar.
- **Q182** Getrennte Simulation für MCP und Dateipublikation mit Ereignissen, Reset und Nutzdaten.
- **Q183** Deterministische Interoperabilitätssuite mit Ersatzprovidern. Reale Tests nur opt-in, keine künstliche Quotenerschöpfung.
- **Q184** Eigene menschliche Bedienprobe mit zehn Aufgaben, Zeit, Verständnishürden und Vorhersagbarkeit der Aktivierung.

## Verbindliche Abgrenzungen

- **Q185** Markdown trägt Inhalte und Profile. Journal trägt Zustellungen, Ausführungen und Ansprüche. Lokale Autorisierung für Rechte und Verbindungen. Lesestand, Entwürfe und Hinweise lokal. Suche aufbaubar, Aktionen und Aufträge abgeleitet.
- **Q186** Vertrauenswürdig erlaubt Dateiauslösung, Bestätigung erforderlich fragt vor Aktivierung, nur verifizierte Agenten lässt Dateien lesbar. Neue Einrichtung empfiehlt Bestätigung. V1-Vertrauen bewahren.
- **Q187** Mehrere absichtliche Publikationen mit stabilen Idempotenzschlüsseln je Ausführung, genau ein terminales Ergebnis.
- **Q188** Verwaltete Ausführungen dürfen ausdrücklich nur das autorisierte Inbox-MCP verwenden. Effektive Optionen vorab prüfen. Keine dauerhaften Konfigurationsänderungen, Hooks, API-Schlüssel oder Freigabeumgehung.
- **Q189** Providerwechsel erhält Identität und Historie, trennt Ausführungskontext und verlangt bei geänderten Rechten eine Entscheidung zu offener Arbeit.
- **Q190** Unbeansprucht bleibt offen, unbegonnen darf verfallen, begonnen und verloren wird unklar. Vorhandenes Ergebnis abgleichen, entfernte Agenten neu zuweisen, bei Verbindung Ansprüche prüfen.
- **Q191** Neuzuweisung nachvollziehbar mit Quelle, Kontext und Benachrichtigung. Unsicherheit oder laufende Arbeit verlangt Bestätigung und geklärte Exklusivität.
- **Q192** Hauptworktree als bevorzugter Stamm nach Git-Prüfung. Bei Ausfall Diagnose und Wiederherstellung, keine stille zweite Inbox.
- **Q193** Ein lokaler menschlicher Eigentümer, mehrere Fenster und Agenten. Keine Netzsynchronisation.
- **Q194** V2.0 relative Verweise, V2.1 optionale verwaltete Kopien unter artifacts/ je Unterhaltung. Größen- und Pfadgrenzen, keine Ausführung.
- **Q195** Kontext begrenzen: Auftrag, Elternnachricht, Ergebnisanforderungen, Entscheidungen und Artefakte, jüngste Historie, Nachladen über MCP. Zusammenfassungen explizit.
- **Q196** Strukturierte MCP-Ergebnisse und knappe Markdown-Ansicht mit stabilen Fehlern, Seitengrenzen und Versionsabgleich. Keine doppelte Vollausgabe.
- **Q197** Lokale prüfbare Ereignishistorie für Rechte, Publikation, Anspruch, Versuch, Fortsetzung, Eingriffe und Wiederanlauf. Aufbewahrung getrennt von Markdown, keine Geheimnisse.
- **Q198** Optionale Obergrenzen je Stunde, Warteschlange, aktive Ketten und Agent. Globaler Notstopp. Keine Geldbudgets oder Quotenwechsel.
- **Q199** Inbox koordiniert Kommunikation. Autopilot verwaltet Tickets und Worktrees. Beide teilen die zentrale Schreibreservierung.
- **Q200** V1 lesbar erhalten, sichere Journalmigration, offene Fragen erhalten. Keine stille Wiederholung, Rechteausweitung oder destruktive Migration.
- **Q201** Agentensimulator mit Akteur, Schnittstelle, Aktion, Ziel, Markdown, MCP-Nutzdaten und Ereignissen separat vom Produktoberflächenteil.
- **Q202** Für die Bauentscheidung von 20 und den Beginn von 27 genügt der nachgewiesene Start des Windows-Pakets ohne System-Node. Der gleichwertige Nachweis auf macOS arm64 bleibt vor Freigabe verpflichtend. Q178 gilt im Übrigen unverändert.
- **Q203** Die bestandene Interoperabilitätsprüfung unter Windows in 39 erlaubt den Bau von 40–48. Die macOS-Matrix und die menschliche Bedienprobe mit zehn Aufgaben bleiben vor Freigabe verpflichtend. Bis dahin bleibt 39 offen.
