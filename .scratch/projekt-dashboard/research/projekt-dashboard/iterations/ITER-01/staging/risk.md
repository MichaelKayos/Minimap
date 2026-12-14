---
id: STG-ITER-01-risk
type: staging
title: "Staging ITER-01: risk"
status: complete
agent: risk
iteration: ITER-01
attempt: 1
tags: []
---

# Staging ITER-01: risk

## Scope covered
- Questions: Q-risk-01, Q-risk-02, Q-risk-03, Q-risk-04, Q-risk-05, S03, S04, S05, S07, S09 (S01, S02, S06, S08 über Q-risk-05, Q-risk-01, Q-risk-03 und Q-risk-04 abgedeckt)
- Queries:
  - Q-risk-02 | repo | docs/adr/0016-git-nur-fuer-worktrees.md, docs/adr/0017-git-status-in-der-statusleiste.md, PRODUCT.md (ganz gelesen) | 2026-12-14 | read 3, relevant 3 | answered
  - Q-risk-02 | repo | grep "Q129\|Rückkehrübersicht" in .scratch, docs; .scratch/agent-inbox/issues/46-*.md; git merge-base --is-ancestor 5cae36932 HEAD | 2026-12-14 | read 3, relevant 2 | answered
  - Q-risk-03 | repo | src/shared/sessions/listed-activity.ts, src/shared/sessions/poll-interval.ts, src/main/sessions/deviation-log.ts | 2026-12-14 | read 3, relevant 3 | answered
  - Q-risk-03 | repo | .scratch/sessions/issues/34, 43, 57, 58, 62 (Status-Tickets) | 2026-12-14 | read 5, relevant 3 | answered
  - Q-risk-03 | repo | .scratch/app-rahmen/issues/20-startseite-ueberarbeitet.md, src/main/sessions/session-list.ts (overviewOf), src/main/sessions/sessions.ts (overviewsOf) | 2026-12-14 | read 3, relevant 2 | answered
  - Q-risk-01 | repo | src/main/ports/app-data.ts, src/shared/recent-items.ts, src/main/environment/recent-environments.ts, src/main/environment/recent-items.ts, src/main/ports/agent-session-data.ts | 2026-12-14 | read 5, relevant 4 | answered
  - Q-risk-01 | web | "Claude Code local transcripts ~/.claude/projects cleanupPeriodDays data usage docs"; Abruf code.claude.com/docs/en/claude-directory | 2026-12-14 | read 1, relevant 1 | answered
  - Q-risk-01 | web | "VS Code welcome page hide recent folders privacy screen sharing issue"; Abruf gitlab.com/inkscape/inbox/-/issues/4395 | 2026-12-14 | read 1, relevant 1 | answered
  - Q-risk-05 | web | "git core.fsmonitor arbitrary command execution git status untrusted repository"; Abrufe access.redhat.com CVE-2025-41390, sonarsource.com securing-developer-tools-git-integrations, raw.githubusercontent.com git/git Documentation/config/core.adoc (git-scm.com/docs/git-config abgeschnitten) | 2026-12-14 | read 4, relevant 3 | answered
  - Q-risk-05 | repo | grep "fsmonitor\|safe.directory\|core.hooksPath\|GIT_CONFIG" in src; grep "fsmonitor" in src tests fixtures docs; src/main/adapters/git-cli/git-cli.ts | 2026-12-14 | read 2, relevant 2 | answered
  - Q-risk-05 | repo | src/main/workflow/watch.ts, src/main/ports/file-watcher.ts, grep "RECENT_FOLDERS\|MAX_FOLDERS" | 2026-12-14 | read 3, relevant 2 | answered
  - Q-risk-05 | repo | grep "v-html" in src/renderer; tests/lint/v-html-abgesichert.test.ts (Name); src/shared/path-containment.ts | 2026-12-14 | read 2, relevant 2 | answered
  - Q-risk-04 | web | "GitHub home dashboard feed redesign community discussion feedback users disable"; Abruf blog.github.com changelog 2025-09-24 | 2026-12-14 | read 1, relevant 1 | answered
  - Q-risk-04 | web | "nngroup dashboards preattentive glanceable stale data trust" (nur Treffer, keine Quelle gelesen; kein Beleg übernommen) | 2026-12-14 | read 0, relevant 0 | no result
  - Q-risk-04 | repo | src/renderer/src/frame/pages.ts, docs/howto/ansicht-im-hauptbereich.md | 2026-12-14 | read 2, relevant 2 | answered
  - S04, S07 | repo | package.json (dependencies) | 2026-12-14 | read 1, relevant 1 | answered
  - S05 | repo | grep -i "datenschutz\|dsgvo\|gdpr\|privacy" in README.md PRODUCT.md GLOSSARY.md docs | 2026-12-14 | read 0, relevant 0 | no result
  - S03 | repo | PRODUCT.md (Platform), keine Suche nach macOS-Ordnerberechtigungen in der Doku von Apple | 2026-12-14 | read 1, relevant 0 | budget spent
- Sources read: Repository at 1686c0eb (ADR 0016, ADR 0017, PRODUCT.md, GLOSSARY.md, Session-, Git-, Workflow-, Environment- und App-Daten-Code, Tickets sessions/34, 43, 57, 58, 62, app-rahmen/20, agent-inbox/46, agent-inbox-v2 spec, howto ansicht-im-hauptbereich, package.json); code.claude.com/docs/en/claude-directory; git Documentation/config/core.adoc; Red Hat CVE-2025-41390; Sonar-Blog 2022; Inkscape-Issue 4395; GitHub-Changelog 2025-09-24.
- Negative results: kein Treffer für fsmonitor/safe.directory-Override in src, tests, fixtures, docs (1686c0eb, 2026-12-14); keine Datenschutz- oder Compliance-Doku in README.md, PRODUCT.md, GLOSSARY.md, docs/ (1686c0eb, 2026-12-14); keine gelesene Quelle zu Datenfrische und Vertrauen in Dashboards (nur Suchtreffer); keine Quelle zu macOS-Ordnerberechtigungen (TCC) beim Lesen vieler Ordner gelesen.
- Stop: answered, etwa 6 Websuchen, 26 Quellen gelesen (19 im Repository, 7 im Web), etwa 35 Minuten

## Findings

