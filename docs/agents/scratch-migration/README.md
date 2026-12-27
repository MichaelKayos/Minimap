# Umstellung von `.scratch` auf Bereiche: Zuordnung (Schritt 0)

Erzeugt von `scripts/scratch-migration/mapping.mjs` vor dem Verschieben (`move.mjs`) und Umschreiben (`rewrite.mjs`); die Skripte lassen sich danach nicht erneut ausführen. Zwei Zeilen „Blocked by“ sind danach von Hand berichtigt (`technik/13`, `technik/19`).

**Nachtrag 2026-12-11:** Der Bereich `integrationen` heißt jetzt `git` (`.scratch/git/`), Feature im Epic „Integrations“. Die Tabellen unten und die TSV-Dateien zeigen den Stand der Umstellung und bleiben so; `integrationen/NN` ist heute `git/NN`.

**Nachtrag 2026-12-17:** Die Bereiche `technik` und `codebase-quality` sind aufgelöst. Ihre Tickets, Pläne und Recherchen stehen jetzt in den Features des Epics „Cross Cutting Concerns“: `architecture`, `quality`, `testing`, `infrastructure`, `security`, `compliance`, `performance`, `user-interface` und `reliability`. Jedes Ticket bekam eine neue Nummer; die alte steht vorn in seiner Zeile **Früher:**, die ganze Zuordnung in [cross-cutting.tsv](cross-cutting.tsv). Die Tabellen unten zeigen weiter den Stand von damals: `technik/NN` und `codebase-quality/NN` schlägt man dort nach.

**Nachtrag 2026-12-18:** Das Epic „Software Design“ fasst die acht Bausteine der Architektur zusammen (`prozesse-und-zusammenbau`, `vertrag-und-ipc`, `kern-und-ports`, `agenten-anbindung`, `oberflaechen-architektur`, `geteilte-domaene`, `daten-und-persistenz`, `testarchitektur`), dazu `architecture`, `quality`, `testing` und `infrastructure`. Offene technische Tickets, die klar zu einem Baustein gehören, zogen dorthin und bekamen eine neue Nummer; die alte steht vorn in ihrer Zeile **Früher:**, die ganze Zuordnung in [software-design.tsv](software-design.tsv).

**Nachtrag 2026-12-20:** Das Epic „Autopilot“ fasst drei Features zusammen: `always-on-agents` (jetzt „Autopilot: Abholen und Starten“, Ordner und Nummern bleiben), `autopilot-dialog` und `autopilot-ohne-fenster`. Die Tickets 01, 06, 07, 08 und 15 zogen nach `autopilot-dialog/01`–`05`, 09 nach `autopilot-ohne-fenster/01`, der Clickdummy nach `autopilot-dialog/prototype/autopilot/`; die alte Nummer steht vorn in ihrer Zeile **Früher:**, die ganze Zuordnung in [autopilot.tsv](autopilot.tsv). Kommentare im Code nennen weiter `always-on-agents/NN`; man schlägt sie dort nach.

| Bereich | Tickets | offen | davon Blocker in anderem Bereich |
|---|---|---|---|
| `sessions` | 39 | 4 | 7 |
| `terminal` | 19 | 10 | 4 |
| `dateien` | 23 | 8 | 2 |
| `workflow-board` | 44 | 3 | 0 |
| `app-rahmen` | 20 | 4 | 4 |
| `integrationen` | 5 | 4 | 0 |
| `technik` | 36 | 9 | 5 |
| **Summe** | 186 | 42 | |

## `sessions`: Sessions

Sessions finden, starten, im Raster und im Vollbild bedienen, fortsetzen, übernehmen, umbenennen und beenden.

