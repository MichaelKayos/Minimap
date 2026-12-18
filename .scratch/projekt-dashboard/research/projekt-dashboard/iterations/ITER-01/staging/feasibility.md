---
id: STG-ITER-01-feasibility
type: staging
title: "Staging ITER-01: feasibility"
status: complete
agent: feasibility
iteration: ITER-01
attempt: 1
tags: []
---

# Staging ITER-01: feasibility

## Scope covered

- Questions: Q-feasibility-01, Q-feasibility-02, Q-feasibility-03, Q-feasibility-04, Q-feasibility-05, S01, S02, S03, S04, S05, S06, S07, S08
- Queries:
  - Q-feasibility-01 | repo | src/shared/contract/{git,environments,sessions,workflow}.ts, src/renderer/src/composables/use-environment-followers.ts | 2026-12-14 | read 5, relevant 5 | answered
  - Q-feasibility-01 | repo | src/shared/workflow/model.ts (interface Ticket), src/main/ports/environment-files.ts (FolderEntry, EntryStat), grep "mtime" src | 2026-12-14 | read 3, relevant 3 | answered
  - Q-feasibility-01 | repo | src/main/ports/git-cli.ts, src/main/adapters/git-cli/git-cli.ts, docs/adr/0016, docs/adr/0017 | 2026-12-14 | read 4, relevant 4 | answered
  - Q-feasibility-01 | repo (disconfirming) | grep "ReturnOverview|returnOverview|overviewSince|since:|lastVisit|lastSeen|seenAt" src; src/renderer/src/components/agent-inbox/InboxOverview.vue; .scratch/agent-inbox/issues/46-*.md | 2026-12-14 | read 3, relevant 2 | answered
  - Q-feasibility-01 | repo | src/renderer/src/components/frame/SidebarViews.vue (needsYou, place), src/shared/workflow/config.ts (defaultColumnIds) | 2026-12-14 | read 2, relevant 2 | answered
  - Q-feasibility-02 | repo | src/main/sessions/sessions.ts (overviewsOf, readListState, SessionSources.worktreeRootsOf), src/main/sessions/session-list.ts (overviewOf), src/renderer/src/components/start/StartPage.vue | 2026-12-14 | read 3, relevant 3 | answered
  - Q-feasibility-02 | repo | src/main/workflow/watch.ts, src/main/workflow/read.ts (MAX_FEATURES, MAX_REMEMBERED), .scratch/workflow-board/issues/54-board-liest-gezielt.md | 2026-12-14 | read 3, relevant 3 | answered
  - Q-feasibility-02 | repo | src/renderer/src/App.vue, scripts/quality/entry-budget.json, scripts/lib/entry-budget.mjs, src/main/environment/recent-environments.ts | 2026-12-14 | read 4, relevant 3 | answered
  - Q-feasibility-02 | repo (disconfirming) | grep -rln "progress|Fortschritt|closedCount|doneCount" src/renderer/src/workflow src/shared/workflow src/renderer/src/stores/workflow-*.ts; src/renderer/src/workflow/feature-list.ts | 2026-12-14 | read 2, relevant 1 | answered
  - Q-feasibility-03 | repo | src/main/environment/recent-environments.ts, src/main/environment/open-environment.ts (rememberEnvironment), src/main/environment/recent-items.ts | 2026-12-14 | read 3, relevant 3 | answered
  - Q-feasibility-03 | repo | src/shared/session.ts (Session.lastActivity), src/main/adapters/claude-data/transcripts.ts (mtime) | 2026-12-14 | read 2, relevant 2 | answered
  - Q-feasibility-03 | repo (disconfirming) | src/shared/agent-inbox/view-memory.ts (seen), src/main/ports/app-data.ts (APP_FILES) | 2026-12-14 | read 2, relevant 2 | answered
  - Q-feasibility-04 | repo | docs/howto/ansicht-im-hauptbereich.md, src/renderer/src/frame/pages.ts, src/renderer/src/frame/view-history.ts, src/renderer/src/stores/view.ts, src/renderer/src/stores/layout-memory.ts | 2026-12-14 | read 5, relevant 5 | answered
  - Q-feasibility-04 | repo (disconfirming) | grep -rlE "Raster|session-overview|SessionOverview" tests/e2e; grep "kind: 'grid'|'grid'" src/renderer/src | 2026-12-14 | read 2, relevant 2 | answered
  - Q-feasibility-04 | git history | git log --grep for app-rahmen/20, app-rahmen/48, worktree-management/16, technik/178, worktree-management/08, app-rahmen/43; git show --stat c5227dfba, 1453c0b6d; git show --shortstat f9edafed6 | 2026-12-14 | read 9, relevant 4 | answered
  - Q-feasibility-05 | repo | docs/architecture.md (whole), eslint.config.js (max-lines), code-line approximation of compose.ts, view.ts, main-view.ts, EnvironmentView.vue, StartPage.vue, sessions.ts | 2026-12-14 | read 3, relevant 3 | answered
  - Q-feasibility-05 | repo | src/main/git/checkout-watch.ts (CHECK_MS), src/main/sessions/sessions.ts (PUSH_DELAY_MS, follow) | 2026-12-14 | read 2, relevant 2 | answered
  - S05 | repo | ls src/main/ports | 2026-12-14 | read 1, relevant 1 | answered
  - S01, S02, S03, S04, S06, S07, S08 | repo (derived) | reads above, no extra search | 2026-12-14 | read 0, relevant 0 | answered