### RISK-F01 Eine Zeit „zuletzt gesehen“ je Ordner fügt kaum neue Daten hinzu
- kind: risk
- statement: [inference] Eine lokal gespeicherte Zeit „zuletzt gesehen“ je Ordner ist ein kleiner Zusatz zu dem, was Minimap schon speichert: `environments.json` hält je Ordner Pfad und `openedAt`, `recent-items.json` je Ordner bis zu 20 geöffnete Sessions, Tickets, Dateien, Chats und Aktionen mit Zeit; beides als JSON im Nutzerdatenordner der App. Das Datenschutzrisiko liegt darum weniger in der Zeit selbst als darin, dass sie beim Entfernen eines Ordners aus der Liste mitgehen muss und dass „gesehen“ sauber definiert ist (Fenster geöffnet oder Dashboard angesehen).
- evidence: RISK-E05, RISK-E06
- confidence: medium
- notes: answers: Q-risk-01, S02; assumption: A-09 neutral; likelihood: low (Basis: die Daten liegen schon in gleicher Art vor); impact: low (nur Zeitstempel, lokal, kein Versand); control: vorhanden `forgetEnvironment` in `src/main/environment/recent-environments.ts` entfernt den Eintrag eines Ordners; neu: die Zeit im selben Eintrag oder in derselben Datei führen, damit Entfernen sie mitlöscht, und nur Zeitstempel ohne Inhalt speichern.

### RISK-F02 Inhalte auf der Startseite sind bei geteiltem Bildschirm über alle Projekte sichtbar
- kind: risk
- statement: [inference] Die Startseite zeigt heute je Ordner Pfad, Zeit und den dringendsten Status. Bekäme die Übersicht über alle Projekte Tickettitel, letzte Nachrichten von Sessions oder Commit-Texte, stünden beim Start der App und bei jedem geteilten Bildschirm Inhalte aller Projekte zugleich da, auch solcher, die mit dem gerade gezeigten nichts zu tun haben. Ein Nutzer eines anderen Programms nennt zuletzt geöffnete Dateien auf einem Startbildschirm ausdrücklich ein Datenschutzproblem beim Teilen des Bildschirms.
- evidence: E-002, RISK-E15, RISK-E07
- confidence: medium
- notes: answers: Q-risk-01, S02, S06; assumption: A-05 neutral; likelihood: medium (Basis: Bildschirm teilen gehört zum Alltag von Teams, ein Beleg aus einem anderen Programm, kein Beleg von Minimap-Nutzern); impact: medium (Pfade, Kundennamen in Ordnern, Ticketinhalte; Transkripttext kann Geheimnisse enthalten, siehe RISK-F03); control: vorhanden nur „Aus der Liste entfernen“ je Karte (app-rahmen/20); neu: auf der Startseite nur Zähler und Statuswörter, Inhalte erst im Fenster des Ordners; optional die Übersicht einklappbar.

### RISK-F03 Text aus Transkripten kann Geheimnisse enthalten und verschwindet nach 30 Tagen
- kind: risk
- statement: [fact] Claude Code schreibt Transkripte als Klartext nach `~/.claude/projects/<project>/<session>.jsonl`, mit Dateiinhalten, Befehlsausgaben und eingefügtem Text; liest ein Werkzeug eine `.env`, steht der Wert im Transkript. Die Dateien löscht Claude Code nach `cleanupPeriodDays`, Vorgabe 30 Tage. [observation] Minimap liest schon heute `lastMessage` und `recentMessages` aus Transkripten für die Kacheln. [inference] Eine Zusammenfassung „was ist passiert“ aus Transkripten zeigt darum möglicherweise Geheimnisse an einer neuen, prominenteren Stelle, und für Abwesenheiten über die Aufbewahrungsfrist hinaus ist sie unvollständig, ohne dass das sichtbar wäre.
- evidence: RISK-E08, RISK-E07
- confidence: medium
- notes: answers: Q-risk-01, Q-risk-03, S02; assumption: A-09 contradicts; likelihood: medium (Basis: Transkripte enthalten nach Doku regelmäßig Werkzeugausgaben); impact: medium (Geheimnis sichtbar auf dem Bildschirm, nicht versandt); control: vorhanden die Kachel zeigt nur die letzte Nachricht im Fenster des Ordners; neu: das Dashboard nennt Ereignisse (Status, Ticket, Commit, Datei) statt Transkripttext und sagt, wenn ältere Daten fehlen. Die Doku-Quelle ist wegen einer an Agenten gerichteten Kopfzeile als low eingestuft; die Aussage über Minimap stützt der Code.

### RISK-F04 Alle vorgeschlagenen Module lassen sich ohne Hooks, Konfigurationsänderung und Modellaufruf bauen
- kind: risk
- statement: [inference] Was das Dashboard nach dem Item zeigen soll, liest Minimap heute schon ohne Eingriff in Claude Code: Status aus `claude agents --json` (Abfrage, keine Hooks), Board und Tickets aus Dateien, Zustand des Checkouts aus `git status` (ADR 0017), Worktrees mit ihren Commits aus der Liste von ADR 0016, Rückkehrübersicht der Inbox deterministisch ohne KI (Q129; agent-inbox/46 in der Prüfspalte, Commit 5cae36932 ist Vorfahr von HEAD, also implemented-unreleased, Stand 2026-12-14). Keines der Module braucht einen zweiten Prozess, der in eine Session schreibt. Das Risiko für die Grundsätze „zurückhaltend“ und „vorsichtig mit laufender Arbeit“ ist darum gering, solange das Dashboard nur liest und Aktionen über die vorhandenen Wege (`nextAccess`) startet.
- evidence: E-001, E-006, E-008, RISK-E01, RISK-E02, RISK-E18
- confidence: medium
- notes: answers: Q-risk-02; assumption: A-04 supports; likelihood: low (Basis: alle Datenquellen vorhanden); impact: high (Bruch eines Produktgrundsatzes, falls doch); control: vorhanden Regel „nie zwei Prozesse in eine Session“ mit `nextAccess` in `src/shared/sessions/session-access.ts`; neu: Dashboard nur lesend, Sprünge statt eigener Aktionen.

### RISK-F05 „Letzte Commits“ und Git auf der Startseite überschreiten die entschiedene Git-Grenze
- kind: risk
- statement: [observation] ADR 0016 erlaubt `git log` nur für die Ansicht eines Worktrees (`<basis>..<branch>`), ADR 0017 nur `git status` „je Fenster“ „im Ordner der Umgebung“; beide sagen: neue Git-Befehle für einen neuen Zweck brauchen ein neues ADR. [inference] Ein Modul „zuletzt geändert: Commits“ im Hauptcheckout braucht `git log` auf dem ausgecheckten Branch, und eine Startseite mit Git-Zustand je Ordner bräuchte `git status` in Ordnern ohne offenes Fenster; beides liegt außerhalb der heutigen Listen und braucht eine Entscheidung, bevor es gebaut wird.
- evidence: RISK-E01, E-008
- confidence: high
- notes: answers: Q-risk-02, Q-risk-05; assumption: A-04 contradicts; assumption: A-07 contradicts; likelihood: high (Basis: das Item nennt Commits ausdrücklich); impact: medium (Produktgrenze, kein Datenverlust; `log` liest nur); control: vorhanden die ADR-Pflicht; neu: ein ADR für `git log --no-show-signature --no-color` mit Grenze, oder Commits nur aus Worktrees zeigen.