| Neu | Früher | Titel | Status | Kriterien | Blocked by (neu) | Blocker anderswo |
|---|---|---|---|---|---|---|
| 01 | `session-app/01` | Wie speichert Claude Code Sessions und Subagents lokal? | resolved | 0/0 |  |  |
| 02 | `session-app/02` | Kann eine fremde, laufende Session übernommen oder mitgeschrieben werden? | resolved | 0/0 |  |  |
| 03 | `session-app/07` | Regeln für fremde, laufende Sessions | resolved | 0/0 | 01 |  |
| 04 | `session-app/08` | Dialog „Neue Session“ | resolved | 0/0 |  |  |
| 05 | `session-app/09` | Benachrichtigungen, wenn eine Session wartet | resolved | 0/0 |  |  |
| 06 | `session-app/13` | Spezifikation zusammensetzen | resolved | 0/0 | 01, 02, terminal/01, app-rahmen/01, dateien/01, technik/01, 03, 04, 05, technik/02, technik/03, technik/04 | terminal/01, app-rahmen/01, dateien/01, technik/01, technik/02, technik/03, technik/04 |
| 07 | `session-app/14` | Wie benennt die App eine Session um? | resolved | 0/0 |  |  |
| 08 | `session-app/15` | Woran erkennt die App den Status eines Subagents? | resolved | 0/0 |  |  |
| 09 | `session-app/16` | Was zeigt eine Kachel? | resolved | 0/0 | terminal/02 | terminal/02 |
| 10 | `session-app/21` | Sessions im Raster | resolved | 7/7 | app-rahmen/03 | app-rahmen/03 |
| 11 | `session-app/22` | Status und Ort live | resolved | 8/8 | 10 |  |
| 12 | `session-app/23` | Session im Vollbild bedienen | resolved | 7/7 | 11 |  |
| 13 | `session-app/24` | Live-Terminal in jeder Kachel | resolved | 5/5 | 12 |  |
| 14 | `session-app/25` | Neue Session per Schnellstart | resolved | 4/4 | 12 |  |
| 15 | `session-app/26` | Dialog „Neue Session“ | resolved | 6/6 | 14 |  |
| 16 | `session-app/27` | Leseansicht | resolved | 7/7 | 11 |  |
| 17 | `session-app/28` | Fortsetzen | resolved | 5/5 | 12, 16 |  |
| 18 | `session-app/29` | Übernehmen | resolved | 5/5 | 12, 16 |  |
| 19 | `session-app/30` | Beenden, Rechtsklick-Menü und App beenden | resolved | 6/6 | 12 |  |
| 20 | `session-app/31` | Umbenennen | resolved | 7/7 | 12 |  |
| 21 | `session-app/32` | Subagents anzeigen | resolved | 6/6 | 11 |  |
| 22 | `session-app/37` | Archivierte Sessions in eigener Liste | resolved | 10/10 | 11 |  |
| 23 | `session-app/38` | Raster nach Status sortieren | resolved | 8/8 |  |  |
| 24 | `session-app/41` | Session aus dem Raster-Popup daneben ziehen | resolved | 11/11 | dateien/06 | dateien/06 |
| 25 | `session-app/42` | Beendete Sessions hinter einem Button verstecken | resolved | 10/10 |  |  |
| 26 | `session-app/46` | Leseansicht rendert Nachrichten als Markdown | resolved | 8/8 | dateien/09 | dateien/09 |
| 27 | `session-app/49` | Zeilennummern in Code-Blöcken der Leseansicht | resolved | 8/8 | dateien/10 | dateien/10 |
| 39 | `session-app/57` | E2E „graut die offene Session aus und lässt sie nicht ziehen“ schwankt auf macOS | needs-triage | 0/2 |  |  |
| 40 | `session-app/61` | Session-Raster überarbeitet: Tastatur über die Kacheln, ruhigeres Model, Archiv wie Beendet | ready-for-agent | 8/9 |  |  |
| 28 | `windows-terminal/06` | Start-Ansicht aus einem Guss | ready-for-human | 11/12 |  |  |
| 29 | `feinschliff/04` | Start-Ansicht: Kaltstart, Texte, ruhige Kopfzeile | resolved | 7/7 | technik/24 | technik/24 |
| 30 | `feinschliff/05` | Aufbau: Wiederholen, Fokus, Vorab-Tippen, Grund zeigen | resolved | 6/6 | 29 |  |
| 31 | `feinschliff/06` | Kacheln im Aufbau und nach Fehlern | resolved | 7/7 | 30 |  |
| 32 | `feinschliff/10` | Namen statt Striche, weniger Leisten | resolved | 7/7 |  |  |
| 33 | `feinschliff/12` | Raster für viele Sessions | resolved | 6/6 | 32 |  |
| 34 | `feinschliff/14` | Merken, wenn eine Session dich braucht | ready-for-human | 3/4 |  |  |
| 35 | `feinschliff/16` | Rückfragen, Symbole und der Dialog „Neue Session“ | resolved | 7/7 |  |  |
| 36 | `herkunft/01` | Herkunft im Raster anzeigen | resolved | 10/10 |  |  |
| 37 | `herkunft/02` | Herkunft auch in Kopfzeile, Session-Auswahl und Umschalter | resolved | 6/6 | 36 |  |

## `terminal`: Terminal

Das eingebettete Terminal: PTY, Tastatur, Zwischenablage, Schrift, Größe und Tempo auf macOS und Windows.