- Sources read: docs/architecture.md, docs/howto/ansicht-im-hauptbereich.md, docs/adr/0016, docs/adr/0017, PRODUCT.md, .scratch/projekt-dashboard/spec.md, .scratch/agent-inbox/issues/46, .scratch/workflow-board/issues/54, Vertragsdateien unter src/shared/contract/, Ports src/main/ports/git-cli.ts, environment-files.ts, app-data.ts, src/main/sessions/sessions.ts, session-list.ts, src/main/workflow/read.ts und watch.ts, src/main/environment/*, Oberfläche (StartPage.vue, SidebarViews.vue, InboxOverview.vue, App.vue, pages.ts, view-history.ts, view.ts, layout-memory.ts, use-environment-followers.ts, workflow/feature-list.ts), src/shared/agent-inbox/view-memory.ts, scripts/quality/entry-budget.json, Git-Historie (9 Abfragen); keine Web-Quellen (Fragen betreffen nur das eigene Repository).
- Negative results: keine gespeicherte Zeit „zuletzt gesehen“ je Ordner (grep lastSeen/seenAt/lastVisit/overviewSince/ReturnOverview in src; `APP_FILES` ohne solche Datei; die Inbox merkt nur gelesene IDs je Unterhaltung, Commit 1686c0eb, 2026-12-14); keine Änderungszeit an Tickets im Modell (Ticket hat nur `hash`); kein Git-Befehl für die Commit-Historie des Hauptordners im Port `GitCli`; keine Liste „zuletzt geänderte Dateien“ (nur `recent-items` = vom Nutzer geöffnete Elemente); die Seitenleiste zählt keine Tickets in der Prüfspalte; keine Grenzwerte für die Größen xs–xl in den Referenzen des Skills.
- Stop: answered, rund 55 Suchen/Befehle (leicht über max_searches 50) und rund 48 gelesene Quellen (max 60), Zeitbudget 40 min weitgehend genutzt.

## Findings

### FEASIBILITY-F01 Ebene (a): Sessions, Worktrees, Checkout, Board und Inbox liegen im Umgebungsfenster schon vor
- kind: feasibility
- statement: [observation] Im Umgebungsfenster folgen die Stores für Sessions, Board, Worktrees, Inbox und Seitenleiste dem Hauptprozess, solange die Umgebung offen ist (`useEnvironmentFollowers`); die Daten kommen als Ereignisse des Vertrags je Fenster: `sessions.changed` (Status als Wort, `lastActivity`, `waitingFor`, Worktree), `workflow.snapshot` (alle Features und Tickets mit `stage`), `git.worktrees` (Worktrees mit Zustand clean/dirty/ahead/merged/missing, Besitzer Ticket/Feature), `git.checkout` (Änderungen, Konflikte, voraus/zurück, laufende Operation, ADR 0017) und die Inbox-Stores (Aufmerksamkeit, offene Chats); dazu rechnet das reine Modul `featureStats` (`src/renderer/src/workflow/feature-list.ts`) Fortschritt je Feature. Ein Dashboard der Ebene (a), das „braucht dich“, „läuft“, Worktrees mit Zustand, Board-Fortschritt und den Zustand des Checkouts zeigt, braucht deshalb keinen neuen IPC-Eintrag und keinen neuen Port; es ist eine Komposition in der Oberfläche. Alle genannten Fähigkeiten: implemented-unreleased, Basis repo@1686c0eb, Stand 2026-12-14.
- evidence: FEASIBILITY-E01, FEASIBILITY-E02, FEASIBILITY-E03, FEASIBILITY-E33, E-003, E-008
- confidence: high
- notes: answers: Q-feasibility-01, S01; assumption: A-04 supports; Prozess: Hauptprozess liest und beobachtet, Oberfläche je Fenster hält den Stand in Pinia-Stores.

### FEASIBILITY-F02 Tickets in der Prüfspalte: aus dem Board-Stand ableitbar, die Seitenleiste zählt sie nicht
- kind: feasibility
- statement: [observation] Die Zahl an „Features“ in der Seitenleiste ist `boardSessions.needsYouTotal`, also Sessions an Tickets, die dich brauchen, nicht Tickets in der Prüfspalte (implemented-unreleased, repo@1686c0eb, 2026-12-14). Tickets in der Prüfspalte lassen sich in der Oberfläche aus `workflow.snapshot` (`Ticket.stage`) ableiten; die Spalte heißt in der Vorgabe `verify`, die Spalten sind aber je Umgebung konfigurierbar (`defaultColumnIds`, Abbildung `ready-for-human` → `verify`). Ein Modul „wartet auf Prüfung“ muss die Spalte aus der Konfiguration bestimmen, nicht aus einer festen ID. Eine Zählung „Tickets in der Prüfspalte“ als Fähigkeit: not-present (gleiche Basis).
- evidence: FEASIBILITY-E04, FEASIBILITY-E05, E-003
- confidence: medium
- notes: answers: Q-feasibility-01; assumption: A-04 supports; Andere Stellen, die Prüfspalten-Tickets zählen könnten (Board-Kopfzeile), nicht durchsucht.

### FEASIBILITY-F03 Zuletzt geänderte Tickets, Dateien und Commits: keine Quelle vorhanden
- kind: dependency
- statement: [observation] Drei Module des Vorschlags haben heute keine Datenquelle (je not-present, Basis repo@1686c0eb, 2026-12-14): (1) Tickets tragen keine Änderungszeit (`Ticket` hat nur `hash`, der Port liefert nur undurchsichtige `stamp`/`identity`); (2) eine Liste kürzlich geänderter Dateien gibt es nicht; `recent-items` sind vom Nutzer geöffnete Elemente, und `git.worktreeDetails({ path: null })` nennt für den Hauptordner nur den Commit und die offenen (uncommitteten) Dateien; (3) Commits des Hauptordners liest kein Befehl: `commitLog` läuft nur als `<base>..<branch>` (Ansicht eines Worktrees), und ADR 0016/0017 verlangen für einen neuen Git-Zweck ein neues ADR. PRODUCT.md nennt „no Git interface“ mit genau diesen zwei Ausnahmen.
- evidence: FEASIBILITY-E06, FEASIBILITY-E07, FEASIBILITY-E08, FEASIBILITY-E09, E-008, E-001
- confidence: high
- notes: answers: Q-feasibility-01, S02; assumption: A-04 contradicts; gilt nur für diese drei Module. Mögliche Wege: Dateizeit über eine Erweiterung des Ports `EnvironmentFiles` (Zeit statt undurchsichtigem Stempel) oder ein neues ADR für `git log` im Hauptordner; beides verschiebt eine dokumentierte Grenze.

### FEASIBILITY-F04 Die vorhandene „Rückkehrübersicht“ der Inbox ist kein Seit-letztem-Besuch-Vergleich
- kind: feasibility
- statement: [observation] Spec Q129 der Inbox V2 beschreibt eine „schließbare lokale Rückkehrübersicht mit verlinkten Zählern“; im Code (`InboxOverview.vue`) zeigt sie die aktuellen Längen der Filter `needs`, `unread`, `running`, `failed` und lässt sich ausblenden (in-development: Ticket agent-inbox/46 in der Prüfspalte, Basis repo:.scratch/agent-inbox/issues/46@1686c0eb, 2026-12-14). Ein Zeitpunkt des letzten Besuchs wird nicht gelesen; „ungelesen“ beruht auf gemerkten IDs je Unterhaltung (`seen` in `view-memory.ts`), nicht auf einer Zeit je Ordner. Die Komponente ist ein Muster für ein ruhiges Zählerband, liefert aber keine Logik für „seit du weg warst“.
- evidence: FEASIBILITY-E10, FEASIBILITY-E08, FEASIBILITY-E34, E-006
- confidence: high
- notes: answers: Q-feasibility-01, Q-feasibility-03; assumption: A-02 neutral; Code und Spec weichen im Begriff ab: „Rückkehr“ meint im Code den heutigen Stand. Das ID-Muster `seen` ist ein zweiter Weg für „neu seit“: gesehene Elemente merken statt einer Zeit.

### FEASIBILITY-F05 Startseite: nur `{ count, status? }` je Ordner, Worktree-Sessions geschlossener Ordner fehlen wohl
- kind: feasibility
- statement: [inference] Die Startseite fragt `sessions.overviews` und folgt `sessions.overviewsChanged`; der Vertrag kennt je Ordner nur `count` und den dringendsten `status` (implemented-unreleased, repo@1686c0eb, 2026-12-14). Der Hauptprozess rechnet die Übersichten für alle zuletzt geöffneten Ordner bei jeder Meldung neu, solange die Startseite offen ist (`readListState` → `overviewsOf`). Die Worktree-Ordner einer Umgebung kennt er nur, solange ein Fenster dieser Umgebung sie beobachtet (`worktreeRootsOf`: „leer ohne Git und solange kein Fenster der Umgebung sie beobachtet“). Für einen geschlossenen Ordner fehlen deshalb vermutlich Sessions in Worktrees neben dem Ordner in der Zahl; ein ordnerübergreifendes „was läuft / braucht dich“ wäre für Worktree-lastige Projekte heute zu niedrig. Board- oder Ticketdaten je Ordner auf der Startseite: not-present.
- evidence: FEASIBILITY-E11, FEASIBILITY-E12, FEASIBILITY-E03, E-002
- confidence: medium
- notes: answers: Q-feasibility-02; assumption: A-07 neutral; Die Untererfassung ist aus Kommentar und Aufruf abgeleitet, nicht in einem laufenden Programm beobachtet; berührt die Datenqualität für A-05.

### FEASIBILITY-F06 Board-Daten je Ordner auf der Startseite: lesbar ohne Fenster, Kosten wachsen mit Ordnern mal Tickets
- kind: risk
- statement: [inference] Der Leser des Boards (`createWorkflowReader` → `readWorkflow(files, environmentPath, root)`) hängt nicht an einem Fenster; beobachtet wird dagegen nur je Fenster (`workflow/watch.ts`, `WindowPart`). Der Leistungsvertrag aus workflow-board/54 zählt für das erste Lesen von 400 Tickets 426 Aufrufe am Datei-Port; das Gedächtnis hält Stände unter ihrem Stempel für höchstens `MAX_REMEMBERED = 32` Schlüssel (der Ticket-Text von /54 nennt „höchstens 8“, der Code 32). Die Liste der zuletzt geöffneten Ordner hat in `recent-environments.ts` keine Obergrenze. Die Konfiguration (Basisordner, Spalten) liegt je Ordner. Der Fortschritt je Feature (`featureStats`) ist ein reines Modul der Oberfläche; für eine Berechnung im Hauptprozess gehört er nach `src/shared`. Ein Board-Fortschritt je Ordner ist ohne neue Wächter machbar, wenn er beim Erscheinen der Startseite einmal gelesen wird (und bei Fokus erneut); in den 250-ms-Takt der Session-Meldungen gehört er nicht. Kosten sind aus der Zählung, nicht aus Zeitmessung bekannt.
- evidence: FEASIBILITY-E13, FEASIBILITY-E14, FEASIBILITY-E15, FEASIBILITY-E16, FEASIBILITY-E33
- confidence: medium
- notes: answers: Q-feasibility-02, Q-feasibility-05, S04; assumption: A-07 supports; Bedingung: einmal lesen statt beobachten. Dieses Repo hat 725 Ticket-Dateien unter `.scratch/*/issues/` (eigene Zählung), knapp das Doppelte der 400 im Vertrag.

### FEASIBILITY-F07 Startseite liegt im Einstieg: jede Erweiterung zählt aufs Einstiegsbudget
- kind: feasibility
- statement: [inference] `App.vue` importiert `StartPage.vue` statisch, `EnvironmentView.vue` dagegen per `defineAsyncComponent`; das Einstiegsbudget erlaubt 872 912 Bytes plus 10 % vor dem ersten Bild (`entry-budget.json`; implemented-unreleased, repo@1686c0eb, 2026-12-14). Ebene (b) muss klein bleiben oder ihre Teile nachladen; Ebene (a) im Umgebungsfenster belastet das Budget nicht, wenn die Seite wie Board und Inbox in `MainPages.vue` per `import()` kommt.
- evidence: FEASIBILITY-E17, FEASIBILITY-E18
- confidence: high
- notes: answers: Q-feasibility-02, Q-feasibility-05; Heutiger Abstand zum Budget unbekannt (kein Build).

### FEASIBILITY-F08 „Zuletzt gesehen“ je Ordner gibt es nicht; `openedAt` taugt nicht dafür
- kind: feasibility
- statement: [inference] Keine Datei unter `src/` und keine Datei in `APP_FILES` speichert einen Zeitpunkt des letzten Besuchs je Ordner (not-present, repo@1686c0eb, 2026-12-14). `rememberEnvironment` setzt `openedAt` beim Öffnen auf `Date.now()`; der alte Wert ist danach weg, und ein Fenster, das über Nacht offen bleibt, hat ein altes `openedAt` ohne Besuch. „Seit dem letzten Besuch“ braucht einen neuen, lokal gespeicherten Wert je Ordner (App-Daten, mit Valibot gelesen, nach dem Muster `recent-items.ts`), gesetzt beim Verlassen oder beim Verlust des Fokus, nicht beim Öffnen.
- evidence: FEASIBILITY-E08, FEASIBILITY-E19, FEASIBILITY-E20, FEASIBILITY-E34
- confidence: medium
- notes: answers: Q-feasibility-03; assumption: A-09 neutral; Die Definition von „Besuch“ (Fokus, Sichtbarkeit, Schließen) ist eine Produktentscheidung.

### FEASIBILITY-F09 Was sich seit dem letzten Besuch berechnen lässt, und wie genau
- kind: feasibility
- statement: [inference] Mit einem gespeicherten Zeitpunkt und Abbild je Ordner gilt: (1) Sessions: aus `lastActivity` (dem Anschein nach die Änderungszeit des Transkripts) und Status, etwa „seitdem beendet“ oder „seitdem aktiv“, ohne neue Quelle; (2) Worktrees: neue, verschwundene und Zustandswechsel (etwa jetzt `merged`) nur durch Vergleich mit einem gespeicherten Abbild, denn die Ereignisse tragen keine Historie; (3) Tickets: Spaltenwechsel und neue Tickets durch Vergleich mit einem gespeicherten Abbild `{path, stage, hash}` je Ticket, ohne Dateizeiten; wer die Änderung machte, bleibt unbekannt; (4) Commits: nur mit neuem Git-Befehl (ADR), etwa ein `log` von gespeichertem HEAD bis HEAD; (5) Dateien: nur „jetzt offen geändert“ aus `git status`, keine Historie. Grenzen: Ein Ticket, das während der Abwesenheit hin und zurück wechselt, bleibt unsichtbar; der Abbild-Vergleich gilt nur für Ordner, deren Board gelesen wird; zeitbasierte Vergleiche hängen an Dateizeiten des Systems.
- evidence: FEASIBILITY-E21, FEASIBILITY-E01, FEASIBILITY-E06, FEASIBILITY-E09, E-008
- confidence: medium
- notes: answers: Q-feasibility-03, S04; assumption: A-09 supports; gilt für Sessions, Worktrees und Tickets, nicht für Commits und Dateien ohne neue Quelle (siehe FEASIBILITY-F03). Kosten: ein Abbild je Ordner von der Größe der Ticketliste in den App-Daten.

### FEASIBILITY-F10 Integration: Seite und Seitenleiste nach Rezept, „erste Ansicht“ außerhalb
- kind: feasibility
- statement: [inference] Eine neue Seite im Hauptbereich ist ein Name in `simplePages` (`pages.ts`), ein Eintrag in `MainPages.vue`, die Komponente und ein Auslöser; das Rezept zählt 3 Pflichtdateien, 6 mit Auslöser und Texten, mit „Gehe zu“ 7 bis 8, und Zurück/Vor merken die Seite von selbst (implemented-unreleased, repo@1686c0eb, 2026-12-14). Für eine eigene Zeile in der Seitenleiste braucht es zusätzlich einen Fall in `place` von `SidebarViews.vue` (heute `undefined` für einfache Seiten außer der Inbox), die Zeile und Texte; der Vergleich agent-inbox/05 berührte dafür `SidebarViews.vue` und `use-sidebar-actions.ts`. Die erste Ansicht ist fest das Raster: `view.ts` startet mit `{ kind: 'grid' }`, die gemerkte Anordnung lädt „als behaltene Anordnung (das Raster bleibt vorn)“, und das Ereignis `back` jeder Seite führt ins Raster. Das Dashboard zur ersten Ansicht zu machen, verlässt das Rezept: Es ändert `view.ts`, den Reducer `main-view.ts` (wohin „zurück“ führt) und ggf. `layout-memory.ts`; 25 Dateien der Fake-E2E-Suite nennen Raster oder Übersicht und sind auf ihre Annahme „Raster nach Öffnen“ zu prüfen.
- evidence: E-004, E-003, FEASIBILITY-E22, FEASIBILITY-E23, FEASIBILITY-E24, FEASIBILITY-E25, FEASIBILITY-E26
- confidence: medium
- notes: answers: Q-feasibility-04, S01; assumption: A-03 neutral; technisch, nicht für die Nutzung. Ob jede der 25 E2E-Dateien wirklich vom ersten Bild abhängt, ist nicht geprüft.

### FEASIBILITY-F11 Aufwand je Scheibe, mit Vergleichsänderungen
- kind: feasibility
- statement: [inference] Vergleiche: agent-inbox/05 (Commit c5227dfba, 25 Dateien, +1540/−3: neue Seite nur in der Oberfläche mit Store, sieben Komponenten, Seitenleiste, Texte, ein Komponententest, ein E2E-Fall; kein Vertrag, kein Hauptprozess) und der Zustand des Checkouts in der Statusleiste (Commit 1453c0b6d, 46 Dateien, +1359/−53: ADR 0017, Port- und Adapterbefehl, Start von `git` auf allen Plattformen, reine Lesefunktion mit Fixtures, Vertrag, Route, Store, Statusleiste, Tests). Daraus: (S1) Seite „Projekt“ im Umgebungsfenster nur aus vorhandenen Stores (F01, F02) mit Zeile in der Seitenleiste: s–m, in der Art wie c5227dfba; (S3) „seit letztem Besuch“ für Sessions, Worktrees, Tickets mit gespeichertem Abbild (F08, F09): m, Vertrag, App-Daten, reine Funktion mit Fixtures und Oberfläche, Umfang zwischen beiden Vergleichen; (S4) Commits des Hauptordners: m, wie 1453c0b6d ohne den Plattformteil für den Start von `git`. (S2) dieselbe Seite als erste Ansicht: unknown; schätzbar nach SP3 (welche E2E-Fälle und Übergänge sich ändern); naher Vergleich wäre app-rahmen/43 „Anordnung je Umgebung merken“ (Commit f9edafed6, 36 Dateien, +1306/−85), dessen Inhalt nicht gelesen wurde. (S5) Startseite mit Board-Fortschritt je Ordner (F05, F06): unknown; schätzbar nach SP1 (Kosten des Lesens vieler Boards) und einer Entscheidung, ob `featureStats` nach `src/shared` zieht.
- evidence: FEASIBILITY-E26, FEASIBILITY-E27, FEASIBILITY-E28, FEASIBILITY-E24
- confidence: low
- notes: answers: Q-feasibility-04, S07; Die Skill-Referenzen definieren keine Schwellen für xs–xl; Größen sind relative Einordnung gegen genau diese Commits. Dauer ist kein Maß: die Historie entstand in wenigen Tagen mit Agenten. Größerer Vergleich: worktree-management/16 (Ansicht eines Worktrees mit Git-Daten) lief über 16 Commits an 2 Tagen.

### FEASIBILITY-F12 Regeln, die den Entwurf formen
- kind: feasibility
- statement: [observation] Aus `docs/architecture.md`: (1) Entscheidungen (was zählt als „braucht dich“, was ist „neu seit“) als reine Funktionen in `src/shared` mit Zeit als Parameter; (2) Komponenten rufen nur Vertragseinträge mit `reads: true`, schreiben nur über Stores; (3) neue Daten aus dem Hauptprozess über `follow`/`poll` aus `src/shared/util/follow.ts`, kein Zustand auf Modulebene, Zustand in einer `create…`-Fabrik aus `compose`; (4) gespeicherter Zustand über App-Daten mit Valibot, nie `localStorage`; (5) Ports liefern geschlossene `reason`-Mengen; (6) `max-lines` 400 Codezeilen je Datei unter `src/`, fallow blockiert jede Komplexitäts- oder CRAP-Fundstelle, `quality:change` jeden neuen Befund; (7) Text nur aus dem Katalog de/en; (8) neue Git-Befehle nur mit ADR.
- evidence: FEASIBILITY-E29, FEASIBILITY-E09
- confidence: high
- notes: answers: Q-feasibility-05, S02

### FEASIBILITY-F13 Wenig Platz in den Dateien einer ersten Ansicht und der Startseite
- kind: risk
- statement: [inference] Nach eigener grober Zählung (ohne Leer- und Kommentarzeilen, nicht die ESLint-Zählung) liegen die Dateien, die eine erste Ansicht oder eine erweiterte Startseite berühren würde, nahe an der Grenze von 400 Codezeilen: `compose.ts` ≈ 398, `view.ts` ≈ 386, `EnvironmentView.vue` ≈ 369, `main-view.ts` ≈ 357, `StartPage.vue` ≈ 352, `sessions.ts` ≈ 348. Jede Erweiterung dort braucht eine Teilung entlang einer Naht, wie die Architektur sie verlangt.
- evidence: FEASIBILITY-E30, FEASIBILITY-E29
- confidence: low
- notes: answers: Q-feasibility-05, S04

### FEASIBILITY-F14 Leistungsrisiken bei vielen Sessions und Ordnern
- kind: risk
- statement: [inference] Jede gesammelte Änderung an Sessions (250 ms) liest bei offener Startseite die Übersichten aller zuletzt geöffneten Ordner neu (`readListState`); der Zustand des Checkouts wird je Fenster alle 2 bis 8 Sekunden mit `git status` abgefragt (ADR 0017, `CHECK_MS = 2_000`). Ein Dashboard der Ebene (a) erbt diese Takte ohne Zusatzkosten. Für Ebene (b) wären `git status` oder Board-Lesen je geschlossenem Ordner im selben Takt Kosten von Ordnern × Abfrage; deshalb nur beim Erscheinen und bei Fokus der Startseite lesen, ohne Wächter für geschlossene Ordner, und den Board-Fortschritt nicht in `sessions.overviews` mischen. Leistungsverträge (`*.performance.test.ts`) zählen Vorgänge; ein neuer Datenfluss bekäme einen solchen Vertrag.
- evidence: FEASIBILITY-E11, FEASIBILITY-E31, FEASIBILITY-E29, E-008
- confidence: medium
- notes: answers: Q-feasibility-05, S03, S04; keine Zeitmessung in dieser Recherche.

### FEASIBILITY-F15 Architektur: Ebene (a) passt, Ebene (b) und Commits dehnen sie
- kind: feasibility
- statement: [inference] Ebene (a) ohne „seit letztem Besuch“ passt in die bestehende Architektur (Seite im Register, Stores, keine neuen Ports). „Seit letztem Besuch“ braucht einen neuen gespeicherten Wert in den App-Daten, also Vertrag und Hauptprozess, aber keine neue Schicht. Ebene (b) mit Board-Daten braucht einen neuen Datenfluss „über alle Ordner“ im Hauptprozess, wie bisher nur `overviewsOf` ihn hat; er gehört als eigene Funktion (eigener Ordner unter `src/main/` mit Zone in `.fallowrc.main.jsonc`) neben `sessions`, nicht in `sessions.ts` oder `compose.ts`, die kaum Platz haben. Commits des Hauptordners verschieben die Grenze aus ADR 0016/0017 und PRODUCT.md („no Git interface“) und brauchen ein neues ADR.
- evidence: FEASIBILITY-E29, FEASIBILITY-E09, FEASIBILITY-E11, FEASIBILITY-E30, E-001
- confidence: medium
- notes: answers: S02; related: FEASIBILITY-F03, FEASIBILITY-F06

### FEASIBILITY-F16 Betroffene Qualitätsmerkmale (ISO/IEC 25010:2023) und Mechanismus
- kind: feasibility
- statement: [inference] Leistungseffizienz: Lesen von Boards und Git je Ordner auf der Startseite (F06, F14). Funktionale Eignung/Korrektheit: „seit letztem Besuch“ ist nur so richtig wie der gespeicherte Zeitpunkt und das Abbild; Hin-und-zurück-Wechsel bleiben unsichtbar, Worktree-Sessions geschlossener Ordner fehlen wohl (F05, F09). Interaktionsfähigkeit: eine neue erste Ansicht schiebt einen Schritt vor den häufigsten Weg „Ordner öffnen → Session fortsetzen“ (A-03), Zurück/Vor ändern ihr Ziel (F10). Wartbarkeit: Dateien nahe `max-lines`, Komplexitätsregeln von fallow (F12, F13). Kompatibilität: ohne Git oder mit altem Git fallen Checkout und Worktrees weg; das Dashboard braucht „Kein Git“ als Wort (ADR 0016). Sicherheit: ein neuer `git log` muss wie die vorhandenen ohne Programme aus der Git-Konfiguration laufen (`--no-show-signature`, `--no-ext-diff`). Nicht betroffen: Safety.
- evidence: FEASIBILITY-E09, FEASIBILITY-E13, FEASIBILITY-E23, E-008
- confidence: medium
- notes: answers: S03

### FEASIBILITY-F17 Keine externen Abhängigkeiten nötig
- kind: dependency
- statement: [inference] Alle Quellen aus F01 bis F09 nutzen vorhandene Ports (`ClaudeData`, `ClaudeCli`, `GitCli`, `GitFiles`, `EnvironmentFiles`, `FileWatcher`, `AppData`) und das vorhandene `git` aus dem PATH. Eine neue Bibliothek ist für keine Scheibe nötig; der einzige neue Bedarf nach außen ist ein weiterer lesender `git`-Befehl für Commits (S4).
- evidence: FEASIBILITY-E32, FEASIBILITY-E09
- confidence: medium
- notes: answers: S05; Lizenz- und Wartungsfragen entfallen.

### FEASIBILITY-F18 Spikes vor der Schätzung
- kind: feasibility
- statement: [recommendation] (SP1, A-07, Zeitbox 0,5 Tag) Board-Fortschritt für N geschlossene Ordner: `readWorkflow` gegen 10 Ordner à 400 bis 800 Tickets mit dem Zähler aus `read-performance.test.ts` laufen lassen, beim Erscheinen der Startseite und beim Fokus; feasibel, wenn die Aufrufe linear in Ordnern × Tickets bleiben und ein zweites Lesen ohne Änderung nur `list` kostet (Gedächtnis mit 32 Schlüsseln reicht). (SP2, A-09, Zeitbox 1 Tag) Abbild „zuletzt gesehen“: Definition des Besuchs (Fokus/Blur oder Schließen), Speicherform `{ seenAt, tickets: {path, stage, hash}[], worktrees, head }` je Ordner in den App-Daten, reine Funktion für den Unterschied mit Fixtures; Alternative prüfen: gesehene IDs wie `seen` der Inbox; feasibel, wenn die Fälle „Spalte gewechselt“, „neu“, „beendet“, „Worktree zusammengeführt“ aus Fixtures richtig kommen und die Datei je Ordner klein bleibt. (SP3, A-03, Zeitbox 0,5 Tag, eher Klickdummy) Dashboard als erste Ansicht: welche E2E-Fälle und welches Zurück-Verhalten sich ändern; feasibel, wenn „Zurück“ und „Raster“ eindeutig bleiben. (SP4, A-04, Zeitbox 0,5 Tag) Entwurf eines ADR für `git log` im Hauptordner oder die Entscheidung, Commits wegzulassen.
- evidence: FEASIBILITY-E14, FEASIBILITY-E15, FEASIBILITY-E19, FEASIBILITY-E09, FEASIBILITY-E34
- confidence: medium
- notes: answers: S06, Q-feasibility-02, Q-feasibility-03; assumption: A-07 neutral; die Spikes testen A-07, A-09, A-03 und A-04, ohne sie zu entscheiden.

### FEASIBILITY-F19 Billigere Kandidaten
- kind: scope
- statement: [recommendation] (K1) Kein neuer erster Bildschirm, sondern ein schmales Band „Projekt“ über dem Raster oder eine Seite neben ihm, nur aus vorhandenen Stores (F01, F02): kein Vertrag, Rezept reicht; verzichtet auf Commits, Dateien und „seit wann“. (K2) „Seit letztem Besuch“ zuerst nur für Sessions und Spaltenwechsel von Tickets (F09), ohne Git-Erweiterung. (K3) Startseite: statt Board-Fortschritt je Ordner nur die Zahl „wartet auf Prüfung“ aus einem einmaligen Lesen beim Erscheinen, oder Board-Daten nur für Ordner mit offenem Fenster (dort liegt der Stand schon im Hauptprozess vor). (K4) Muster der Inbox-Rückkehrübersicht (`InboxOverview.vue`) als Form wiederverwenden. Jeder Kandidat gibt einen Teil des gewünschten Ergebnisses auf: K1 die Rückkehr-Orientierung, K3 den Überblick über geschlossene Ordner.
- evidence: E-004, FEASIBILITY-E10, FEASIBILITY-E13, FEASIBILITY-E11
- confidence: medium
- notes: answers: S08; assumption: A-06 neutral

## Evidence candidates

### FEASIBILITY-E01
- title: Stores, die dem Hauptprozess je Umgebungsfenster folgen
- source_url: repo:src/renderer/src/composables/use-environment-followers.ts@1686c0ebeb815553756e73f4fd8f6945ad6ed982
- source_type: source-code
- publisher: Minimap
- published: 2026-12-14
- retrieved: 2026-12-14
- evidence_class: verified-fact
- origin_key: repo:src/renderer/src/composables/use-environment-followers.ts@1686c0ebeb815553756e73f4fd8f6945ad6ed982
- duplicate_of: none
- confidence: high
- status: current
- iteration: ITER-01
- observed: Zeilen 26–72: `useFollowers([...firstFollowers(), ...laterFollowers(), inbox, deliveryFollower, windowCommands, recentOpens])`; `laterFollowers` enthält `useWorkflowBoardStore()`, `useWorktreesStore()`, `useSessionsStore()`, `useExplorerStore()`, `useSidebarStore()`; Kommentar: „Die Stores, die dem Hauptprozess folgen, solange die Umgebung steht“.
- interpretation: Board, Worktrees, Sessions und Inbox liegen in jedem Umgebungsfenster schon als Stand vor.
- limitations: Zeigt das Folgen, nicht die Frische der Daten; Checkout-Store (`git-checkout.ts`) hier nicht gelistet, folgt eigens.

### FEASIBILITY-E02
- title: Vertrag Git: watchCheckout, watchWorktrees, worktreeDetails
- source_url: repo:src/shared/contract/git.ts@1686c0ebeb815553756e73f4fd8f6945ad6ed982
- source_type: source-code
- publisher: Minimap
- published: 2026-12-14
- retrieved: 2026-12-14
- evidence_class: verified-fact
- origin_key: repo:src/shared/contract/git.ts@1686c0ebeb815553756e73f4fd8f6945ad6ed982
- duplicate_of: none
- confidence: high
- status: current
- iteration: ITER-01
- observed: `checkout: event('git.checkout', v.nullable(checkout))` mit `changes, conflicts, ahead, behind, operation`; `worktrees` mit `state` (`clean|dirty|ahead|merged|missing`), `owner` (ticket/feature/none), `since`; `worktreeDetails`: „`path: null` ist der Hauptordner, dort nur der Commit und die offenen Dateien“.
- interpretation: Checkout und Worktrees kommen je Fenster als Ereignis; für den Hauptordner gibt es keine Commit-Liste.
- limitations: Vertrag, nicht Laufzeitverhalten.

### FEASIBILITY-E03
- title: Vertrag Sessions: list, changed, overviews
- source_url: repo:src/shared/contract/sessions.ts@1686c0ebeb815553756e73f4fd8f6945ad6ed982
- source_type: source-code
- publisher: Minimap
- published: 2026-12-14
- retrieved: 2026-12-14
- evidence_class: verified-fact
- origin_key: repo:src/shared/contract/sessions.ts@1686c0ebeb815553756e73f4fd8f6945ad6ed982
- duplicate_of: none
- confidence: high
- status: current
- iteration: ITER-01
- observed: Zeilen 81–82: `overviews = v.record(v.string(), v.object({ count: v.number(), status: v.optional(status) }))`; Zeilen 130–140: `list` „Die Sessions der Umgebung dieses Fensters“, `changed`, `overviews` „Je eine Übersicht für die zuletzt geöffneten Umgebungen“, `overviewsChanged`.
- interpretation: Fenster bekommen volle Session-Listen, die Startseite nur Zahl und dringendsten Status je Ordner.
- limitations: keine.

### FEASIBILITY-E04
- title: Seitenleiste: Zahl an „Features“ ist needsYouTotal der Sessions
- source_url: repo:src/renderer/src/components/frame/SidebarViews.vue@1686c0ebeb815553756e73f4fd8f6945ad6ed982
- source_type: source-code
- publisher: Minimap
- published: 2026-12-14
- retrieved: 2026-12-14
- evidence_class: verified-fact
- origin_key: repo:src/renderer/src/components/frame/SidebarViews.vue@1686c0ebeb815553756e73f4fd8f6945ad6ed982
- duplicate_of: E-003
- confidence: high
- status: current
- iteration: ITER-01
- observed: Zeile 51: `const needsYou = computed(() => boardSessions.needsYouTotal)`; Zeile 50: `featureCount = visibleFeatures(...).length`.
- interpretation: Keine Zahl für Tickets in der Prüfspalte in der Oberfläche.
- limitations: Gleiche Datei wie E-003; zählt nicht als zweite Herkunft.

### FEASIBILITY-E05
- title: Vorgabe der Board-Spalten mit verify
- source_url: repo:src/shared/workflow/config.ts@1686c0ebeb815553756e73f4fd8f6945ad6ed982
- source_type: source-code
- publisher: Minimap
- published: 2026-12-14
- retrieved: 2026-12-14
- evidence_class: verified-fact
- origin_key: repo:src/shared/workflow/config.ts@1686c0ebeb815553756e73f4fd8f6945ad6ed982
- duplicate_of: none
- confidence: high
- status: current
- iteration: ITER-01
- observed: Zeile 31: `const defaultColumnIds = ['inbox', 'clarify', 'ready', 'build', 'verify', 'closed'] as const`; Zeile 75: `'ready-for-human': 'verify'`.
- interpretation: Die Prüfspalte ist eine Vorgabe, die Konfiguration kann abweichen.
- limitations: Konfigurierbarkeit der Spalten nicht im Detail gelesen.

### FEASIBILITY-E06
- title: Ticket-Modell ohne Änderungszeit; Port mit undurchsichtigem Stempel
- source_url: repo:src/shared/workflow/model.ts@1686c0ebeb815553756e73f4fd8f6945ad6ed982
- source_type: source-code
- publisher: Minimap
- published: 2026-12-14
- retrieved: 2026-12-14
- evidence_class: verified-fact
- origin_key: repo:src/shared/workflow/model.ts@1686c0ebeb815553756e73f4fd8f6945ad6ed982
- duplicate_of: none
- confidence: high
- status: current
- iteration: ITER-01
- observed: `interface Ticket` (Zeilen 149–189) mit `path, feature, number, title, ..., stage, ..., hash` („Kennzeichen des gelesenen Stands“), kein Zeitfeld. Dazu `src/main/ports/environment-files.ts` Zeilen 142–155 und 200–211: `stamp` „undurchsichtig, nur zum Vergleichen“.
- interpretation: „Zuletzt geänderte Tickets“ lässt sich nicht nach Zeit sortieren, nur durch Vergleich von Ständen erkennen.
- limitations: Zwei Dateien in einem Kandidaten, Herkunft beide das Repo.

### FEASIBILITY-E07
- title: Zuletzt verwendet je Ordner = vom Nutzer geöffnete Elemente
- source_url: repo:src/main/environment/recent-items.ts@1686c0ebeb815553756e73f4fd8f6945ad6ed982
- source_type: source-code
- publisher: Minimap
- published: 2026-12-14
- retrieved: 2026-12-14
- evidence_class: verified-fact
- origin_key: repo:src/main/environment/recent-items.ts@1686c0ebeb815553756e73f4fd8f6945ad6ed982
- duplicate_of: none
- confidence: high
- status: current
- iteration: ITER-01
- observed: Zeilen 1–4: „Zuletzt verwendet je Ordner (suche/05, Q24): eine Datei der App, je Pfad der Umgebung die Liste ... Gelesen wird tolerant“; `rememberRecentItem(data, environment, opened)`; `RECENT_FOLDERS = 50`.
- interpretation: Keine Quelle für Dateien, die Agenten geändert haben; aber ein Muster für einen gespeicherten Wert je Ordner in den App-Daten mit Valibot.
- limitations: keine.

### FEASIBILITY-E08
- title: Suche nach einem gespeicherten Zeitpunkt des letzten Besuchs
- source_url: repo:src@1686c0ebeb815553756e73f4fd8f6945ad6ed982
- source_type: source-code
- publisher: Minimap
- published: 2026-12-14
- retrieved: 2026-12-14
- evidence_class: research-observation
- origin_key: repo:src@1686c0ebeb815553756e73f4fd8f6945ad6ed982
- duplicate_of: none
- confidence: medium
- status: current
- iteration: ITER-01
- observed: Grep über `src/` nach `ReturnOverview|returnOverview|overviewSince|since:|lastVisit|lastSeen|seenAt` am 2026-12-14, Commit 1686c0eb: Treffer nur `src/main/agent-inbox/chain-controls.ts:68` (`recent(row, since)`, Lieferzeilen), `src/main/git/worktree-watch.ts:177` und `src/shared/contract/git.ts:54` (`since` eines Worktrees), `src/shared/git/worktree-preselect.ts:67`, `src/shared/git/worktrees.ts:177`. Grep nach `folderStates|folderSummar|perFolder|environmentStates|attentionBy`: nur `src/shared/settings.ts` (andere Bedeutung, nicht weiter gelesen).
- interpretation: Kein Zeitpunkt „zuletzt gesehen“ je Ordner im Code.
- limitations: Andere Benennungen (deutsch, abgekürzt) nicht ausgeschlossen.

### FEASIBILITY-E09
- title: Port GitCli: benannte Befehle, commitLog nur base..branch, neuer Befehl braucht ADR
- source_url: repo:src/main/ports/git-cli.ts@1686c0ebeb815553756e73f4fd8f6945ad6ed982
- source_type: source-code
- publisher: Minimap
- published: 2026-12-14
- retrieved: 2026-12-14
- evidence_class: verified-fact
- origin_key: repo:src/main/ports/git-cli.ts@1686c0ebeb815553756e73f4fd8f6945ad6ed982
- duplicate_of: none
- confidence: high
- status: current
- iteration: ITER-01
- observed: Kopfkommentar: „Kein Commit, kein Merge, kein Push, kein Rebase ...; ein neuer Befehl braucht ein neues ADR“; `commitLog(repo, base, branch)`: „`git log ... --max-count=<MAX_DETAIL_COMMITS> ... <base>..<branch> --`: die neuesten Commits des Branches seit der Abzweigung“. ADR 0016 (docs/adr/0016-git-nur-fuer-worktrees.md), Folgen: „Neue Git-Befehle für einen neuen Zweck brauchen ein neues ADR“; Adapter `src/main/adapters/git-cli/git-cli.ts` mit `--no-show-signature`, `--no-ext-diff`, `--no-textconv`, Zeitlimit 10 s.
- interpretation: Commit-Liste des Hauptordners ist ein neuer Zweck; Sicherheitsflags sind Vorbild.
- limitations: ADR 0016 und Port in einem Kandidaten zusammengefasst, eine Herkunft (Repo).

### FEASIBILITY-E10
- title: InboxOverview.vue zeigt aktuelle Filterzahlen
- source_url: repo:src/renderer/src/components/agent-inbox/InboxOverview.vue@1686c0ebeb815553756e73f4fd8f6945ad6ed982
- source_type: source-code
- publisher: Minimap
- published: 2026-12-14
- retrieved: 2026-12-14
- evidence_class: verified-fact
- origin_key: repo:src/renderer/src/components/agent-inbox/InboxOverview.vue@1686c0ebeb815553756e73f4fd8f6945ad6ed982
- duplicate_of: none
- confidence: high
- status: current
- iteration: ITER-01
- observed: `const groups = ['needs', 'unread', 'running', 'failed'] as const`; Knöpfe `{{ t.inbox.filters[key] }} {{ lists[key].length }}`; Schließen über `memory.configure({ overview: false })`. Ticket `.scratch/agent-inbox/issues/46-v2-organisation-und-rueckkehruebersicht.md`: `stage: verify`, „Übersicht ohne Modellaufruf berechnen“.
- interpretation: „Rückkehrübersicht“ = Zählerband des heutigen Stands, kein Delta.
- limitations: keine.

### FEASIBILITY-E11
- title: Sessions-Daten: Übersichten aller Ordner bei offener Startseite, Worktree-Ordner nur bei beobachtendem Fenster
- source_url: repo:src/main/sessions/sessions.ts@1686c0ebeb815553756e73f4fd8f6945ad6ed982
- source_type: source-code
- publisher: Minimap
- published: 2026-12-14
- retrieved: 2026-12-14
- evidence_class: verified-fact
- origin_key: repo:src/main/sessions/sessions.ts@1686c0ebeb815553756e73f4fd8f6945ad6ed982
- duplicate_of: none
- confidence: high
- status: current
- iteration: ITER-01
- observed: Zeilen 74–79: `worktreeRootsOf`: „leer ohne Git und solange kein Fenster der Umgebung sie beobachtet“; Zeilen 331–345 `overviewsOf` über `recentEnvironments()`; Zeilen 387–407 `readListState`: bei offener Startseite `overviews: await overviewsOf(all, watched, desktop)`; `PUSH_DELAY_MS = 250`.
- interpretation: Jede Session-Änderung rechnet alle Ordner-Übersichten neu, solange die Startseite offen ist; Worktree-Sessions geschlossener Ordner werden nicht zugeordnet.
- limitations: Zuordnung über Arbeitsordner (`isSessionInside`) nicht im Detail gelesen; Worktrees innerhalb des Ordners würden ggf. doch zählen.

### FEASIBILITY-E12
- title: StartPage lädt Übersichten und folgt ihnen
- source_url: repo:src/renderer/src/components/start/StartPage.vue@1686c0ebeb815553756e73f4fd8f6945ad6ed982
- source_type: source-code
- publisher: Minimap
- published: 2026-12-14
- retrieved: 2026-12-14
- evidence_class: verified-fact
- origin_key: repo:src/renderer/src/components/start/StartPage.vue@1686c0ebeb815553756e73f4fd8f6945ad6ed982
- duplicate_of: none
- confidence: high
- status: current
- iteration: ITER-01
- observed: Zeilen 61–72: `const loaded = await api.sessions.overviews()`; Zeilen 106–111: `api.sessions.onOverviewsChanged(...)`; Zeile 44: `cards = computed(() => startCards(environments.value, overviews.value))`.
- interpretation: Die Startseite kennt keine Board-Daten.
- limitations: keine.

### FEASIBILITY-E13
- title: Board wird je Fenster beobachtet
- source_url: repo:src/main/workflow/watch.ts@1686c0ebeb815553756e73f4fd8f6945ad6ed982
- source_type: source-code
- publisher: Minimap
- published: 2026-12-14
- retrieved: 2026-12-14
- evidence_class: verified-fact
- origin_key: repo:src/main/workflow/watch.ts@1686c0ebeb815553756e73f4fd8f6945ad6ed982
- duplicate_of: none
- confidence: high
- status: current
- iteration: ITER-01
- observed: Zeilen 1–5: „Beobachtet je Fenster den Basisordner seiner Umgebung und meldet bei jeder Änderung den neuen Stand aller Features und Tickets. Dazu denselben Basisordner in jedem aktiven Worktree“; `COLLECT_MS = 120`, `HOLD_MS = 1_000`; Import `WindowPart`.
- interpretation: Für geschlossene Ordner gibt es keinen Board-Stand im Hauptprozess.
- limitations: keine.

### FEASIBILITY-E14
- title: Leser des Boards ohne Fenster, Gedächtnis mit 32 Schlüsseln
- source_url: repo:src/main/workflow/read.ts@1686c0ebeb815553756e73f4fd8f6945ad6ed982
- source_type: source-code
- publisher: Minimap
- published: 2026-12-14
- retrieved: 2026-12-14
- evidence_class: verified-fact
- origin_key: repo:src/main/workflow/read.ts@1686c0ebeb815553756e73f4fd8f6945ad6ed982
- duplicate_of: none
- confidence: high
- status: current
- iteration: ITER-01
- observed: Zeile 18 `MAX_FEATURES = 500`; Zeile 40 `MAX_REMEMBERED = 32`; Zeilen 231–236 `type ReadWorkflow = (files, environmentPath, root, options?) => Promise<WorkflowSnapshot>`; Zeilen 242–259 `createWorkflowReader` mit `remembered` je `environmentPath\0root`.
- interpretation: Board eines beliebigen Ordners lesbar, solange Konfiguration (Basisordner) bekannt ist; Gedächtnis reicht für bis zu 32 Ordner/Wurzeln.
- limitations: Kosten ohne Zeitmessung.

### FEASIBILITY-E15
- title: Ticket workflow-board/54: Leistungsvertrag für 400 Tickets
- source_url: repo:.scratch/workflow-board/issues/54-board-liest-gezielt.md@1686c0ebeb815553756e73f4fd8f6945ad6ed982
- source_type: internal-doc
- publisher: Minimap
- published: 2026-12-14
- retrieved: 2026-12-14
- evidence_class: verified-fact
- origin_key: repo:.scratch/workflow-board/issues/54-board-liest-gezielt.md@1686c0ebeb815553756e73f4fd8f6945ad6ed982
- duplicate_of: none
- confidence: medium
- status: current
- iteration: ITER-01
- observed: Zeile 29: „`readWorkflow` ... hält je Umgebung und Basisordner (höchstens 8) die geparsten Tickets“; Zeile 34: „erstes Lesen von 400 Tickets | 426 (1 `kind`, 17 `list`, 408 `readText`)“; Vertrag `tests/unit/main/workflow/read-performance.test.ts`.
- interpretation: Kaltes Lesen kostet etwa einen Aufruf je Ticket; „höchstens 8“ widerspricht dem Code (32, E14).
- limitations: Ticket-Text, älter als der Code; Code gilt.

### FEASIBILITY-E16
- title: Liste der zuletzt geöffneten Ordner ohne Obergrenze
- source_url: repo:src/main/environment/recent-environments.ts@1686c0ebeb815553756e73f4fd8f6945ad6ed982
- source_type: source-code
- publisher: Minimap
- published: 2026-12-14
- retrieved: 2026-12-14
- evidence_class: research-observation
- origin_key: repo:src/main/environment/recent-environments.ts@1686c0ebeb815553756e73f4fd8f6945ad6ed982
- duplicate_of: none
- confidence: medium
- status: current
- iteration: ITER-01
- observed: Grep nach `slice|MAX` in der Datei (79 Zeilen) am 2026-12-14: kein Treffer; `rememberEnvironment` setzt `entries: [{ path, openedAt: Date.now() }, ...entriesOf(current).filter(...)]`.
- interpretation: Die Zahl der Ordner der Startseite ist nicht begrenzt; Kosten je Ordner skalieren ungebremst.
- limitations: Eine Grenze an anderer Stelle (Oberfläche, `start-page.ts`) nicht geprüft.

### FEASIBILITY-E17
- title: StartPage im Einstieg, EnvironmentView nachgeladen
- source_url: repo:src/renderer/src/App.vue@1686c0ebeb815553756e73f4fd8f6945ad6ed982
- source_type: source-code
- publisher: Minimap
- published: 2026-12-14
- retrieved: 2026-12-14
- evidence_class: verified-fact
- origin_key: repo:src/renderer/src/App.vue@1686c0ebeb815553756e73f4fd8f6945ad6ed982
- duplicate_of: none
- confidence: high
- status: current
- iteration: ITER-01
- observed: Zeile 8: `import StartPage from './components/start/StartPage.vue'`; Zeile 26: `const EnvironmentView = defineAsyncComponent(() => import('./components/frame/EnvironmentView.vue'))`. `MainPages.vue` lädt `WorkflowView` und `InboxView` per `defineAsyncComponent`.
- interpretation: Code der Startseite zählt zum Einstieg, Seiten im Umgebungsfenster nicht.
- limitations: keine.

### FEASIBILITY-E18
- title: Einstiegsbudget
- source_url: repo:scripts/quality/entry-budget.json@1686c0ebeb815553756e73f4fd8f6945ad6ed982
- source_type: source-code
- publisher: Minimap
- published: 2026-12-14
- retrieved: 2026-12-14
- evidence_class: verified-fact
- origin_key: repo:scripts/quality/entry-budget.json@1686c0ebeb815553756e73f4fd8f6945ad6ed982
- duplicate_of: none
- confidence: high
- status: current
- iteration: ITER-01
- observed: `{ "eagerBytes": 872912, "tolerance": 0.1, "forbiddenPackages": ["@xyflow/vue", "shiki"] }`; `scripts/lib/entry-budget.mjs`: „Größere Teile per import() nachladen oder ... entry-budget.json anheben“.
- interpretation: Wachstum der Startseite ist budgetiert.
- limitations: Heutiger Abstand zum Budget nicht gemessen (kein Build ausgeführt).

### FEASIBILITY-E19
- title: openedAt wird beim Öffnen überschrieben
- source_url: repo:src/main/environment/open-environment.ts@1686c0ebeb815553756e73f4fd8f6945ad6ed982
- source_type: source-code
- publisher: Minimap
- published: 2026-12-14
- retrieved: 2026-12-14
- evidence_class: verified-fact
- origin_key: repo:src/main/environment/open-environment.ts@1686c0ebeb815553756e73f4fd8f6945ad6ed982
- duplicate_of: none
- confidence: high
- status: current
- iteration: ITER-01
- observed: Zeile 206: `rememberEnvironment(appData, resolved)`; in `recent-environments.ts` Zeile 62–64: `entries: [{ path, openedAt: Date.now() }, ...]`.
- interpretation: `openedAt` ist „zuletzt geöffnet“, nicht „zuletzt gesehen“.
- limitations: keine.

### FEASIBILITY-E20
- title: Muster für gespeicherte, tolerant gelesene Daten je Ordner
- source_url: repo:docs/architecture.md@1686c0ebeb815553756e73f4fd8f6945ad6ed982
- source_type: internal-doc
- publisher: Minimap
- published: 2026-12-14
- retrieved: 2026-12-14
- evidence_class: verified-fact
- origin_key: repo:docs/architecture.md@1686c0ebeb815553756e73f4fd8f6945ad6ed982
- duplicate_of: FEASIBILITY-E29
- confidence: high
- status: current
- iteration: ITER-01
- observed: Zeile 106: „Gemerkter Zustand der Oberfläche: über `api.*` in die App-Daten, nie `localStorage`“; Zeile 155: „Gespeicherte und fremde Dateien ... liest man mit Valibot-Schemas statt mit Casts: ungültige Teile fallen auf Vorgabewerte“.
- interpretation: Ein Abbild „zuletzt gesehen“ gehört in die App-Daten mit Schema.
- limitations: Abschnitt derselben Datei wie E29 (eigener origin_key mit Anker, aber gleiche Herkunft).

### FEASIBILITY-E21
- title: Session.lastActivity aus der Änderungszeit des Transkripts
- source_url: repo:src/shared/session.ts@1686c0ebeb815553756e73f4fd8f6945ad6ed982
- source_type: source-code
- publisher: Minimap
- published: 2026-12-14
- retrieved: 2026-12-14
- evidence_class: verified-fact
- origin_key: repo:src/shared/session.ts@1686c0ebeb815553756e73f4fd8f6945ad6ed982
- duplicate_of: none
- confidence: medium
- status: current
- iteration: ITER-01
- observed: Zeilen 111–115: `lastActivity: number` („Zeitpunkt der letzten Aktivität in Millisekunden“), `status?: SessionStatus`; `src/main/adapters/claude-data/transcripts.ts` Zeilen 243–245 lesen `mtimeMs`/`mtimeNs` der Transkripte.
- interpretation: „Seit dem Besuch aktiv/beendet“ ist für Sessions aus vorhandenen Feldern berechenbar.
- limitations: Dass `lastActivity` genau aus diesem `mtime` stammt, ist nur aus der Nähe der Stellen geschlossen, nicht durchverfolgt.

### FEASIBILITY-E22
- title: Erste Ansicht ist das Raster
- source_url: repo:src/renderer/src/stores/view.ts@1686c0ebeb815553756e73f4fd8f6945ad6ed982
- source_type: source-code
- publisher: Minimap
- published: 2026-12-14
- retrieved: 2026-12-14
- evidence_class: verified-fact
- origin_key: repo:src/renderer/src/stores/view.ts@1686c0ebeb815553756e73f4fd8f6945ad6ed982
- duplicate_of: none
- confidence: high
- status: current
- iteration: ITER-01
- observed: Zeile 75: `const view = shallowRef<View>({ kind: 'grid' })`; `src/renderer/src/stores/layout-memory.ts` Kopfkommentar: „lädt sie beim Öffnen der Umgebung als behaltene Anordnung (das Raster bleibt vorn)“.
- interpretation: Eine andere erste Ansicht ändert Store und Wiederherstellung.
- limitations: keine.

### FEASIBILITY-E23
- title: Fake-E2E-Dateien, die Raster oder Übersicht nennen
- source_url: repo:tests/e2e@1686c0ebeb815553756e73f4fd8f6945ad6ed982
- source_type: source-code
- publisher: Minimap
- published: 2026-12-14
- retrieved: 2026-12-14
- evidence_class: research-observation
- origin_key: repo:tests/e2e@1686c0ebeb815553756e73f4fd8f6945ad6ed982
- duplicate_of: none
- confidence: low
- status: current
- iteration: ITER-01
- observed: `grep -rlE "Raster|session-overview|SessionOverview" tests/e2e | wc -l` = 25 am 2026-12-14, etwa `tests/e2e/fake/02-umgebung-und-sessions.e2e.mjs`, `05-raster-und-terminal.e2e.mjs`.
- interpretation: Obergrenze der E2E-Dateien, die eine neue erste Ansicht treffen könnte.
- limitations: Nennung ist nicht Abhängigkeit vom ersten Bild; nicht einzeln geprüft.

### FEASIBILITY-E24
- title: Rezept „Ansicht im Hauptbereich“
- source_url: repo:docs/howto/ansicht-im-hauptbereich.md@1686c0ebeb815553756e73f4fd8f6945ad6ed982
- source_type: internal-doc
- publisher: Minimap
- published: 2026-12-14
- retrieved: 2026-12-14
- evidence_class: verified-fact
- origin_key: repo:docs/howto/ansicht-im-hauptbereich.md@1686c0ebeb815553756e73f4fd8f6945ad6ed982
- duplicate_of: none
- confidence: high
- status: current
- iteration: ITER-01
- observed: „Dateien ohne Tests, nachgezählt am 10. Dezember 2026 (technik/178): 3 Pflicht (Schritte 1 bis 3), 4 mit eigenem Auslöser, 6 mit Texten ... Mit ‚Gehe zu‘ ... (7 Pflicht) ... (8)“; „`EnvironmentView.vue`, `stores/view.ts`, `frame/main-view.ts`, `frame/view-history.ts` und `composables/use-view-history.ts` bleiben unberührt“; „das Ereignis `back` führt zurück ins Raster“.
- interpretation: Eine Seite ist billig; „erste Ansicht“ liegt außerhalb des Rezepts.
- limitations: keine.

### FEASIBILITY-E25
- title: Typ View und Verlauf
- source_url: repo:src/renderer/src/frame/view-history.ts@1686c0ebeb815553756e73f4fd8f6945ad6ed982
- source_type: source-code
- publisher: Minimap
- published: 2026-12-14
- retrieved: 2026-12-14
- evidence_class: verified-fact
- origin_key: repo:src/renderer/src/frame/view-history.ts@1686c0ebeb815553756e73f4fd8f6945ad6ed982
- duplicate_of: none
- confidence: high
- status: current
- iteration: ITER-01
- observed: Zeilen 32–41: `type View = { kind: 'grid' } | { kind: SimplePage } | { kind: 'worktree' ... } | { kind: 'features' ... } | { kind: 'board' ... } | { kind: 'open' ... } | { kind: 'detail' ... } | { kind: 'starting' ... }`; `MAX_ENTRIES = 50`.
- interpretation: Eine einfache Seite reiht sich ohne neue Art in Verlauf und Zurück/Vor ein.
- limitations: keine.

### FEASIBILITY-E26
- title: Commit c5227dfba agent-inbox/05 Leseseite für die Inbox
- source_url: repo:src/renderer/src/frame/pages.ts@c5227dfba
- source_type: source-code
- publisher: Minimap
- published: 2026-12-11
- retrieved: 2026-12-14
- evidence_class: verified-fact
- origin_key: repo:src/renderer/src/frame/pages.ts@c5227dfba
- duplicate_of: none
- confidence: medium
- status: current
- iteration: ITER-01
- observed: `git show --stat c5227dfba`: „25 files changed, 1540 insertions(+), 3 deletions(-)“, 2026-12-11, „agent-inbox/05: Leseseite für die Inbox ergänzen“; Dateien u. a. `src/renderer/src/frame/pages.ts` (2), `components/frame/MainPages.vue` (+8), `components/frame/SidebarViews.vue` (+14), `composables/use-sidebar-actions.ts` (+5), `stores/inbox.ts` (+51), sieben Komponenten unter `components/agent-inbox/` (InboxView.vue +174, InboxThreadList.vue +286 …), `shared/i18n/{de,en}/inbox.ts`, `tests/e2e/fake/40-agent-inbox-lesen.e2e.mjs` (+33), `InboxView.test.ts` (+141); keine Datei unter `src/main/` oder `src/shared/contract/`.
- interpretation: Vergleich für eine neue Seite nur in der Oberfläche, mit Zeile in der Seitenleiste.
- limitations: Zeilen enthalten Tests und zwei Beispieldateien unter `.minimap/`; die Inbox-Seite hat mehr eigene Komponenten als ein Dashboard aus vorhandenen Stores.

### FEASIBILITY-E27
- title: Commit 1453c0b6d Zustand des Checkouts in der Statusleiste
- source_url: repo:src/main/git/checkout-watch.ts@1453c0b6d
- source_type: source-code
- publisher: Minimap
- published: 2026-12-10
- retrieved: 2026-12-14
- evidence_class: verified-fact
- origin_key: repo:src/main/git/checkout-watch.ts@1453c0b6d
- duplicate_of: none
- confidence: medium
- status: current
- iteration: ITER-01
- observed: `git show --stat 1453c0b6d`: „46 files changed, 1359 insertions(+), 53 deletions(-)“, 2026-12-10, Betreff „app-rahmen/38: Zustand des Checkouts in der Statusleiste“; Dateien u. a. `docs/adr/0017-…` (+26), `fixtures/git/checkout-status.json` (+68), `src/main/git/checkout-watch.ts` (+141), `src/main/ports/git-cli.ts` (+22), `src/main/adapters/git-cli/git-cli.ts` (+19), Plattformdateien für den Start von `git` (`git-launch.ts` +110, `win32.ts`, `unix.ts`, `darwin.ts`), `src/shared/contract/git.ts`, `src/renderer/src/stores/git-checkout.ts` (+35), `EnvironmentStatusBar.vue`, rund 15 Testdateien. Die Ticketdatei im Commit heißt `issues/38-git-zustand-in-der-statusleiste.md`; ADR 0017 nennt „app-rahmen/48“.
- interpretation: Vergleich für einen neuen lesenden Git-Zweck mit Port, Lesefunktion, Vertrag und Anzeige.
- limitations: Ticketnummer im Commit (38) und im ADR (48) weichen ab; `git log --grep app-rahmen/48` fand nichts. Der Plattformteil (erster Start von `git`) entfiele bei einem weiteren Befehl.

### FEASIBILITY-E28
- title: Commits zu worktree-management/16 (Ansicht eines Worktrees)
- source_url: repo:src/shared/git/worktree-details.ts@1686c0ebeb815553756e73f4fd8f6945ad6ed982
- source_type: source-code
- publisher: Minimap
- published: 2026-12-12
- retrieved: 2026-12-14
- evidence_class: verified-fact
- origin_key: repo:src/shared/git/worktree-details.ts@1686c0ebeb815553756e73f4fd8f6945ad6ed982
- duplicate_of: none
- confidence: low
- status: current
- iteration: ITER-01
- observed: `git log --no-merges --grep="worktree-management/16" main`: 16 Commits von 2026-12-11 bis 2026-12-12; Summe der Einfügungen über alle Commits 2914 (Dateien je Commit addiert, nicht eindeutig).
- interpretation: Größerer Vergleich für eine Ansicht mit eigenen Git-Daten.
- limitations: Summe zählt Dateien mehrfach; Dauer ist bei agentischer Arbeit kein Aufwandsmaß.

### FEASIBILITY-E29
- title: Architekturregeln (Schichten, Ports, Ergebnisse, max-lines, fallow)
- source_url: repo:docs/architecture.md@1686c0ebeb815553756e73f4fd8f6945ad6ed982
- source_type: internal-doc
- publisher: Minimap
- published: 2026-12-14
- retrieved: 2026-12-14
- evidence_class: verified-fact
- origin_key: repo:docs/architecture.md@1686c0ebeb815553756e73f4fd8f6945ad6ed982
- duplicate_of: none
- confidence: high
- status: current
- iteration: ITER-01
- observed: Zeile 88 „Entscheidung ... reine Funktion in `src/shared`. Zeit kommt als Parameter“; Zeile 93 „`follow` ... oder `poll` ... keine eigene Schleife ... Kein Zustand auf Modulebene“; Zeile 98 „Komponenten rufen nur Einträge, die der Vertrag als lesend markiert (`reads: true`)“; Zeile 145 „`MAX_HEALTH_FINDINGS` ist 0“; Zeile 147 „ESLint meldet mehr als 400 Codezeilen je Datei unter `src/` ... als Fehler“; Zeile 167 Leistungsverträge `*.performance.test.ts`.
- interpretation: Rahmen für jede Umsetzung.
- limitations: Dokument beschreibt Stand 10.12.2026; Code an den geprüften Stellen stimmt überein.

### FEASIBILITY-E30
- title: Grobe Zählung der Codezeilen naheliegender Dateien
- source_url: repo:src/renderer/src/stores/view.ts@1686c0ebeb815553756e73f4fd8f6945ad6ed982
- source_type: source-code
- publisher: Minimap
- published: 2026-12-14
- retrieved: 2026-12-14
- evidence_class: research-observation
- origin_key: repo:src/renderer/src/stores/view.ts@1686c0ebeb815553756e73f4fd8f6945ad6ed982
- duplicate_of: FEASIBILITY-E22
- confidence: low
- status: current
- iteration: ITER-01
- observed: `grep -vE '^\s*$|^\s*(//|\*|/\*)' <datei> | wc -l` am 2026-12-14: `src/main/app/compose.ts` 398, `src/renderer/src/stores/view.ts` 386, `src/renderer/src/components/frame/EnvironmentView.vue` 369, `src/renderer/src/frame/main-view.ts` 357, `src/renderer/src/components/start/StartPage.vue` 352, `src/main/sessions/sessions.ts` 348, `SidebarViews.vue` 212. ESLint: `'max-lines': ['error', { max, skipBlankLines: true, skipComments: true }]`.
- interpretation: Wenig Platz in den Dateien, die eine erste Ansicht berühren würde.
- limitations: Eigene Näherung, nicht die ESLint-Zählung (mehrzeilige Kommentare, CSS in .vue anders gezählt); kein Lint-Lauf.

### FEASIBILITY-E31
- title: Takt der Checkout-Abfrage
- source_url: repo:src/main/git/checkout-watch.ts@1686c0ebeb815553756e73f4fd8f6945ad6ed982
- source_type: source-code
- publisher: Minimap
- published: 2026-12-14
- retrieved: 2026-12-14
- evidence_class: verified-fact
- origin_key: repo:src/main/git/checkout-watch.ts@1686c0ebeb815553756e73f4fd8f6945ad6ed982
- duplicate_of: none
- confidence: high
- status: current
- iteration: ITER-01
- observed: Zeile 27–28: „Der Grundabstand; ohne Änderung wächst er bis aufs Vierfache (`poll`)“, `const CHECK_MS = 2_000`; Zeile 86 `poll<CheckoutStatus | null>(...)`.
- interpretation: Git-Abfrage je offenem Fenster, nicht je bekanntem Ordner.
- limitations: keine.

### FEASIBILITY-E32
- title: Vorhandene Ports
- source_url: repo:src/main/ports@1686c0ebeb815553756e73f4fd8f6945ad6ed982
- source_type: source-code
- publisher: Minimap
- published: 2026-12-14
- retrieved: 2026-12-14
- evidence_class: research-observation
- origin_key: repo:src/main/ports@1686c0ebeb815553756e73f4fd8f6945ad6ed982
- duplicate_of: none
- confidence: medium
- status: current
- iteration: ITER-01
- observed: `ls src/main/ports` am 2026-12-14: u. a. `app-data.ts`, `claude-cli.ts`, `claude-data.ts`, `environment-files.ts`, `file-watcher.ts`, `git-cli.ts`, `git-files.ts`, `window-registry.ts`; keine Abhängigkeit in `package.json` für das Dashboard geprüft oder nötig.
- interpretation: Alle Datenquellen haben schon einen Port.
- limitations: `package.json` nicht vollständig gelesen.

### FEASIBILITY-E33
- title: Fortschritt je Feature als reines Modul der Oberfläche
- source_url: repo:src/renderer/src/workflow/feature-list.ts@1686c0ebeb815553756e73f4fd8f6945ad6ed982
- source_type: source-code
- publisher: Minimap
- published: 2026-12-14
- retrieved: 2026-12-14
- evidence_class: verified-fact
- origin_key: repo:src/renderer/src/workflow/feature-list.ts@1686c0ebeb815553756e73f4fd8f6945ad6ed982
- duplicate_of: none
- confidence: high
- status: current
- iteration: ITER-01
- observed: Zeilen 31–56: „Die Zähler eines Features. `done` und `stuck` sind die Anteile geschlossener und blockierter Tickets an den nicht archivierten, für den Fortschrittsbalken.“; `export function featureStats(visible, ticketsOf, all): Map<string, FeatureStats>` mit `open, blocked, closed, archived, total, done, stuck`.
- interpretation: Board-Fortschritt ist im Umgebungsfenster schon berechnet; für den Hauptprozess müsste die Funktion nach `src/shared`.
- limitations: Grep nach `progress|Fortschritt|closedCount|doneCount` fand sonst nur `src/shared/workflow/prompt.ts` (anderer Sinn).

### FEASIBILITY-E34
- title: Inbox merkt gesehene IDs; Dateien der App-Daten
- source_url: repo:src/shared/agent-inbox/view-memory.ts@1686c0ebeb815553756e73f4fd8f6945ad6ed982
- source_type: source-code
- publisher: Minimap
- published: 2026-12-14
- retrieved: 2026-12-14
- evidence_class: research-observation
- origin_key: repo:src/shared/agent-inbox/view-memory.ts@1686c0ebeb815553756e73f4fd8f6945ad6ed982
- duplicate_of: none
- confidence: medium
- status: current
- iteration: ITER-01
- observed: `view-memory.ts` Zeile 55 `seen: ids`, Zeile 69 `v.object({ kind: v.literal('read'), ids, read: v.boolean() })`, Zeile 122 `seen: withIds(memory.seen, change.ids, change.read)`. `src/main/ports/app-data.ts` Zeilen 8–24: `APP_FILES` = settings, windowState, environments, newSession, workflow, startedFrom, layouts, workspaceLibrary, worktrees, worktreeSetup, inboxDeferrals, inboxBackground, inboxView, inboxTemplates, inboxDrafts, recentItems; geprüft am 2026-12-14, Commit 1686c0eb.
- interpretation: Es gibt gesehene IDs je Inbox-Unterhaltung, aber keine Datei mit einem Besuchszeitpunkt je Ordner.
- limitations: `inbox-view.json` nicht im Einzelnen gelesen.

## Assumptions spotted

- [hypothesis] A-02: "What needs me" is already reasonably served by grid, sidebar counts and the start page; the dashboard's added value lies mainly in return orientation and cross-artefact links. - untested by FEASIBILITY-F04
- [hypothesis] A-03: A dashboard as the first view does not slow the most frequent path (open folder → continue a session / jump to the waiting one). - untested by FEASIBILITY-F10, FEASIBILITY-F18
- [hypothesis] A-04: The dashboard can be composed from data Minimap already has or reads (session status, board, git checkout state, worktrees, inbox) without model calls, Claude hooks or changes to Claude's configuration. - supported by FEASIBILITY-F01, FEASIBILITY-F02 (die Module „zuletzt geänderte Tickets, Dateien, Commits“ widerlegt FEASIBILITY-F03)
- [hypothesis] A-05: A cross-project overview on the start page is wanted: users run agents in several folders at once. - untested by FEASIBILITY-F05
- [hypothesis] A-06: A clear IA split is possible so that the dashboard does not duplicate Workspace, grid, board or inbox. - untested by FEASIBILITY-F10, FEASIBILITY-F19
- [hypothesis] A-07: The start page window can get per-folder board/ticket data at acceptable cost (today it only knows the session summary per folder). - supported by FEASIBILITY-F06 (bedingt: einmal lesen statt beobachten; Bestätigung durch SP1 in FEASIBILITY-F18)
- [hypothesis] A-09: "Changes since last visit" can be computed reliably from files with a locally stored last-seen time, without tracking beyond that. - supported by FEASIBILITY-F09 (für Sessions, Worktrees, Tickets; für Commits und Dateien widerlegen FEASIBILITY-F03 und FEASIBILITY-F08)
- [hypothesis] new: Ein „Besuch“ lässt sich technisch eindeutig bestimmen (Fenster schließen, Fokus verlieren oder Seite verlassen); sonst ist „seit dem letzten Besuch“ beliebig. - kind: feasibility - importance: high - evidence: none
- [hypothesis] new: Die Prüfspalte lässt sich je Ordner aus der Board-Konfiguration bestimmen, auch wenn Spalten umbenannt sind. - kind: feasibility - importance: medium - evidence: some
- [hypothesis] new: Für „seit letztem Besuch“ bei Tickets genügt ein Abbild `{path, stage, hash}`; wer die Änderung machte (Agent oder Mensch), muss niemand wissen. - kind: desirability - importance: medium - evidence: none

## Open questions

- Wie viele Aufrufe und welche Zeit kostet das einmalige Lesen der Boards aller zuletzt geöffneten Ordner beim Erscheinen der Startseite (10 Ordner, 400–800 Tickets)? - would be answered by: Spike SP1 mit dem Zähler aus `tests/unit/main/workflow/read-performance.test.ts`
- Wann gilt ein Ordner als „gesehen“ (Fokus, Blur, Schließen, Seite „Projekt“ angesehen), und welches Abbild wird gespeichert? - would be answered by: Spike SP2 mit Fixtures, Entscheidung im Grilling
- Hängen die 25 E2E-Dateien, die Raster oder Übersicht nennen, am Raster als erster Ansicht? - would be answered by: Spike SP3 (Durchsicht der Fälle) oder Klickdummy
- Soll Minimap Commits des Hauptordners lesen (neues ADR zu `git log`), oder reicht der Zustand des Checkouts? - would be answered by: Spike SP4, Produktentscheidung
- Zählt `overviewOf` Sessions in Worktrees innerhalb des Ordners auch bei geschlossenem Fenster (Zuordnung über Arbeitsordner)? - would be answered by: Lesen von `isSessionInside` in `src/main/sessions/session-list.ts` oder Test
- Welcher Abstand bleibt heute zum Einstiegsbudget (872 912 Bytes + 10 %)? - would be answered by: `npm run build` und `npm run budget` (in dieser Recherche nicht erlaubt)

## Sources unavailable

- npm run build / npm run budget / ESLint-Lauf: nicht erlaubt in dieser Recherche (keine Build-Skripte), daher keine gemessenen Bytes und keine ESLint-Zeilenzahl.