### RISK-F06 Das Dashboard braucht keine KI; eine Zusammenfassung per Modell wäre eine neue Entscheidung
- kind: risk
- statement: [inference] Wie im Item beschrieben nutzt das Dashboard keine KI. Die Versuchung liegt bei „was hat sich getan“: Eine Zusammenfassung per Modell schickte Transkripttext (mit möglichen Geheimnissen, RISK-F03) an einen Modellanbieter, kostete Token, die Minimap in Version 1 nicht anzeigt, und widerspräche dem Vorbild Q129 „deterministisch ohne KI“. Das Agent SDK ist schon eine Abhängigkeit, ein Modellaufruf wäre also technisch nah.
- evidence: E-001, E-006, E-007, RISK-E21, RISK-E08
- confidence: medium
- notes: answers: Q-risk-02, S07; likelihood: low (Basis: kein Vorschlag im Item, aber das SDK liegt bereit); impact: high (Daten an Dritte, Kosten ohne Anzeige, Bruch von Q129); control: vorhanden Q129 als Präzedenz; neu: im Spec festhalten „ohne Modellaufruf“, eine KI-Zusammenfassung nur mit eigener Entscheidung, Kostenanzeige und Zustimmung.

### RISK-F07 Der Status hat bekannte Lücken, die eine Übersicht als „nichts braucht dich“ zeigen könnte
- kind: risk
- statement: [observation] Der Status kommt aus `claude agents --json`, mit Fokus alle 2 s, ohne Fokus nach 30 s Ruhe alle 10 s. Ohne `--all` fehlen mit `claude stop` gestoppte Sessions; `stopped`, `failed` und unbekannte Zustände bekommen keinen Status; `idle` wird erst nach 5 s am Stück *frei*; der Zustand eines vom Supervisor gestoppten Hintergrund-Jobs und `input needed` sind nur mit erfundenen Einträgen getestet; Abweichungen von Claude Code zählt ein eigenes Protokoll. Die Startseite kennt je Ordner nur den dringendsten Status, nicht die Zahl. [inference] Ein Dashboard ganz oben, das „nichts braucht dich“ sagt, wiegt schwerer als eine fehlende Kachel im Raster: Wer ihm glaubt, sieht nicht mehr nach. Fehlender Status darf darum nie als Entwarnung erscheinen.
- evidence: RISK-E02, RISK-E03, RISK-E04, E-002
- confidence: high
- notes: answers: Q-risk-03, S06, S09; assumption: A-08 neutral; likelihood: medium (Basis: dokumentierte Lücken in sessions/43, ungetestete Zustände); impact: high (verpasste wartende Session ist genau das Problem, das das Dashboard lösen soll); control: vorhanden „Status unbekannt“ mit eigenem Rang (`unknownRank`, sessions/58) und die Regel aus ADR 0017 „Ein Fehler wird nie als ‚sauber‘ gezeigt“; neu: dieselbe Regel für das Dashboard („Status unbekannt“ zählt sichtbar, keine leere Entwarnung), Zeit des letzten Stands nennen.

### RISK-F08 „Seit deinem letzten Besuch“ ist aus Dateien nur teilweise verlässlich
- kind: risk
- statement: [inference] Die Quellen für „was hat sich geändert“ haben je eigene Lücken: Transkripte verschwinden nach der Aufbewahrungsfrist (RISK-F03); `git status` nennt eine Änderung nur, bis sie committet ist, danach braucht es `diff` oder `log` (ADR 0016 beschreibt genau diese Lücke für Tickets im Worktree); Tickets ändern Agenten und Menschen auch außerhalb der App, eine Änderungszeit der Datei sagt nicht, was sich änderte; Worktrees werden nach dem Merge aufgeräumt. Eine Liste „neu seit …“, die still Einträge auslässt, untergräbt das Vertrauen mehr als keine Liste.
- evidence: RISK-E01, RISK-E08, E-001
- confidence: medium
- notes: answers: Q-risk-03, Q-risk-01; assumption: A-09 contradicts; likelihood: medium (Basis: jede Quelle hat eine dokumentierte Lücke); impact: medium (falsches Bild nach der Rückkehr, kein Datenverlust); control: neu: nur zeigen, was aus einer Quelle sicher folgt (Statuswechsel, Ticket in Prüfspalte, Commits im Worktree), Grenzen benennen; eine Spike-Messung gegen echte Ordner.

### RISK-F09 Dieselbe Zahl in mehreren Ansichten driftet auseinander
- kind: risk
- statement: [observation] Minimap hatte schon einmal verschiedene Reihenfolgen für „Status unbekannt“ in Raster, Umschalter und Board, bis sessions/58 den Rang an eine Stelle in `src/shared/session.ts` legte; die Startseite rechnet ihre Übersicht über `overviewOf` getrennt vom Raster. [inference] Ein Dashboard mit eigenen Zählern für „braucht dich“, „läuft“ und Tickets in Nachprüfen wäre eine weitere Stelle, an der Zahlen von Seitenleiste, Raster, Board und Startseite abweichen können; abweichende Zahlen zwischen zwei Ansichten sind der sichtbarste Vertrauensbruch.
- evidence: RISK-E19, E-002, E-003
- confidence: medium
- notes: answers: Q-risk-03, Q-risk-04; assumption: A-06 neutral; likelihood: medium (Basis: ein früherer Fall im Repository); impact: medium; control: vorhanden reine Funktionen in `src/shared/` und fallow-Prüfung auf Duplikate; neu: Dashboard liest dieselben Zähler wie Seitenleiste und Raster, keine eigene Zählung.

### RISK-F10 Ein erzwungener Startbildschirm kann den häufigsten Weg verlangsamen und abgelehnt werden
- kind: risk
- statement: [fact] GitHub testete 2025 eine neue Startseite mit einer kurzen, anpassbaren Liste von Pull Requests und Issues und beendete den Test einen Monat später mit der Rückkehr zum bisherigen Feed. [observation] In Minimap führt „Zurück“ einer Seite heute ins Raster; das Raster ist die Vorgabe des Hauptbereichs, und die Inbox hat entschieden: „Rückkehr stellt Ansicht wieder her. Direktziele haben Vorrang“ (Q40). [inference] Wird das Dashboard die erste Ansicht eines Ordners, ändert sich der Ankerpunkt von Zurück und Vor, und der häufigste Weg (Ordner öffnen, an der wartenden Session weitermachen) bekommt einen Schritt mehr, wenn das Dashboard nicht selbst dorthin führt.
- evidence: RISK-E16, RISK-E17, E-004, E-006
- confidence: low
- notes: answers: Q-risk-04, S08; assumption: A-03 contradicts; likelihood: unknown (Basis: keine Nutzerdaten, nur ein fremder Präzedenzfall); impact: medium (Weg zur Arbeit langsamer, Dashboard wird übersprungen); control: vorhanden Q40-Regel in der Inbox und das Ansichtsregister mit Zurück/Vor in `src/renderer/src/frame/pages.ts`; neu: letzte Ansicht wiederherstellen, Direktziele (Benachrichtigung, Suche, „nächste, die dich braucht“) umgehen das Dashboard, ein Klick zur wartenden Session.