| Neu | Früher | Titel | Status | Kriterien | Blocked by (neu) | Blocker anderswo |
|---|---|---|---|---|---|---|
| 01 | `session-app/03` | Plattformübergreifende Terminal-Einbettung | resolved | 0/0 |  |  |
| 02 | `session-app/17` | Wie viel Speicher kostet es, an jede Session angehängt zu bleiben? | resolved | 0/0 |  |  |
| 03 | `architektur/01` | Farben und Aussehen der Terminals unter Windows (Arbeitspaket 0.0) | ready-for-human | 6/8 |  |  |
| 04 | `windows-terminal/01` | Messlatte: Zeiten und Rohdaten aufzeichnen | resolved | 5/5 |  |  |
| 05 | `windows-terminal/02` | Das mitgelieferte ConPTY verwenden | resolved | 8/8 | 04 |  |
| 06 | `windows-terminal/03` | Umgebung für `claude` bereinigen | resolved | 6/6 |  |  |
| 07 | `windows-terminal/04` | Einfügen, Kopieren und Umschalt+Enter | ready-for-human | 6/7 |  |  |
| 08 | `windows-terminal/05` | Größe: richtig anhängen, ruhig ändern | resolved | 6/6 | 04 |  |
| 09 | `windows-terminal/07` | Sessions gestaffelt anhängen | ready-for-human | 4/5 | 04 |  |
| 10 | `windows-terminal/08` | Ein PTY-Prozess für alle, mit Bündeln und Bremse | ready-for-agent | 7/8 | 04, 05 |  |
| 11 | `windows-terminal/09` | Schrift und Kacheln bei 125 % und 150 % | ready-for-human | 4/6 | 04 |  |
| 12 | `windows-terminal/10` | Abnahme auf beiden Systemen | ready-for-human | 0/4 | 04, 05, 06, 07, 08, sessions/28, 09, 10, 11 | sessions/28 |
| 22 | `windows-terminal/11` | E2E „zeigt das Terminal erst, wenn sein Bild steht“ findet die Start-Schritte nicht | needs-triage | 0/2 |  |  |
| 13 | `feinschliff/02` | PTY-Helfer nach der Beta härten | resolved | 7/7 | technik/24 | technik/24 |
| 14 | `feinschliff/07` | Größe und Schrift | resolved | 7/7 | technik/24 | technik/24 |
| 15 | `feinschliff/08` | Bündeln und Bremse: messen, dann bauen | resolved | 6/6 | 13 |  |
| 16 | `feinschliff/09` | Tastatur und Umgebung: der Rest | ready-for-human | 5/6 | technik/24 | technik/24 |
| 17 | `feinschliff/24` | Den ausgelieferten Stand messen | ready-for-human | 3/4 | 13, 14, 15 |  |
| 18 | `nachlauf/04` | Zehn Sessions auf einem Rechner mit 8 GB | ready-for-human | 0/2 |  |  |

## `dateien`: Dateien und Vorschau

Explorer, Dateisuche, Vorschau für Text, Markdown und HTML, Bearbeiten und Dateien an Sessions übergeben.

| Neu | Früher | Titel | Status | Kriterien | Blocked by (neu) | Blocker anderswo |
|---|---|---|---|---|---|---|
| 01 | `session-app/05` | Wie verhält sich der Datei-Explorer? | resolved | 0/0 |  |  |
| 02 | `session-app/33` | Explorer-Baum | resolved | 6/6 | app-rahmen/03 | app-rahmen/03 |
| 03 | `session-app/34` | Datei-Vorschau | resolved | 7/7 | 02 |  |
| 04 | `session-app/35` | Suche nach Dateinamen | resolved | 5/5 | 03 |  |
| 05 | `session-app/36` | Datei aufs Terminal ziehen | resolved | 2/2 | sessions/12, 02 | sessions/12 |
| 06 | `session-app/40` | Datei neben das Vollbild ziehen | resolved | 15/15 |  |  |
| 07 | `session-app/43` | Ordner aufs Terminal ziehen | resolved | 8/8 |  |  |
| 08 | `session-app/44` | Rechtsklick: In Session einfügen | resolved | 9/9 | 07 |  |
| 09 | `session-app/45` | Markdown-Darstellung aus der Dateivorschau herauslösen | resolved | 5/5 |  |  |
| 10 | `session-app/48` | Zeilennummern in der Datei-Vorschau | resolved | 9/9 |  |  |
| 11 | `session-app/52` | Textdatei direkt in der Vorschau bearbeiten und speichern | resolved | 12/12 |  |  |
| 12 | `session-app/53` | Ungespeicherte Änderungen nicht verlieren | resolved | 7/7 | 11 |  |
| 13 | `session-app/54` | Datei ändert sich außerhalb, während sie offen ist | resolved | 8/8 | 11 |  |
| 14 | `session-app/55` | Automatisch speichern | resolved | 9/9 | 11, 12, 13 |  |
| 21 | `session-app/56` | Unit-Test „meldet höchstens 50 Dateien“ schwankt unter Last | needs-triage | 0/2 |  |  |
| 22 | `session-app/58` | E2E „hält die Schreibmarke … und die Nummern auf Höhe der Zeilen“ schwankt auf macOS | needs-triage | 0/2 |  |  |
| 23 | `session-app/60` | Explorer überarbeitet: Tastatur im Baum, Ziehen auffindbar, Ordner wechseln unten | ready-for-agent | 9/10 |  |  |
| 15 | `html-vorschau/01` | Ausliefern | ready-for-agent | 0/15 |  |  |
| 16 | `html-vorschau/02` | Navigation und Links | ready-for-agent | 0/12 | 15 |  |
| 17 | `html-vorschau/03` | Anzeigen | ready-for-agent | 0/15 | 15, 16 |  |
| 18 | `html-vorschau/04` | Links mit `target="_blank"` | ready-for-agent | 0/10 | 17 |  |
| 19 | `html-vorschau/05` | Nachweis, Doku, Abschluss | ready-for-agent | 0/14 | 15, 16, 17, 18 |  |
| 20 | `markdown-breite/01` | Markdown-Vorschau nutzt die ganze Breite | resolved | 6/6 |  |  |

## `workflow-board`: Workflow-Board

Das Workflow-Board zeigt die Features und Tickets eines Ordners als Kanban-Board und startet aus einer Karte eine Session.