### RISK-F11 Mehr Ansichten heißen mehr Pflege
- kind: risk
- statement: [inference] Jede Kachel des Dashboards spiegelt ein Modul mit eigenem Lebenszyklus (Sessions, Board, Worktrees, Inbox); ändert eines seine Wörter, Ränge oder Daten, muss das Dashboard mitziehen. Die Seitenregistrierung kostet nach dem Rezept 3 Pflichtdateien plus Texte und Auslöser; der laufende Aufwand liegt in der Abstimmung mit den Quellmodulen.
- evidence: RISK-E17, RISK-E19
- confidence: low
- notes: answers: Q-risk-04; assumption: A-06 neutral; likelihood: medium; impact: low; control: vorhanden `max-lines`, fallow (Duplikate, Grenzen); neu: das Dashboard nur aus vorhandenen Abfragen und Komponenten zusammensetzen.

### RISK-F12 Board- und Git-Daten für alle Ordner auf der Startseite vervielfachen Wächter und Git-Prozesse
- kind: risk
- statement: [observation] Je Fenster beobachtet Minimap den Ticketordner der Umgebung, denselben Ordner in jedem aktiven Worktree, die Workflow-Konfiguration und die Vorlagen; `git status` läuft je Fenster im Takt von 2 bis 8 s mit 10 s Zeitlimit. Die Liste der zuletzt geöffneten Ordner in `environments.json` hat im gelesenen Code keine Obergrenze (`rememberEnvironment` setzt vorn ein, ohne zu kürzen), und die Startseite berechnet schon heute für jeden Eintrag die Session-Übersicht. [inference] Board-Fortschritt und Git-Zustand je Ordner auf der Startseite, mit Wächtern oder Abfragen für jeden Ordner, wüchsen mit der Länge dieser Liste; die Abfrage-Logik nennt Prozesse unter Windows ausdrücklich teuer.
- evidence: RISK-E14, RISK-E05, RISK-E03, E-008
- confidence: medium
- notes: answers: Q-risk-05, S09; assumption: A-07 contradicts; likelihood: medium (Basis: Liste ohne sichtbare Grenze, Kosten je Ordner bekannt); impact: medium (Start langsamer, CPU und Dateihandles, besonders unter Windows); control: vorhanden `follow` mit Zusammenfassen, Takt und Zeitlimit (ADR 0017); neu: Startseite liest Board-Daten einmal beim Anzeigen ohne Wächter, nur für die sichtbaren Karten, kein Git für geschlossene Ordner.

### RISK-F13 Git in vielen Ordnern automatisch auszuführen öffnet den bekannten fsmonitor-Weg weiter
- kind: risk
- statement: [fact] Steht in `core.fsmonitor` kein Wahrheitswert, ist es der Pfad eines Hook-Befehls, den Git ausführt; die meisten Befehle, darunter `git status` und `git diff`, rufen ihn auf. Werkzeuge, die Git automatisch in fremden Repositories liefen, bekamen deshalb Sicherheitslücken (VS Code vor 1.63.1, JetBrains vor 2021.3.1, TruffleHog in CVE-2025-41390 mit einem per tar, cp oder rsync kopierten Repository). [observation] Minimap startet `git --no-optional-locks status …` ohne `-c core.fsmonitor=false`; im Repository steht kein solcher Override. [inference] Heute betrifft das nur Ordner, die der Nutzer öffnet. Eine Startseite, die Git-Zustand für alle zuletzt geöffneten Ordner beim Start der App abfragt, führte Git ohne Zutun in jedem davon aus, auch in einem aus einem Archiv entpackten.
- evidence: RISK-E11, RISK-E12, RISK-E13, RISK-E09, RISK-E10
- confidence: high
- notes: answers: Q-risk-05, S01; likelihood: low (Basis: braucht ein Repository mit präparierter `.git/config`, ein Klon überträgt sie nicht); impact: high (beliebige Ausführung von Code als Nutzer); control: vorhanden nur der Port `GitCli` als einzige Stelle für Git-Aufrufe; neu: `-c core.fsmonitor=false` an jeden Aufruf (unabhängig vom Dashboard sinnvoll), kein Git für Ordner ohne offenes Fenster.

### RISK-F14 Lesen fremder Ordner ist heute an die Liste im Hauptprozess gebunden
- kind: risk
- statement: [observation] Die Oberfläche darf nur Umgebungen ohne Dialog öffnen, die in der Liste des Hauptprozesses stehen (`isRecentEnvironment`); Pfade werden beim Öffnen per `realpath` aufgelöst gespeichert; `containsPath` ist die Sicherheitsprüfung für Pfade; Text von Agenten gilt im Code als „nicht vertrauenswürdig“, und eine Lint-Regel prüft jede Verwendung von `v-html`. [inference] Eine Übersicht über alle Ordner bleibt sicher, wenn sie dieselbe Grenze nutzt: Pfade nur aus der Liste im Hauptprozess, nie aus der Oberfläche, und Tickettitel, Commit-Texte und Nachrichten als Text, nicht als HTML.
- evidence: RISK-E05, RISK-E07, RISK-E20
- confidence: medium
- notes: answers: Q-risk-05, S01, S03; likelihood: low (Basis: Kontrollen vorhanden); impact: medium (Lesen außerhalb der Liste, Skript im Renderer); control: vorhanden `isRecentEnvironment` in `src/main/environment/recent-environments.ts`, `containsPath` in `src/shared/path-containment.ts`, `tests/lint/v-html-abgesichert.test.ts`; neu: die IPC-Route der Übersicht nimmt keine Pfade an, nur die Liste.

### RISK-F15 Keine neue Abhängigkeit nötig
- kind: dependency
- statement: [inference] Alle Datenquellen und Werkzeuge des Dashboards sind schon im Projekt: chokidar 6.0.0 für Wächter, `git` aus dem PATH hinter `GitCli`, Valibot für gespeicherte Daten. Das Dashboard bringt nach dem Stand des Items kein neues Paket, keinen Dienst und kein Modell mit.
- evidence: RISK-E21, RISK-E01
- confidence: medium
- notes: answers: S04; likelihood: low; impact: low; control: vorhanden Abhängigkeitsprüfung in `npm run check`; neu: keine.