| Neu | Früher | Titel | Status | Kriterien | Blocked by (neu) | Blocker anderswo |
|---|---|---|---|---|---|---|
| 01 | `ai-workflow/01` | Workflow-Board als Clickdummy ablegen | resolved | 4/4 |  |  |
| 02 | `ai-workflow/02` | Bestehende Features und Markdown-Tickets einlesen | resolved | 4/4 |  |  |
| 03 | `ai-workflow/03` | Feature-Übersicht, Board und Ticket-Details anzeigen | resolved | 4/4 | 02 |  |
| 04 | `ai-workflow/04` | Workflow je Umgebung konfigurieren | resolved | 4/4 | 02, 03 |  |
| 05 | `ai-workflow/05` | Feature-Ordner mit Spezifikation anlegen | resolved | 3/3 | 02, 03, 04 |  |
| 06 | `ai-workflow/06` | Tickets aus dem Board anlegen, bewegen und schließen | resolved | 4/4 | 02, 03, 04 |  |
| 07 | `ai-workflow/07` | Dateien aus dem Explorer am Ticket referenzieren | resolved | 4/4 | 03, 06 |  |
| 08 | `ai-workflow/08` | Session aus einem Ticket starten und verknüpfen | resolved | 3/3 | 03, 04, 06, 07 |  |
| 09 | `ai-workflow/09` | Workflow-Board in Minimap abnehmen | ready-for-human | 2/3 | 05, 06, 07, 08 |  |
| 10 | `ai-workflow/10` | Features in der Übersicht suchen | resolved | 4/4 | 03 |  |
| 11 | `ai-workflow/11` | Neues Feature mit Ticket „Erstes Konzept“ und Session starten | resolved | 6/6 | 04, 05, 08 |  |
| 12 | `ai-workflow/12` | Feinschliff an Board und Dialog „Neue Session“ | resolved | 5/5 | 03, 06, 08 |  |
| 13 | `ai-workflow/13` | Neues Ticket mit Session starten | resolved | 5/5 | 06, 08, 11 |  |
| 14 | `ai-workflow/14` | Session zum Ticket folgt dem Workflow | resolved | 5/5 | 13 |  |
| 15 | `ai-workflow/15` | Tickets archivieren | resolved | 6/6 | 06, 08 |  |
| 16 | `ai-workflow/16` | Features einstellen | resolved | 5/5 | 03, 06, 15 |  |
| 17 | `ai-workflow/17` | Neue Session im Feature | resolved | 6/6 | 11, 14 |  |
| 18 | `ai-workflow/18` | Feature bearbeiten | resolved | 6/6 | 03, 06 |  |
| 19 | `ai-workflow/19` | „Nur offene“ ohne geschlossene Spalte | resolved | 3/3 | 03 |  |
| 20 | `ai-workflow/20` | Tracker-Dateien im Format des Boards | resolved | 4/4 | 18 |  |
| 21 | `ai-workflow/21` | „Nur offene“ gemerkt und ohne Springen | resolved | 3/3 | 19 |  |
| 22 | `ai-workflow/22` | Parallele Änderung im Test ohne Rennen | needs-triage | 2/3 | 09 |  |
| 23 | `ai-workflow/23` | Bug-Tickets | resolved | 7/7 | 13, 14 |  |
| 24 | `ai-workflow/24` | Listenansicht im Feature | resolved | 5/5 | 21 |  |
| 25 | `ai-workflow/25` | Fokus springt beim Ticketwechsel nicht auf die Überschrift | resolved | 2/2 |  |  |
| 26 | `ai-workflow/26` | Speicherfehler und Eingabehinweise sehen gleich aus | resolved | 2/2 |  |  |
| 27 | `ai-workflow/27` | Leerer Hinweiskasten bei Konflikt an einem anderen Ticket | resolved | 2/2 |  |  |
| 28 | `ai-workflow/28` | Kopfzeile des Boards bricht bei offenem Ticket um | resolved | 2/2 |  |  |
| 29 | `ai-workflow/29` | Grund für gesperrtes Entfernen einer Spalte per Tastatur nicht erreichbar | resolved | 2/2 |  |  |
| 30 | `ai-workflow/30` | Farben nur für den Status | resolved | 4/4 |  |  |
| 31 | `ai-workflow/31` | Schließen, Einstellen und Verschieben rückgängig | resolved | 5/5 |  |  |
| 32 | `ai-workflow/32` | Triage-Regel sichtbar und geschützt | resolved | 5/5 |  |  |
| 33 | `ai-workflow/33` | Was dich braucht, im ganzen Workflow | ready-for-agent | 2/3 |  |  |
| 34 | `ai-workflow/34` | Feature-Übersicht und Konfiguration überarbeitet | resolved | 4/4 | 33 |  |
| 35 | `ai-workflow/35` | Board und Liste überarbeitet | resolved | 4/4 | 30, 31, 32, 33 |  |
| 36 | `ai-workflow/36` | Ticket-Details als Entscheidungsfläche | resolved | 4/4 | 30, 31, 32 |  |
| 37 | `ai-workflow/37` | Dialoge: Tastatur, Klarheit, sichtbare Fehler | resolved | 4/4 | 31 |  |
| 38 | `ai-workflow/38` | Sessions und Board verbunden | resolved | 4/4 | 32 |  |
| 39 | `ai-workflow/39` | Neuer Bug: Session nach letzter Wahl, ohne Sprung ins Vollbild | resolved | 3/3 |  |  |
| 40 | `ai-workflow/40` | Nachprüfen schließt, nicht die Bau-Session | resolved | 4/4 |  |  |
| 41 | `ai-workflow/41` | Workflow-Konfiguration im Repository | resolved | 4/4 |  |  |
| 42 | `ai-workflow/42` | Screenshot am Bug | resolved | 4/4 |  |  |
| 43 | `ai-workflow/43` | Status in den Details von Hand setzen | resolved | 3/3 |  |  |
| 44 | `ai-workflow/44` | needs-info und needs-triage vor der Spalte | resolved | 3/3 |  |  |

## `app-rahmen`: App-Rahmen

Startseite, Fenster, Menüs, Tastaturbedienung, Sprache, Barrierefreiheit und Statusleiste.

| Neu | Früher | Titel | Status | Kriterien | Blocked by (neu) | Blocker anderswo |
|---|---|---|---|---|---|---|
| 01 | `session-app/04` | Fenster-Layout | resolved | 0/0 |  |  |
| 02 | `session-app/19` | Prüfung beim Start | resolved | 4/4 | technik/05 | technik/05 |
| 03 | `session-app/20` | Startseite und Umgebung öffnen | resolved | 5/5 | technik/05 | technik/05 |
| 04 | `session-app/39` | Ordner öffnen und wechseln | resolved | 12/12 |  |  |
| 05 | `session-app/47` | Teiler zwischen den Hälften verschieben | resolved | 10/10 |  |  |
| 20 | `session-app/59` | Startseite überarbeitet: was dich braucht zuerst, Fehler ohne Sackgasse, Tastatur | ready-for-agent | 14/15 |  |  |
| 06 | `i18n/01` | Leuchtspur: Katalog, Sprache wählen, live umschalten | resolved | 7/7 |  |  |
| 07 | `i18n/02` | Menüs: App-Menü und Kontextmenüs | resolved | 3/3 | 06 |  |
| 08 | `i18n/03` | Dialoge im Hauptprozess | resolved | 3/3 | 06 |  |
| 09 | `i18n/04` | Fehlermeldungen (`Failure.message`) | resolved | 3/3 | 06 |  |
| 10 | `i18n/05` | Oberfläche I: Umgebung, Kopf, Kacheln, Umschalter, Status | resolved | 3/3 | 06 |  |
| 11 | `i18n/06` | Oberfläche II: Explorer, Suche, Vorschau, Lesen | resolved | 2/2 | 06 |  |
| 12 | `i18n/07` | Oberfläche III: Neue Session, Umbenennen, Beenden, Hinweise, Listen | resolved | 2/2 | 06 |  |
| 13 | `i18n/08` | Formate: Zeit und Zahlen | resolved | 3/3 | 06 |  |
| 14 | `i18n/09` | Wächter gegen festen Text, e2e auf Englisch, Abnahme | ready-for-human | 2/4 | 07, 08, 09, 10, 11, 12, 13 |  |
| 15 | `feinschliff/03` | Sauber beenden, nur eine Instanz | resolved | 7/7 | technik/24 | technik/24 |
| 16 | `feinschliff/11` | Erste und leere Zustände, lesbare Fehler | resolved | 7/7 |  |  |
| 17 | `feinschliff/13` | Mit der Tastatur durch die App | ready-for-human | 6/7 |  |  |
| 18 | `feinschliff/15` | Menü und Fenster unter Windows | resolved | 7/7 |  |  |
| 19 | `feinschliff/17` | Texte, Gestaltungs-Werte, Barrierefreiheit | ready-for-human | 6/7 | sessions/29, sessions/35 | sessions/29, sessions/35 |

## `integrationen`: Integrationen

Was Minimap von Werkzeugen außerhalb liest oder an sie gibt, bisher Git: der Branch des geöffneten Ordners in der Statusleiste.

| Neu | Früher | Titel | Status | Kriterien | Blocked by (neu) | Blocker anderswo |
|---|---|---|---|---|---|---|
| 01 | `git-branch/01` | Branch in der Statusleiste anzeigen | resolved | 10/10 |  |  |
| 02 | `git-branch/02` | Branch-Anzeige folgt einem Wechsel live | ready-for-agent | 6/7 | 01 |  |
| 03 | `git-branch/03` | Unit-Test „endet beim richtigen Stand …“ schwankt unter Last | needs-triage | 0/2 |  |  |
| 04 | `git-branch/04` | Git-Stand im Dateibaum | needs-triage | 0/0 |  |  |
| 05 | `git-clone/01` | Ordner aus Git klonen | ready-for-agent | 0/16 |  |  |

## `technik`: Technik

Architektur, Tests, CI, Paket und Robustheit des Hauptprozesses: was den Rest trägt.