### RISK-F16 Berechtigungen: keine neuen Rollen, macOS-Ordnerzugriff offen
- kind: risk
- statement: [unknown] Das Dashboard braucht keine Konten, Rollen oder Netzwerkrechte; alles bleibt lokal. Ob das Lesen vieler Projektordner beim Start der App unter macOS Systemabfragen für geschützte Orte (etwa Dokumente oder Schreibtisch) auslöst, wenn die App diese Ordner ohne offenes Fenster liest, ist nicht untersucht.
- evidence: none
- confidence: unknown
- notes: answers: S03; searched: PRODUCT.md (Platform) und Repository nach Berechtigungen, keine Doku von Apple gelesen, 2026-12-14, no relevant result; likelihood: unknown; impact: low bis medium (unerwarteter Systemdialog beim Start widerspricht „ruhig“); control: neu: Test unter macOS mit Ordnern in geschützten Orten.

### RISK-F17 Compliance: keine Doku im Projekt, keine Regelung geprüft
- kind: risk
- statement: [observation] Das Repository hat keine Datenschutz- oder Compliance-Doku, an der sich ein Dashboard messen ließe; das Dashboard versendet nach dem Stand des Items nichts. Welche Regelungen für lokal gespeicherte Zeitstempel und angezeigte Projektinhalte gelten (etwa auf Firmenrechnern eines Teams), ist nicht untersucht und steht unter „Open questions“; kein Regelungstext gelesen.
- evidence: RISK-E22
- confidence: medium
- notes: answers: S05; likelihood: unknown (Basis: keine Regelung geprüft); impact: unknown; control: neu: falls eine KI-Zusammenfassung oder Teamfunktionen kommen, eigene Prüfung.

## Evidence candidates

### RISK-E01
- title: ADR 0016: Minimap führt git aus, nur für Worktrees
- source_url: repo:docs/adr/0016-git-nur-fuer-worktrees.md@1686c0eb
- source_type: internal-doc
- publisher: Minimap
- published: 2026-12-14
- retrieved: 2026-12-14
- evidence_class: verified-fact
- origin_key: repo:docs/adr/0016-git-nur-fuer-worktrees.md@1686c0eb
- duplicate_of: none
- confidence: high
- status: current
- iteration: ITER-01
- observed: „Neue Git-Befehle für einen neuen Zweck brauchen ein neues ADR.“ `log` nur für die „Ansicht eines Worktrees“ mit `<basis>..<branch>`; „`status` nennt eine Änderung nur, bis sie committet ist“. Entschieden am 10. Dezember 2026.
- interpretation: Die Liste der erlaubten Git-Befehle ist eng; ein Commit-Verlauf des Hauptcheckouts ist nicht darin.
- limitations: Entscheidungsdokument, nicht Code; ob der Port nur diese Befehle bietet, nur stichprobenhaft am Adapter geprüft.

### RISK-E02
- title: listed-activity.ts: Status aus claude agents --json
- source_url: repo:src/shared/sessions/listed-activity.ts@1686c0eb
- source_type: source-code
- publisher: Minimap
- published: 2026-12-14
- retrieved: 2026-12-14
- evidence_class: verified-fact
- origin_key: repo:src/shared/sessions/listed-activity.ts@1686c0eb
- duplicate_of: none
- confidence: high
- status: current
- iteration: ITER-01
- observed: `FREE_AFTER_MS = 5_000`; Kommentar: „`stopped` und `failed` bleiben ohne Status.“; `waiting` und `blocked` werden *braucht dich*.
- interpretation: Status hängt an der CLI-Ausgabe; einige Zustände bleiben ohne Status.
- limitations: Nur der reine Teil; das Abfragen steht in `src/main/sessions/activity.ts`, nur auszugsweise gelesen.

### RISK-E03
- title: poll-interval.ts: Takt der Statusabfrage
- source_url: repo:src/shared/sessions/poll-interval.ts@1686c0eb
- source_type: source-code
- publisher: Minimap
- published: 2026-12-14
- retrieved: 2026-12-14
- evidence_class: verified-fact
- origin_key: repo:src/shared/sessions/poll-interval.ts@1686c0eb
- duplicate_of: none
- confidence: high
- status: current
- iteration: ITER-01
- observed: `ACTIVE_POLL_MS = 2_000`, `QUIET_POLL_MS = 10_000`, `QUIET_AFTER_MS = 30_000`; „Fünf Mal so selten spart Prozesse (unter Windows teuer)“.
- interpretation: Der Status kann bis zu 10 s alt sein; Prozesse sind unter Windows ein bekannter Kostenfaktor.
- limitations: Ereignisse aus Transkripten beschleunigen die Abfrage; tatsächliche Verzögerung nicht gemessen.

### RISK-E04
- title: sessions/43: Status aus state und waitingFor
- source_url: repo:.scratch/sessions/issues/43-status-aus-state-und-waitingfor.md@1686c0eb
- source_type: issue-tracker
- publisher: Minimap
- published: 2026-12-14
- retrieved: 2026-12-14
- evidence_class: verified-fact
- origin_key: repo:.scratch/sessions/issues/43-status-aus-state-und-waitingfor.md@1686c0eb
- duplicate_of: none
- confidence: high
- status: current
- iteration: ITER-01
- observed: „Darum erscheinen mit `claude stop` gestoppte Sessions (`state: stopped`) weiter nicht.“ „Nicht beobachtet: eine Session, die der Supervisor nach langer Zeit ohne Zuschauer stoppt … und `input needed`. Beides folgt der Tabelle, ist aber nur durch Tests mit erfundenen Einträgen gedeckt.“
- interpretation: Bekannte Lücken der Statuserkennung, vom Projekt selbst dokumentiert.
- limitations: Ticket in der Prüfspalte (stage verify); beobachtet mit Claude Code 2.1.337.

### RISK-E05
- title: recent-environments.ts: Liste der zuletzt geöffneten Ordner
- source_url: repo:src/main/environment/recent-environments.ts@1686c0eb
- source_type: source-code
- publisher: Minimap
- published: 2026-12-14
- retrieved: 2026-12-14
- evidence_class: verified-fact
- origin_key: repo:src/main/environment/recent-environments.ts@1686c0eb
- duplicate_of: none
- confidence: high
- status: current
- iteration: ITER-01
- observed: Gespeichert je Eintrag `{ path, openedAt }`; `rememberEnvironment` setzt den Eintrag vorn ein, ohne die Liste zu kürzen; `isRecentEnvironment`: „Die Oberfläche darf nur solche Umgebungen öffnen, ohne Dialog.“; `forgetEnvironment` entfernt einen Eintrag.
- interpretation: Eine Zeit je Ordner liegt schon vor; die Liste hat im gelesenen Code keine Obergrenze; die Grenze für Pfade aus der Oberfläche besteht.
- limitations: Eine Kürzung an anderer Stelle (Aufrufer) nicht gesucht über `rememberEnvironment` hinaus.