| Neu | Früher | Titel | Status | Kriterien | Blocked by (neu) | Blocker anderswo |
|---|---|---|---|---|---|---|
| 01 | `session-app/06` | Technik festlegen | resolved | 0/0 | sessions/01, sessions/02, terminal/01 | sessions/01, sessions/02, terminal/01 |
| 02 | `session-app/10` | Installation und Start auf dem eigenen Mac | resolved | 0/0 | 04 |  |
| 03 | `session-app/11` | Lässt sich die Oberfläche als Terminal-App umsetzen? | resolved | 0/0 |  |  |
| 04 | `session-app/12` | Electron oder Terminal-App? | resolved | 0/0 | 03 |  |
| 05 | `session-app/18` | Gerüst und Installation | resolved | 5/5 |  |  |
| 06 | `architektur/02` | CI bei Push und Pull Request (Arbeitspaket 0.1) | ready-for-human | 0/3 |  |  |
| 07 | `architektur/03` | Node-Version festlegen (Arbeitspaket 0.2) | resolved | 2/2 |  |  |
| 08 | `architektur/04` | ESLint und geprüfte Grenzen (Arbeitspaket 0.3) | ready-for-human | 2/3 | 06 |  |
| 09 | `architektur/05` | Tests für reine Logik ohne Test (Arbeitspaket 0.4) | resolved | 5/5 |  |  |
| 10 | `architektur/06` | Protokoll in eine Datei (Arbeitspaket 0.5) | resolved | 4/4 |  |  |
| 11 | `architektur/07` | Kleine Korrekturen, unabhängig vom Rest (Arbeitspaket 0.6) | resolved | 4/4 |  |  |
| 12 | `architektur/08` | Strengere Compiler-Schalter (Arbeitspaket 0.7) | resolved | 2/2 |  |  |
| 13 | `architektur/09` | Vertrag und Router (Arbeitspaket 1.1) | resolved | 3/3 | terminal/03, 06, 07, 08, 09, 10, 11, 12 | terminal/03 |
| 14 | `architektur/10` | Fenster-Bereich und `Disposable` (Arbeitspaket 1.2) | resolved | 3/3 | 13 |  |
| 15 | `architektur/11` | Bereiche auf den Vertrag umziehen (Arbeitspaket 1.3) | resolved | 8/8 | 13, 14 |  |
| 16 | `architektur/12` | Ereignisse je Terminal im Preload-Skript zuordnen (Arbeitspaket 1.4) | resolved | 2/2 | 13 |  |
| 17 | `architektur/13` | Fehler mit Art (Arbeitspaket 1.5) | resolved | 2/2 | 15 |  |
| 18 | `architektur/14` | `ClaudeCli` als Interface mit Adapter (Arbeitspaket 2.1) | resolved | 3/3 |  |  |
| 19 | `architektur/15` | Umgebung einmal auflösen, dann direkt starten (Arbeitspaket 2.2) | ready-for-human | 4/5 | 18 |  |
| 20 | `architektur/16` | `Platform` aufteilen (Arbeitspaket 2.3) | resolved | 3/3 |  |  |
| 21 | `architektur/17` | Zusammenbau an einer Stelle (Arbeitspaket 2.4) | resolved | 3/3 | 18, 20 |  |
| 22 | `architektur/18` | Zweite E2E-Stufe: echte Plattform, nachgebautes `claude` (Arbeitspaket 2.5) | ready-for-human | 1/2 | 19, 21 |  |
| 23 | `architektur/19` | `ClaudeData` bündeln (Arbeitspaket 2.6) | resolved | 2/2 |  |  |
| 42 | `architektur/20` | Test „startet im Hintergrund, listet, stoppt und entfernt“ scheitert unter Windows | needs-triage | 0/2 |  |  |
| 24 | `feinschliff/01` | Ausgelieferten Stand herstellen und prüfbar machen | resolved | 7/7 |  |  |
| 25 | `feinschliff/18` | Links und Öffnen absichern | resolved | 7/7 |  |  |
| 26 | `feinschliff/19` | Hauptprozess robuster | ready-for-human | 6/7 |  |  |
| 27 | `feinschliff/20` | Reste des Umbaus | resolved | 7/7 | 26 |  |
| 28 | `feinschliff/21` | Tests für die Lücken | resolved | 6/6 | sessions/30, sessions/31 | sessions/30, sessions/31 |
| 29 | `feinschliff/22` | Paket schlanker und vollständig | ready-for-human | 5/6 | 24 |  |
| 30 | `feinschliff/23` | Doku und Tickets wahr machen | resolved | 6/6 | 24, terminal/13, app-rahmen/15, sessions/29, sessions/30, sessions/31, terminal/14, terminal/15, terminal/16, sessions/32, app-rahmen/16, sessions/33, app-rahmen/17, sessions/34, app-rahmen/18, sessions/35, app-rahmen/19, 25, 26, 27, 28, 29 | terminal/13, app-rahmen/15, sessions/29, sessions/30, sessions/31, terminal/14, terminal/15, terminal/16, sessions/32, app-rahmen/16, sessions/33, app-rahmen/17, sessions/34, app-rahmen/18, sessions/35, app-rahmen/19 |
| 31 | `feinschliff/25` | Abschluss-Review | resolved | 7/7 | 24, terminal/13, app-rahmen/15, sessions/29, sessions/30, sessions/31, terminal/14, terminal/15, terminal/16, sessions/32, app-rahmen/16, sessions/33, app-rahmen/17, sessions/34, app-rahmen/18, sessions/35, app-rahmen/19, 25, 26, 27, 28, 29, 30, terminal/17 | terminal/13, app-rahmen/15, sessions/29, sessions/30, sessions/31, terminal/14, terminal/15, terminal/16, sessions/32, app-rahmen/16, sessions/33, app-rahmen/17, sessions/34, app-rahmen/18, sessions/35, app-rahmen/19, terminal/17 |
| 32 | `nachlauf/01` | IPC weiter härten | resolved | 2/2 |  |  |
| 33 | `nachlauf/02` | Kleine Fehler aus der Review | resolved | 2/2 |  |  |
| 34 | `nachlauf/03` | macOS: Inhalt des Pakets, Entwicklung neben der installierten App | ready-for-human | 0/3 |  |  |
| 43 | `nachlauf/05` | `npm run screenshots` kopiert keine Bilder, wenn ein fremder Fall scheitert | needs-triage | 0/2 |  |  |