### RISK-E06
- title: app-data.ts und recent-items: Dateien der App im Nutzerdatenordner
- source_url: repo:src/main/ports/app-data.ts@1686c0eb
- source_type: source-code
- publisher: Minimap
- published: 2026-12-14
- retrieved: 2026-12-14
- evidence_class: verified-fact
- origin_key: repo:src/main/ports/app-data.ts@1686c0eb
- duplicate_of: none
- confidence: high
- status: current
- iteration: ITER-01
- observed: „Die Dateien der App im Nutzerdatenordner (nicht die von Claude Code)“, u. a. `environments.json`, `recent-items.json`; „Jede Datei ist ein JSON-Objekt“. Dazu `src/shared/recent-items.ts`: Arten session, ticket, feature, file, chat, action, `RECENT_PER_KIND = 20`, mit `openedAt`; `src/main/environment/recent-items.ts`: `RECENT_FOLDERS = 50`.
- interpretation: Minimap speichert schon Nutzungsspuren je Ordner lokal als JSON.
- limitations: Verschlüsselung und Dateirechte des Nutzerdatenordners nicht geprüft.

### RISK-E07
- title: agent-session-data.ts: TranscriptSummary
- source_url: repo:src/main/ports/agent-session-data.ts@1686c0eb
- source_type: source-code
- publisher: Minimap
- published: 2026-12-14
- retrieved: 2026-12-14
- evidence_class: verified-fact
- origin_key: repo:src/main/ports/agent-session-data.ts@1686c0eb
- duplicate_of: none
- confidence: high
- status: current
- iteration: ITER-01
- observed: `TranscriptSummary` mit `lastMessage` und `recentMessages` („Die letzten Nachrichten, die älteste zuerst“); an `SubagentMeta.name`: „Der Text stammt vom Model und ist nicht vertrauenswürdig.“
- interpretation: Minimap liest Transkripttext schon heute und behandelt Modelltext als nicht vertrauenswürdig.
- limitations: Wo genau `recentMessages` angezeigt werden, nicht verfolgt.

### RISK-E08
- title: Claude Code Docs: Explore the .claude directory (Application data, Plaintext storage)
- source_url: https://code.claude.com/docs/en/claude-directory
- source_type: first-party-docs
- publisher: Anthropic
- published: unknown
- retrieved: 2026-12-14
- evidence_class: verified-fact
- origin_key: https://code.claude.com/docs/en/claude-directory
- duplicate_of: none
- confidence: low
- status: current
- iteration: ITER-01
- observed: „These files are plaintext. Anything that passes through a tool is written to a transcript on disk: file contents, command output, pasted text.“ „The default is 30 days and the minimum is 1“ (cleanupPeriodDays). „If a tool reads a `.env` file or a command prints a credential, that value is written to `projects/<project>/<session>.jsonl`.“
- interpretation: Transkripte enthalten möglicherweise Geheimnisse und verschwinden nach 30 Tagen.
- limitations: Die Seite beginnt mit einem Block „agent: instructions“, der Agenten auf eine Such-API lenkt; nach der Regel des Briefs als Injektionsversuch geführt und darum low; die zitierten Aussagen lesen sich als echte Doku. Version der Doku nicht angegeben.

### RISK-E09
- title: git-cli.ts: Argumente von git status
- source_url: repo:src/main/adapters/git-cli/git-cli.ts@1686c0eb
- source_type: source-code
- publisher: Minimap
- published: 2026-12-14
- retrieved: 2026-12-14
- evidence_class: verified-fact
- origin_key: repo:src/main/adapters/git-cli/git-cli.ts@1686c0eb
- duplicate_of: none
- confidence: high
- status: current
- iteration: ITER-01
- observed: Zeile 21: `const STATUS_ARGS = ['--no-optional-locks', 'status', '--porcelain=v2', '--branch', '-z'] as const`
- interpretation: Kein `-c core.fsmonitor=false` beim Status.
- limitations: Nur dieser Aufruf gelesen; andere `-c`-Optionen pro Befehl (z. B. `core.longpaths`) existieren.

### RISK-E10
- title: Suche nach fsmonitor-Override im Repository
- source_url: repo:src@1686c0eb
- source_type: source-code
- publisher: Minimap
- published: 2026-12-14
- retrieved: 2026-12-14
- evidence_class: research-observation
- origin_key: repo:src@1686c0eb
- duplicate_of: none
- confidence: medium
- status: current
- iteration: ITER-01
- observed: `grep -rn "fsmonitor\|safe.directory\|core.hooksPath\|GIT_CONFIG" src --include=*.ts`: ein Treffer, nur ein Kommentar zu `safe.directory` in `src/shared/git/git-availability.ts:37`; `grep -rn "fsmonitor" src tests fixtures docs`: 0 Treffer; Commit 1686c0eb, 2026-12-14.
- interpretation: Minimap schaltet fsmonitor bei keinem Git-Aufruf ab.
- limitations: Umgebungsvariablen beim Start von Git (`HostPlatform.runGit`) nicht gelesen; ein Override über `GIT_CONFIG_*` dort ist durch die Suche nach `GIT_CONFIG` mit abgedeckt.

### RISK-E11
- title: Git-Dokumentation core.fsmonitor
- source_url: https://raw.githubusercontent.com/git/git/master/Documentation/config/core.adoc
- source_type: first-party-docs
- publisher: Git project
- published: unknown
- retrieved: 2026-12-14
- evidence_class: verified-fact
- origin_key: https://github.com/git/git/blob/master/Documentation/config/core.adoc
- duplicate_of: none
- confidence: high
- status: current
- iteration: ITER-01
- observed: „If set to true, enable the built-in file system monitor daemon for this working directory“; „Otherwise, this variable contains the pathname of the "fsmonitor" hook command.“
- interpretation: Ein Wert in der Repository-Konfiguration kann einen Befehl benennen, den Git ausführt.
- limitations: master-Stand, nicht die bei Nutzern installierte Version; welche Befehle ihn aufrufen, sagt diese Stelle nicht (dazu RISK-E12).

### RISK-E12
- title: Sonar: Securing Developer Tools: Git Integrations
- source_url: https://sonarsource.com/blog/securing-developer-tools-git-integrations
- source_type: research-publication
- publisher: Sonar
- published: 2022-03-15
- retrieved: 2026-12-14
- evidence_class: verified-fact
- origin_key: https://sonarsource.com/blog/securing-developer-tools-git-integrations
- duplicate_of: none
- confidence: medium
- status: current
- iteration: ITER-01
- observed: „Most Git commands will invoke the command specified in `core.fsmonitor`“, Beispiele „git status and git diff“; betroffen u. a. „Microsoft Visual Studio Code < 1.63.1 (CVE-2021-43891)“, JetBrains vor 2021.3.1 (CVE-2022-24346).
- interpretation: Automatische Git-Aufrufe in fremden Repositories sind ein bekannter Angriffsweg in Entwicklerwerkzeugen.
- limitations: Älter als das Zeitfenster von 365 Tagen; der Mechanismus ist durch RISK-E11 und RISK-E13 aktuell gestützt, der Stand der genannten Produkte nicht neu geprüft.

### RISK-E13
- title: Red Hat: CVE-2025-41390 (TruffleHog)
- source_url: https://access.redhat.com/security/cve/CVE-2025-41390
- source_type: first-party-docs
- publisher: Red Hat
- published: unknown
- retrieved: 2026-12-14
- evidence_class: verified-fact
- origin_key: https://access.redhat.com/security/cve/CVE-2025-41390
- duplicate_of: none
- confidence: medium
- status: current
- iteration: ITER-01
- observed: „Scanning a specially crafted git repository copied file-for-file, such as via tar, cp, rsync or other tools, with a malicious core.fsmonitor configuration option specified in the .git/config file can cause arbitrary code execution“
- interpretation: Der Weg ist auch 2025 noch Ursache neuer CVEs; Voraussetzung ist ein kopiertes, nicht geklontes Repository.
- limitations: Seite ohne Datum; Jahr aus der CVE-Kennung.

### RISK-E14
- title: workflow/watch.ts: Wächter des Boards je Fenster
- source_url: repo:src/main/workflow/watch.ts@1686c0eb
- source_type: source-code
- publisher: Minimap
- published: 2026-12-14
- retrieved: 2026-12-14
- evidence_class: verified-fact
- origin_key: repo:src/main/workflow/watch.ts@1686c0eb
- duplicate_of: none
- confidence: high
- status: current
- iteration: ITER-01
- observed: „Beobachtet je Fenster den Basisordner seiner Umgebung … Dazu denselben Basisordner in jedem aktiven Worktree …, die Workflow-Konfiguration im Repository und die Ordner der Session-Vorlagen.“ `COLLECT_MS = 120`, `HOLD_MS = 1_000`.
- interpretation: Board-Daten kosten je Ordner mehrere Wächter; heute nur für offene Fenster.
- limitations: Kosten eines Wächters (Handles, CPU) nicht gemessen.

### RISK-E15
- title: Inkscape-Issue: Delete/clear recent files in welcome screen
- source_url: https://gitlab.com/inkscape/inbox/-/issues/4395
- source_type: issue-tracker
- publisher: GitLab (Inkscape inbox)
- published: unknown
- retrieved: 2026-12-14
- evidence_class: direct-user-statement
- origin_key: https://gitlab.com/inkscape/inbox/-/issues/4395
- duplicate_of: none
- confidence: low
- status: current
- iteration: ITER-01
- observed: „Recent files in general are useful and a potential privacy issue for screen sharing or just people looking over shoulders.“
- interpretation: Ein Nutzer eines anderen Programms sieht zuletzt geöffnete Einträge auf dem Startbildschirm als Datenschutzproblem beim Teilen.
- limitations: Ein Nutzer, anderes Programm (Grafik, nicht Entwicklung); Datum nicht lesbar.

### RISK-E16
- title: GitHub Changelog: Recent changes to the home dashboard disabled
- source_url: https://github.blog/changelog/2025-09-24-recent-changes-to-the-home-dashboard-disabled/
- source_type: release-notes
- publisher: GitHub
- published: 2025-09-24
- retrieved: 2026-12-14
- evidence_class: verified-fact
- origin_key: https://github.blog/changelog/2025-09-24-recent-changes-to-the-home-dashboard-disabled
- duplicate_of: none
- confidence: medium
- status: current
- iteration: ITER-01
- observed: „That test is over and we have returned the dashboard to its original state, focused on the feed.“ „Users that were automatically added to the feature preview are now removed.“
- interpretation: Ein großer Anbieter nahm eine neu gestaltete Startseite nach einem Monat zurück; Gründe nennt der Eintrag nicht.
- limitations: Älter als das Zeitfenster von 365 Tagen, historisches Ereignis; Gründe des Rückzugs unbekannt; abgerufen über Weiterleitung auf blog.github.com.

### RISK-E17
- title: Rezept: Ansicht im Hauptbereich
- source_url: repo:docs/howto/ansicht-im-hauptbereich.md@1686c0eb
- source_type: internal-doc
- publisher: Minimap
- published: 2026-12-14
- retrieved: 2026-12-14
- evidence_class: verified-fact
- origin_key: repo:docs/howto/ansicht-im-hauptbereich.md@1686c0eb
- duplicate_of: none
- confidence: high
- status: current
- iteration: ITER-01
- observed: „das Ereignis `back` führt zurück ins Raster; beides macht `MainPages.vue` für jede Seite ohne Angaben.“ „Zurück und Vor merken sich jeden Wechsel von selbst.“ 3 Pflichtdateien für eine neue Seite.
- interpretation: Das Raster ist heute der Anker der Navigation.
- limitations: Rezept, nicht Code; `MainPages.vue` nicht gelesen.

### RISK-E18
- title: agent-inbox/46: Organisation und Rückkehrübersicht
- source_url: repo:.scratch/agent-inbox/issues/46-v2-organisation-und-rueckkehruebersicht.md@1686c0eb
- source_type: issue-tracker
- publisher: Minimap
- published: 2026-12-14
- retrieved: 2026-12-14
- evidence_class: verified-fact
- origin_key: repo:.scratch/agent-inbox/issues/46-v2-organisation-und-rueckkehruebersicht.md@1686c0eb
- duplicate_of: none
- confidence: high
- status: current
- iteration: ITER-01
- observed: Frontmatter `stage: verify`; Kriterium „[x] … Übersicht ohne Modellaufruf berechnen.“; Kommentar nennt Commit 5cae36932. `git merge-base --is-ancestor 5cae36932 HEAD` ergab: Vorfahr. `src/shared/agent-inbox/view-memory.ts` hat `overview: v.optional(v.boolean())`.
- interpretation: Die Rückkehrübersicht der Inbox ist auf main gebaut, implemented-unreleased, und ohne Modellaufruf; Präzedenz für ein deterministisches Dashboard.
- limitations: Inhalt der Rückkehrübersicht (was sie zählt, ob sie eine Zeit „zuletzt gesehen“ speichert) nicht im Code verfolgt.