## Übrige Dateien

134 Dateien. Spezifikationen, Karten und Pläne nach `<bereich>/specs/`, `research/`, `prototype/` und `assets/` je altem Feature in einen Unterordner. Liste: `files.tsv`.

| Früher | Neu |
|---|---|
| `.scratch/session-app/map.md` | `.scratch/sessions/specs/session-app-map.md` |
| `.scratch/session-app/prototype/PROTOTYPE-fenster-layout.html` | `.scratch/sessions/prototype/session-app/PROTOTYPE-fenster-layout.html` |
| `.scratch/session-app/research/01-lokale-session-daten.md` | `.scratch/sessions/research/session-app/01-lokale-session-daten.md` |
| `.scratch/session-app/research/02-laufende-session-uebernehmen.md` | `.scratch/sessions/research/session-app/02-laufende-session-uebernehmen.md` |
| `.scratch/session-app/research/03-terminal-einbettung.md` | `.scratch/sessions/research/session-app/03-terminal-einbettung.md` |
| `.scratch/session-app/research/11-oberflaeche-als-terminal-app.md` | `.scratch/sessions/research/session-app/11-oberflaeche-als-terminal-app.md` |
| `.scratch/session-app/research/14-umbenennen.md` | `.scratch/sessions/research/session-app/14-umbenennen.md` |
| `.scratch/session-app/research/15-subagent-status.md` | `.scratch/sessions/research/session-app/15-subagent-status.md` |
| `.scratch/session-app/research/16-dauerhaft-anhaengen.md` | `.scratch/sessions/research/session-app/16-dauerhaft-anhaengen.md` |
| `.scratch/session-app/research/archivierte-sessions.md` | `.scratch/sessions/research/session-app/archivierte-sessions.md` |
| `.scratch/session-app/spec.md` | `.scratch/sessions/specs/session-app.md` |
| `.scratch/architektur/d0-diagnose-prompt.md` | `.scratch/technik/specs/architektur-d0-diagnose-prompt.md` |
| `.scratch/architektur/spec.md` | `.scratch/technik/specs/architektur.md` |
| `.scratch/windows-terminal/research.md` | `.scratch/terminal/specs/windows-terminal-research.md` |
| `.scratch/windows-terminal/spec.md` | `.scratch/terminal/specs/windows-terminal.md` |
| `.scratch/i18n/spec.md` | `.scratch/app-rahmen/specs/i18n.md` |
| `.scratch/feinschliff/abschluss.md` | `.scratch/technik/specs/feinschliff-abschluss.md` |
| `.scratch/feinschliff/pr7-beschreibung.md` | `.scratch/technik/specs/feinschliff-pr7-beschreibung.md` |
| `.scratch/feinschliff/review.md` | `.scratch/technik/specs/feinschliff-review.md` |
| `.scratch/feinschliff/spec.md` | `.scratch/technik/specs/feinschliff.md` |
| `.scratch/nachlauf/spec.md` | `.scratch/technik/specs/nachlauf.md` |
| `.scratch/html-vorschau/plan.md` | `.scratch/dateien/specs/html-vorschau-plan.md` |
| `.scratch/html-vorschau/spec.md` | `.scratch/dateien/specs/html-vorschau.md` |
| `.scratch/herkunft/spec.md` | `.scratch/sessions/specs/herkunft.md` |
| `.scratch/markdown-breite/spec.md` | `.scratch/dateien/specs/markdown-breite.md` |
| `.scratch/git-branch/spec.md` | `.scratch/integrationen/specs/git-branch.md` |
| `.scratch/ai-workflow/map.md` | `.scratch/workflow-board/specs/ai-workflow-map.md` |
| `.scratch/ai-workflow/prototype/README.md` | `.scratch/workflow-board/prototype/ai-workflow/README.md` |
| `.scratch/ai-workflow/prototype/clickdummy.html` | `.scratch/workflow-board/prototype/ai-workflow/clickdummy.html` |
| `.scratch/ai-workflow/spec.md` | `.scratch/workflow-board/specs/ai-workflow.md` |
| `…/assets/…` (104 Dateien) | `<bereich>/assets/<altes-feature>/…` |