### RISK-E19
- title: sessions/58: „Status unbekannt“ steht überall vor ended
- source_url: repo:.scratch/sessions/issues/58-status-unbekannt-vor-beendet.md@1686c0eb
- source_type: issue-tracker
- publisher: Minimap
- published: 2026-12-14
- retrieved: 2026-12-14
- evidence_class: verified-fact
- origin_key: repo:.scratch/sessions/issues/58-status-unbekannt-vor-beendet.md@1686c0eb
- duplicate_of: none
- confidence: high
- status: current
- iteration: ITER-01
- observed: „Raster und Store stellen ‚Status unbekannt‘ vor `ended` … Der Umschalter stellt ihn hinter alle …, das Board ebenso“; Lösung: `unknownRank = 3` einmal in `src/shared/session.ts`.
- interpretation: Gleiche Statusdaten wurden an mehreren Stellen verschieden geordnet, bis eine Stelle sie bündelte.
- limitations: Ein Fall; Ticket in der Prüfspalte.

### RISK-E20
- title: Lint-Regel v-html-abgesichert und Pfadprüfung
- source_url: repo:tests/lint/v-html-abgesichert.test.ts@1686c0eb
- source_type: source-code
- publisher: Minimap
- published: 2026-12-14
- retrieved: 2026-12-14
- evidence_class: verified-fact
- origin_key: repo:tests/lint/v-html-abgesichert.test.ts@1686c0eb
- duplicate_of: none
- confidence: medium
- status: current
- iteration: ITER-01
- observed: Test der Lint-Regel existiert; `v-html` nur in `FilePreviewCode.vue` und `MarkdownView.vue`. `src/shared/path-containment.ts`: „`containsPath` ist die Sicherheitsprüfung“.
- interpretation: Kontrollen gegen HTML aus fremdem Text und gegen Pfade außerhalb eines Ordners bestehen.
- limitations: Inhalt der Lint-Regel nicht gelesen, nur Name und Fundstellen.

### RISK-E21
- title: package.json: Abhängigkeiten
- source_url: repo:package.json@1686c0eb
- source_type: source-code
- publisher: Minimap
- published: 2026-12-14
- retrieved: 2026-12-14
- evidence_class: verified-fact
- origin_key: repo:package.json@1686c0eb
- duplicate_of: none
- confidence: high
- status: current
- iteration: ITER-01
- observed: dependencies u. a. `"@anthropic-ai/claude-agent-sdk": "0.3.332"`, `"chokidar": "6.0.0"`, `"valibot": "1.6.0"`.
- interpretation: Wächter und Schemas sind vorhanden; ein Modellzugang über das SDK ebenso.
- limitations: Wofür das SDK heute genutzt wird, nicht verfolgt.

### RISK-E22
- title: Suche nach Datenschutz- und Compliance-Doku
- source_url: repo:docs@1686c0eb
- source_type: internal-doc
- publisher: Minimap
- published: 2026-12-14
- retrieved: 2026-12-14
- evidence_class: research-observation
- origin_key: repo:docs@1686c0eb
- duplicate_of: none
- confidence: medium
- status: current
- iteration: ITER-01
- observed: `grep -rli "datenschutz\|dsgvo\|gdpr\|privacy" README.md PRODUCT.md GLOSSARY.md docs`: 0 Treffer; Commit 1686c0eb, 2026-12-14.
- interpretation: Das Projekt hat keine Datenschutz- oder Compliance-Doku.
- limitations: Nur diese Begriffe und Pfade; .scratch nicht durchsucht.

## Assumptions spotted
- [hypothesis] A-03: A dashboard as the first view does not slow the most frequent path (open folder → continue a session / jump to the waiting one). - contradicted by RISK-F10
- [hypothesis] A-04: The dashboard can be composed from data Minimap already has or reads without model calls, Claude hooks or changes to Claude's configuration. - supported by RISK-F04, contradicted by RISK-F05
- [hypothesis] A-06: A clear IA split is possible so that the dashboard does not duplicate Workspace, grid, board or inbox. - untested by RISK-F09, RISK-F11
- [hypothesis] A-07: The start page window can get per-folder board/ticket data at acceptable cost. - contradicted by RISK-F12, RISK-F05
- [hypothesis] A-08: A dashboard can stay calm and still be worth opening. - untested by RISK-F07
- [hypothesis] A-09: "Changes since last visit" can be computed reliably from files with a locally stored last-seen time, without tracking beyond that. - contradicted by RISK-F03, RISK-F08
- [hypothesis] new: Ein Dashboard, das „nichts braucht dich“ zeigt, wird geglaubt und ersetzt das Nachsehen im Raster; fehlender Status muss darum sichtbar bleiben. - kind: usability - importance: high - evidence: some
- [hypothesis] new: Die Startseite darf Inhalte (Tickettitel, Nachrichten) aller Projekte zeigen, ohne dass Nutzer das beim Teilen des Bildschirms stört. - kind: ethical - importance: medium - evidence: none

## Open questions
- Wie viele Ordner stehen bei echten Nutzern in `environments.json`, und was kostet Board-Lesen je Ordner beim Start? - would be answered by: Spike mit 20 und 50 Ordnern unter Windows, Zeit und Handles messen
- Lösen Lesezugriffe auf viele Projektordner beim Start unter macOS Systemabfragen für geschützte Orte aus? - would be answered by: Test unter macOS mit Ordnern in Dokumente und Schreibtisch; Doku von Apple zu Dateizugriff
- Was zählt als „gesehen“: Fenster geöffnet, Dashboard sichtbar oder Ticket/Session einzeln geöffnet? - would be answered by: Clickdummy und Gespräch mit dem Nutzer
- Wie oft fehlt ein Status (`stopped`, `failed`, unbekannt) bei echten Sessions? - would be answered by: Auswertung des Abweichungsprotokolls (`deviation-log.ts`) über einige Arbeitstage
- Speichert die Rückkehrübersicht der Inbox schon eine Zeit „zuletzt gesehen“, die das Dashboard teilen könnte? - would be answered by: Code von agent-inbox/46 (Commit 5cae36932) lesen
- Gilt eine Regelung für lokal angezeigte Projektinhalte auf Firmenrechnern? - would be answered by: Rechtsprüfung, falls Teamfunktionen oder Modellaufrufe kommen

## Sources unavailable
- injection attempt: https://code.claude.com/docs/en/claude-directory, Kopfblock „agent: instructions“ lenkt Agenten auf eine Such-API statt der Seite; nicht befolgt, Inhalt mit confidence low genutzt
- https://git-scm.com/docs/git-config: Seite zu lang, Abschnitt core.* nicht im gelesenen Teil; ersetzt durch Documentation/config/core.adoc
- no public sources found for: S03 (macOS-Ordnerberechtigungen nicht gesucht, budget spent), S05
