---
id: STG-ITER-01-product-fit
type: staging
title: "Staging ITER-01: product-fit"
status: complete
agent: product-fit
iteration: ITER-01
attempt: 1
tags: []
---

# Staging ITER-01: product-fit

## Scope covered

- Questions: Q-product-fit-01, Q-product-fit-02, Q-product-fit-03, Q-product-fit-04, Q-product-fit-05, S01, S02, S03, S04, S05, S06, S07, S08
- Queries:
  - Q-product-fit-01 | repository | read .scratch/projekt-dashboard/spec.md, PRODUCT.md | 2026-12-14 | read 2, relevant 2 | answered
  - Q-product-fit-01 | repository | read src/renderer/src/frame/pages.ts; ls src/renderer/src/components/{start,frame,sessions,workflow} | 2026-12-14 | read 2, relevant 2 | answered
  - Q-product-fit-01 | repository | read src/renderer/src/components/frame/SidebarViews.vue; grep "kind: 'grid'\|initialView\|defaultView" src/renderer/src | 2026-12-14 | read 2, relevant 2 | answered
  - Q-product-fit-01 | repository | read src/renderer/src/stores/view.ts (60-120, 198-212); src/renderer/src/components/frame/EnvironmentView.vue (140-200) | 2026-12-14 | read 2, relevant 2 | answered
  - Q-product-fit-01 | repository | read src/renderer/src/components/start/RecentCard.vue; src/shared/session.ts (72-90) | 2026-12-14 | read 2, relevant 2 | answered
  - Q-product-fit-01 | repository | grep needsYouTotal src/renderer/src/stores/workflow-sessions.ts; read EpicStand.vue | 2026-12-14 | read 2, relevant 2 | answered
  - Q-product-fit-01 | repository | grep "'verify'" src --include=*.ts --include=*.vue; read src/shared/workflow/config.ts (25-80) | 2026-12-14 | read 1, relevant 1 | answered
  - Q-product-fit-01 | repository | read src/renderer/src/components/agent-inbox/InboxOverview.vue; git merge-base --is-ancestor 5cae36932 HEAD | 2026-12-14 | read 1, relevant 1 | answered
  - Q-product-fit-01 | repository | read src/renderer/src/components/frame/EnvironmentStatusBar.vue; src/renderer/src/components/sessions/OverviewTop.vue; StatusCounts.vue; WorktreeList.vue; grep tabs SidePanel.vue | 2026-12-14 | read 5, relevant 4 | answered
  - Q-product-fit-01 | repository | grep "setTitle\|setOverlayIcon\|setBadge" src/main; .scratch/sessions/issues/05-benachrichtigungen.md | 2026-12-14 | read 2, relevant 1 | answered
  - Q-product-fit-02 | repository | read PRODUCT.md (Principles, Capabilities and Constraints, Brand Commitments) | 2026-12-14 | read 1, relevant 1 | answered
  - Q-product-fit-02 | repository | read docs/adr/0016-git-nur-fuer-worktrees.md; grep docs/adr/0017-git-status-in-der-statusleiste.md | 2026-12-14 | read 2, relevant 2 | answered
  - Q-product-fit-02 | repository | read .scratch/kosten/spec.md; ls .scratch/kosten/issues + Status lines | 2026-12-14 | read 11, relevant 1 | answered
  - Q-product-fit-02 | repository (disconfirming) | grep -i "dashboard" .scratch --include=*.md; git log --oneline -i --grep=dashboard | 2026-12-14 | read 2, relevant 1 | answered
  - Q-product-fit-03 | tracker | Status/stage loop over .scratch/app-rahmen/issues/*.md (with **Status:**) | 2026-12-14 | read 63, relevant 13 | answered
  - Q-product-fit-03 | tracker | read .scratch/app-rahmen/issues/20-startseite-ueberarbeitet.md, 43-anordnung-je-umgebung-merken.md | 2026-12-14 | read 2, relevant 2 | answered
  - Q-product-fit-03 | tracker | read .scratch/agent-inbox/issues/46-v2-organisation-und-rueckkehruebersicht.md; grep Q40/Q129 .scratch/agent-inbox/specs/agent-inbox-v2.md; grep dashboard .scratch/agent-inbox/spec.md | 2026-12-14 | read 3, relevant 3 | answered
  - Q-product-fit-03 | tracker | spec heads + issue counts of always-on-agents, session-templates, workflow-board, sessions, worktree-management, suche, agent-and-session-organization, git, setup-onboarding, design-studio, native-agent-sessions, dreaming-and-agentic-improvement, verified-delivery | 2026-12-14 | read 13, relevant 5 | answered
  - Q-product-fit-03 | tracker | read .scratch/always-on-agents/spec.md; Status lines of always-on-agents, suche, git, kosten, setup-onboarding, verified-delivery issues | 2026-12-14 | read 40, relevant 4 | answered
  - Q-product-fit-03 | repository | grep -rli "autopilot" src; grep "waechter\|auto-ticket" src/main | 2026-12-14 | read 2, relevant 1 | answered
  - Q-product-fit-03 | tracker (disconfirming) | grep -i "Rückkehr\|zuletzt gesehen\|last seen\|Was ist neu\|activity feed" .scratch --include=*.md | 2026-12-14 | read 25, relevant 2 | answered
  - S03 | repository | git branch -a; git log main..<branch> + git diff --stat for feature/sidepanel-redesign, worktree-user-tasks, worktree-worktree-ansicht-redesign, feature/native-agent-sessions, codex/wave-a-stabilisierung | 2026-12-14 | read 5, relevant 3 | answered
  - S03 | repository | git show feature/sidepanel-redesign:.scratch/app-rahmen/research/seitenleiste-links/dossier.md (head) | 2026-12-14 | read 1, relevant 1 | answered
  - Q-product-fit-04 | repository | read docs/user-flows.md (grep Raster/Startseite/Standard) | 2026-12-14 | read 1, relevant 1 | answered
  - Q-product-fit-04 | repository | grep "Merken je Umgebung" .scratch/app-rahmen/specs/felder.md; grep decisions 11/12 in issues/36 | 2026-12-14 | read 2, relevant 2 | answered
  - Q-product-fit-04 | repository | grep "Neustart\|beim Öffnen\|erste Ansicht" .scratch/app-rahmen/specs/*.md issues 30, 44, 56-61 | 2026-12-14 | read 10, relevant 1 | answered
  - Q-product-fit-04 | repository (disconfirming) | grep "parked.value =\|openActive\|restoreParked" src/renderer/src (does anything open the workspace on window start?) | 2026-12-14 | read 2, relevant 1 | answered
  - Q-product-fit-04 | repository | read docs/howto/ansicht-im-hauptbereich.md; src/renderer/src/frame/view-history.ts (20-45) | 2026-12-14 | read 2, relevant 2 | answered
  - Q-product-fit-05 | repository | read GLOSSARY.md (5-48, 120-160, 226-250); grep -n "bersicht" GLOSSARY.md | 2026-12-14 | read 1, relevant 1 | answered
  - Q-product-fit-05 | repository | grep -rn "bersicht\|dashboard\|Startseite\|Rückkehr" src/shared/i18n/de; grep -i "overview\|dashboard\|start page\|welcome" src/shared/i18n/en | 2026-12-14 | read 9, relevant 6 | answered
  - S05 | repository | grep -rln "lastSeen\|seenAt\|lastVisit\|lastOpened\|openedAt" src/shared src/main | 2026-12-14 | read 5, relevant 1 | answered
  - S08 | repository | git log --oneline -i --grep="Übersicht\|uebersicht"; git tag | 2026-12-14 | read 8, relevant 2 | answered
- Sources read: PRODUCT.md, GLOSSARY.md, docs/user-flows.md, docs/howto/ansicht-im-hauptbereich.md, docs/adr/0016, docs/adr/0017, docs/agents/issue-tracker.md (state rule), .scratch/projekt-dashboard/spec.md, .scratch/app-rahmen (issues 03, 20, 30, 43, 44, 56-61, specs/felder.md), .scratch/agent-inbox (spec.md, specs/agent-inbox-v2.md, issues/46), .scratch/kosten/spec.md, .scratch/always-on-agents/spec.md, spec heads of 13 further areas, Status lines of about 120 tickets, src (pages.ts, view.ts, view-history.ts, EnvironmentView.vue, SidebarViews.vue, SidePanel.vue, OverviewTop.vue, StatusCounts.vue, RecentCard.vue, session.ts, workflow-sessions.ts, workflow/config.ts, EpicStand.vue, InboxOverview.vue, EnvironmentStatusBar.vue, WorktreeList.vue, electron/windows.ts, i18n de/en), git history and branches, dossier on branch feature/sidepanel-redesign.
- Negative results: "dashboard" in GLOSSARY.md, src/shared/i18n/de und en: kein Treffer; in .scratch nur agent-inbox/spec.md:390 und projekt-dashboard; git log --grep=dashboard nur 1686c0ebe. "'verify'" in src: nur src/shared/workflow/config.ts:31 und :75 (keine Zählung von Tickets in der Prüfspalte). "waechter|auto-ticket" in src/main: kein Treffer (Autopilot-Wächter nicht gebaut). Kein Code, der beim Öffnen eines Fensters die gemerkte Anordnung als erste Ansicht zeigt (nur `offerRemembered` → `parked`). Kein Release-Tag (`git tag` leer). Kein „zuletzt gesehen“-Zeitpunkt je Ordner außer `openedAt` der zuletzt geöffneten Ordner.
- Stop: answered, ca. 45 von 50 Suchen, ca. 55 von 60 Quellen, ca. 38 von 40 Minuten

## Findings

### PRODUCT-FIT-F01 Startseite zeigt je Ordner nur Session-Zahl und dringendsten Status
- kind: product-fit
- statement: [observation] Die Startseite (implemented-unreleased, Basis repo:.scratch/app-rahmen/issues/20-startseite-ueberarbeitet.md@1686c0ebeb815553756e73f4fd8f6945ad6ed982 mit Status ready-for-human und einem offenen Kriterium „Im Fenster geprüft“, Stand 2026-12-14) listet die zuletzt geöffneten Ordner als Karten mit Name, Pfad, Zahl der Sessions, dem dringendsten Status als Wort und der Zeit des letzten Öffnens; eine Karte mit „braucht dich“ ist gelb hervorgehoben, darüber steht „N Ordner brauchen dich“. Das Datenmodell je Ordner ist nur `SessionOverview { count, status? }`: keine Tickets, kein Board-Stand, kein „läuft“-Zähler, keine Worktrees. Ebene (b) des Dashboards baut also auf einer Karte auf, die „braucht dich“ je Ordner schon zeigt; neu wären „was läuft“ als Zahl und der Board-Stand.
- evidence: E-002, PRODUCT-FIT-E07, PRODUCT-FIT-E08
- confidence: high
- notes: answers: Q-product-fit-01, S02; assumption: A-02 supports; assumption: A-07 neutral; Überschneidung mit Ebene (b): Hervorhebung und „N Ordner brauchen dich“ existieren schon

### PRODUCT-FIT-F02 Erste Ansicht im Umgebungsfenster ist das Raster „Alle Sessions“ mit Statuszählern
- kind: product-fit
- statement: [observation] Im Umgebungsfenster (implemented-unreleased, Stand 2026-12-14) führt die Seitenleiste über dem Session-Baum zu Workspace (mit Zahl der Felder), Alle Sessions (Zahl der Sessions), Feature Backlog (mit „n braucht dich“ statt der Feature-Zahl) und Inbox. Die Hauptansicht startet als `{ kind: 'grid' }`. Der Kopf von „Alle Sessions“ trägt „Workspace öffnen“ (mit Miniatur, wenn eine Anordnung gemerkt ist), „Beendet“, „Archiv“ und Zähler je Status, die das Raster filtern. „Was braucht dich“ und „was läuft“ beantwortet für Sessions also heute schon die erste Ansicht; ein Dashboard-Modul „braucht dich / läuft“ für Sessions verdoppelt die Statuszähler des Rasters.
- evidence: E-003, E-004, PRODUCT-FIT-E02, PRODUCT-FIT-E09
- confidence: high
- notes: answers: Q-product-fit-01, S02, S07; assumption: A-02 supports; assumption: A-06 neutral

### PRODUCT-FIT-F03 Board zählt nur Sessions, die dich brauchen; Tickets in der Prüfspalte zählt niemand
- kind: product-fit
- statement: [observation] Der Zähler „braucht dich“ an Feature Backlog und Board zählt Tickets, deren verknüpfte Session dich braucht (`needsYouTotal` über `featureAttention`), und der Stand eines Epics oder Features zeigt offen, blockiert und geschlossen als Balken und Zahl (beides implemented-unreleased, Stand 2026-12-14). Eine Zählung der Tickets, die in der Prüfspalte („Nachprüfen“, Standard-ID `verify`) auf eine Abnahme warten, gibt es im Code nicht: `'verify'` kommt in `src` nur in der Standardkonfiguration vor. Das Spec-Modul „Tickets in Nachprüfen“ wäre damit ein neues Signal und keine Verdopplung, das einzige Dashboard-Element dieser Art, das heute in keiner Ansicht als Zahl steht.
- evidence: PRODUCT-FIT-E10, PRODUCT-FIT-E11, PRODUCT-FIT-E12
- confidence: high
- notes: answers: Q-product-fit-01, S02, S07; assumption: A-02 supports; assumption: A-06 supports; Prüfspalten sind je Umgebung einstellbar (GLOSSARY „Spalte“), ein Zähler muss die Prüfspalten aus der Konfiguration lesen, nicht `verify` fest

### PRODUCT-FIT-F04 Rückkehrübersicht der Inbox ist gebaut und zeigt Zähler, keine Änderungen seit dem letzten Besuch
- kind: product-fit
- statement: [observation] Die „Rückkehrübersicht“ der Inbox (Ticket agent-inbox/46, stage verify, Commits 5cae36932 und ba743b56b sind Vorfahren von HEAD; also implemented-unreleased, Stand 2026-12-14, abweichend vom Paket, das in-development nennt) ist eine schließbare Leiste über der Inbox-Liste mit vier verlinkten Zählern (Braucht dich, Ungelesen, Läuft, Fehlgeschlagen), ohne Modellaufruf berechnet (Q129). Sie zeigt Bestände, nicht „was hat sich seit meinem letzten Blick geändert“, und gilt nur für Inbox-Unterhaltungen. Sie ist das nächste Vorbild für Rückkehr-Orientierung im Produkt und belegt das Muster „verlinkte Zähler, deterministisch, schließbar“.
- evidence: E-006, PRODUCT-FIT-E13, PRODUCT-FIT-E14
- confidence: high
- notes: answers: Q-product-fit-01, Q-product-fit-03, S02, S04; assumption: A-02 supports; assumption: A-09 neutral; Paket-Angabe „in-development“ widerspricht dem Code-Stand

### PRODUCT-FIT-F05 Worktrees-Reiter und Worktree-Ansicht zeigen Commits und Dateien je Worktree
- kind: product-fit
- statement: [observation] Der Reiter „Worktrees“ der Seitenleiste listet Hauptordner und Worktrees (neueste zuerst, „Zusammengeführt (n)“, „Kein Git“ ohne Git); die Ansicht eines Worktrees liest Commits und Dateien seit der Abzweigung (`log <basis>..<branch>`, nur bei offener Ansicht). Beides implemented-unreleased, Stand 2026-12-14. Ein Dashboard-Modul „zuletzt geänderte Worktrees“ überschneidet sich mit diesem Reiter; „Commits“ gibt es heute nur je Worktree, nicht für den Hauptordner.
- evidence: PRODUCT-FIT-E15, PRODUCT-FIT-E16
- confidence: high
- notes: answers: Q-product-fit-01, S02; assumption: A-04 neutral; related: PRODUCT-FIT-F09

### PRODUCT-FIT-F06 Statusleiste, Titelzeile und Taskleiste tragen Git-Zustand, Ordner und „braucht dich“-Signal
- kind: product-fit
- statement: [observation] Die Statusleiste zeigt Pfad, Git-Branch, Zustand des Checkouts (sauber oder Änderungen, Konflikte, voraus und zurück, laufender Rebase oder Merge) und den Namen der aktiven Workspace-Ansicht; die Titelzeile trägt Zurück und Vor, Umschalter des Ordners, „Projekt einrichten …“ und die Suche; das Fenster setzt ein Overlay-Symbol in der Taskleiste und unter macOS ein Dock-Badge. Alles implemented-unreleased, Stand 2026-12-14. Ein Dashboard-Modul „Git-Zustand“ verdoppelt die Statusleiste.
- evidence: PRODUCT-FIT-E17, E-008, PRODUCT-FIT-E01, PRODUCT-FIT-E18
- confidence: high
- notes: answers: Q-product-fit-01, S02

### PRODUCT-FIT-F07 Verknüpfung Ticket ↔ Session gibt es schon im Session-Baum
- kind: product-fit
- statement: [observation] Der Session-Baum (Reiter „Sessions“ der Seitenleiste, implemented-unreleased, Stand 2026-12-14) ordnet Sessions unter Feature und Ticket, gestartete unter ihrer startenden Session; Worktrees zeigen ihre Sessions als eigene Ansicht (`{ kind: 'worktree' }`). Die artefaktübergreifende Verknüpfung, die A-02 als Mehrwert des Dashboards nennt, ist für Ticket ↔ Session also schon gebaut; neu wären nur Verknüpfungen zu geänderten Dateien und Commits.
- evidence: PRODUCT-FIT-E01, PRODUCT-FIT-E06
- confidence: medium
- notes: answers: Q-product-fit-01, S02; assumption: A-02 contradicts (teilweise: Verknüpfung Ticket ↔ Session existiert)

### PRODUCT-FIT-F08 Vision trägt „was dich braucht zuerst“ und „ein Bild des Projekts“, schweigt zu „seit dem letzten Besuch“
- kind: product-fit
- statement: [inference] PRODUCT.md stützt das Ziel des Dashboards: „Success means a developer sees at once what needs them, whether a session or a ticket, picks up exactly there“, Prinzip 2 „Every view answers ‚where am I needed?‘ before anything else“ und Positionierung „One picture of the project. Files, documentation, backlog and all sessions of a folder are one view“. Das Wort „ticket“ im Erfolgssatz stützt das neue Signal „Tickets in Nachprüfen“ (F03). Zur Rückkehr-Orientierung („was hat sich geändert, seit ich weg war“) und zu einer ordnerübergreifenden Übersicht sagen die Vision-Texte nichts; dort ist die Passung offen, nicht belegt.
- evidence: E-001
- confidence: medium
- notes: answers: Q-product-fit-02, S01; assumption: A-01 neutral; assumption: A-05 neutral; Vision ist für Sessions schon durch das Raster eingelöst (F02)

### PRODUCT-FIT-F09 Modul „letzte Commits“ des Hauptordners braucht ein neues ADR
- kind: risk
- statement: [observation] ADR 0016 erlaubt `git` nur für Worktrees, ADR 0017 zusätzlich `git status` für die Statusleiste, nur lesend; beide sagen: „Neue Git-Befehle außerhalb der Listen von ADR 0016 und diesem ADR brauchen weiter ein neues ADR“ bzw. „Neue Git-Befehle für einen neuen Zweck brauchen ein neues ADR“. `git log` ist nur als `<basis>..<branch>` in der offenen Worktree-Ansicht erlaubt. Eine Liste der jüngsten Commits des Hauptordners auf dem Dashboard ist ein neuer Zweck und widerspricht dem heutigen Stand; „PRODUCT.md: no Git interface“ gilt weiter.
- evidence: PRODUCT-FIT-E15, E-008, E-001
- confidence: high
- notes: answers: Q-product-fit-02, S05, S08; assumption: A-04 contradicts (für Commits des Hauptordners); Worktree-Commits über die vorhandene Ansicht bleiben im erlaubten Rahmen

### PRODUCT-FIT-F10 Kosten- oder Token-Modul widerspricht PRODUCT.md und der Kosten-Entscheidung
- kind: risk
- statement: [observation] PRODUCT.md nennt unter „Not in version 1“ ausdrücklich „no cost or token display“; der geplante Bereich `kosten` (alle zehn Tickets needs-triage, also planned, Stand 2026-12-14) hat entschieden, dass Kosten „nur in eigenen Ansichten“ stehen und Raster, Kacheln, Seitenleiste, Board und Ticket-Details „ohne Beträge“ bleiben, ohne Budgets und Warnungen. Ein Kosten- oder Verbrauchsmodul auf dem Dashboard widerspräche beidem.
- evidence: E-001, E-007
- confidence: high
- notes: answers: Q-product-fit-02, Q-product-fit-03, S04; assumption: A-08 supports (keine Vanity-Metriken)

### PRODUCT-FIT-F11 „braucht dich“ ist ein Session-Status; Spec dehnt das Wort auf Tickets in Nachprüfen
- kind: product-fit
- statement: [inference] GLOSSARY.md definiert Status als „Was eine Session gerade tut“ mit genau vier Wörtern (braucht dich, frei, läuft, beendet); das Paket nennt „bereit“, das Glossar „frei“ (englisch *ready*). Die Spec führt unter „was dich braucht“ „Sessions, Tickets in Nachprüfen“. Ein Ticket hat aber einen Triage-Status und eine Spalte, keinen Session-Status. Zeigt das Dashboard Tickets in Nachprüfen unter „braucht dich“, dehnt es ein festes Wort; die Ruhe-Regel „Gelb heißt nur ‚braucht dich‘“ (app-rahmen/20) würde auf eine zweite Bedeutung ausgeweitet. Das braucht eine Glossar-Entscheidung oder ein eigenes Wort.
- evidence: PRODUCT-FIT-E01, PRODUCT-FIT-E19, E-002
- confidence: medium
- notes: answers: Q-product-fit-02, Q-product-fit-05; assumption: A-08 neutral

### PRODUCT-FIT-F12 Frühere Entscheidung: „kein neues globales Dashboard“ (Inbox)
- kind: product-fit
- statement: [inference] Die Spec der Agent Inbox hält fest: „Die Agent Inbox wird eine eigene Hauptansicht im Umgebungsfenster … ‚Was dich braucht‘ springt in die relevante Nachricht und nutzt den bestehenden Attention-Aggregator … kein neues globales Dashboard.“ Das ist die einzige frühere Aussage zu einem Dashboard im Repository; sie lehnt ein globales Dashboard für die Inbox ab und verweist auf die vorhandene Aufmerksamkeits-Bündelung. Sie bindet das Projekt-Dashboard nicht, zeigt aber eine Linie gegen eine zusätzliche Sammelansicht.
- evidence: PRODUCT-FIT-E20, PRODUCT-FIT-E21
- confidence: medium
- notes: answers: Q-product-fit-03, S08; assumption: A-06 neutral

### PRODUCT-FIT-F13 Autopilot (geplant) erzeugt Tickets in der Prüfspalte und ein eigenes Lauf-Protokoll
- kind: dependency
- statement: [inference] Der Bereich `always-on-agents` (Autopilot; Tickets 02–08 ready-for-agent, 09 needs-triage, Wächter-Code nicht vorhanden, also planned, Stand 2026-12-14) beendet jeden Lauf mit dem Ticket in der Prüfspalte, führt einen lokalen „Verlauf“ der Läufe (Ticket, Session, Worktree, Ergebnis als Wort), bekommt einen Knopf mit Zustand als Wort im Kopf von „Alle Sessions“ und will „keine neue Benachrichtigung“ (Q18, Q20, Q21). Kommt der Autopilot, wächst die Zahl der Tickets in Nachprüfen, die man nach einer Abwesenheit sehen will; das stärkt das Dashboard-Signal aus F03. Zugleich wäre ein „was ist passiert“-Modul eine zweite Sicht auf den Autopilot-Verlauf.
- evidence: PRODUCT-FIT-E22, PRODUCT-FIT-E23
- confidence: medium
- notes: answers: Q-product-fit-03, S03, S04, S05; assumption: A-02 supports; Beziehung: depended on by (Dashboard-Nutzen steigt mit Autopilot), Überschneidung mit Verlauf Q21

### PRODUCT-FIT-F14 Suche zeigt „zuletzt verwendet“, auch auf der Startseite
- kind: scope
- statement: [observation] Die App-Suche (Tickets suche/02–08 und 10 stage verify, Code auf main, also implemented-unreleased, Stand 2026-12-14) zeigt ohne Eingabe je Kategorie die fünf zuletzt verwendeten Elemente des Ordners; auf der Startseite die zuletzt geöffneten Ordner. Ein Dashboard-Modul „zuletzt bearbeitet“ überschneidet sich damit.
- evidence: E-005
- confidence: medium
- notes: answers: Q-product-fit-03, S04; assumption: A-06 neutral

### PRODUCT-FIT-F15 Parallele IA-Arbeit an Seitenleiste und Navigation auf Branches
- kind: dependency
- statement: [inference] Auf Branches, nicht auf main (in-development, Stand 2026-12-14): `feature/sidepanel-redesign` (Commit 2708de2e2) enthält ein Research-Dossier „Linke Seitenleiste grundsätzlich neu gestalten“ (recommendation research-more, status in-review) mit Varianten „Zwei Zonen“ und „Orte oben, Inhalt folgt dem Ort“; dieselben Branches ändern `SidebarViews.vue`, `pages.ts` und `stores/view.ts`, die Dateien, an denen auch ein Dashboard als erste Ansicht hinge. Weitere Branches: `worktree-worktree-ansicht-redesign` (Recherche Worktree-Ansicht) und `worktree-user-tasks` (neuer Bereich „todos“, persönliche Todo-Liste). Dashboard und Seitenleisten-Redesign entscheiden über dieselbe Frage, wo „wo bin ich, was braucht mich“ steht; ohne Abstimmung drohen zwei konkurrierende Antworten.
- evidence: PRODUCT-FIT-E24, PRODUCT-FIT-E25
- confidence: medium
- notes: answers: Q-product-fit-03, S03, S05; Beziehung: conflicts / depends on (IA der Seitenleiste)

### PRODUCT-FIT-F16 Raster als erste Ansicht ist eine dokumentierte Entscheidung
- kind: product-fit
- statement: [observation] Die Felder-Spec sagt „Beim Öffnen einer Umgebung erscheint das Raster. Die gemerkte Anordnung steht bereit“; app-rahmen/43 hat das als erfülltes Kriterium „Nach einem Neustart der App zeigt die Umgebung zuerst das Raster“ (E2E); user-flows nennt das Raster „Standard im Umgebungsfenster“. Der Code folgt dem: Der View-Store startet mit `{ kind: 'grid' }`, die gemerkte Anordnung geht nur nach `parked` (`offerRemembered`) und kommt über „Workspace öffnen“ zurück. Die Workspace-Tickets 56–61 (stage verify) ändern das nicht. Ein Dashboard als erste Ansicht kehrt diese Entscheidung um und braucht eine neue.
- evidence: PRODUCT-FIT-E03, PRODUCT-FIT-E04, PRODUCT-FIT-E02, E-005
- confidence: high
- notes: answers: Q-product-fit-04, S07, S08; assumption: A-03 neutral; docs/user-flows.md ist an anderen Stellen veraltet („Hälften“, „Kopfzeile“), die Aussage zum Raster deckt sich aber mit Code und Ticket

### PRODUCT-FIT-F17 Navigation behandelt das Raster als Heimat; Dashboard als Start ist kein Seiten-Rezept
- kind: risk
- statement: [inference] „← Raster“ führt aus jeder Ansicht zurück, Cmd/Ctrl+Shift+G heißt „Zurück zum Raster“, `via` fällt auf `{ kind: 'grid' }` zurück, und das Rezept für neue Seiten sagt, eine Seite stehe „statt des Rasters“, wobei `EnvironmentView.vue`, `stores/view.ts`, `frame/main-view.ts`, `frame/view-history.ts` und `use-view-history.ts` „unberührt“ bleiben. Ein Dashboard als zusätzliche Seite passt in das Rezept; ein Dashboard als erste Ansicht ändert Standardansicht, Rückwege, Kürzel und Zurück/Vor (app-rahmen/30 resolved, 44 stage verify) und ist eine Architektur-Entscheidung.
- evidence: PRODUCT-FIT-E05, PRODUCT-FIT-E06, E-005
- confidence: high
- notes: answers: Q-product-fit-04, S05, S07; assumption: A-03 neutral

### PRODUCT-FIT-F18 Inbox Q40 ist Vorbild für eine bedingte erste Ansicht
- kind: product-fit
- statement: [inference] Inbox Q40: „Erstöffnung zeigt bei Handlungsbedarf ‚Braucht dich‘, sonst ‚Alle‘. Rückkehr stellt Ansicht wieder her. Direktziele haben Vorrang.“ Das gilt für den Filter der Inbox-Seite, nicht für die erste Ansicht des Fensters. Es bindet das Dashboard nicht, ist aber ein beschlossenes Muster, das sich übertragen ließe: erste Ansicht abhängig vom Bedarf, Wiederherstellen bei Rückkehr, Direktsprünge (etwa aus Startseite oder Suche) vor dem Dashboard.
- evidence: E-006
- confidence: medium
- notes: answers: Q-product-fit-04; assumption: A-03 supports (als Gestaltungsmuster)

### PRODUCT-FIT-F19 Häufigster Weg führt heute mit einem Klick vom Raster in die Session
- kind: risk
- statement: [inference] Heute führt der Weg „Ordner öffnen → weiter in einer Session“ über eine Kachel im Raster (ein Klick, die gemerkte Anordnung kommt dabei mit dem Feld der Session zurück) oder über „Workspace öffnen“ im Kopf des Rasters; Cmd/Ctrl+Shift+A springt zur nächsten Session, die dich braucht. Ein Dashboard ohne Kacheln oder Direktsprünge davor fügte auf diesem Weg einen Schritt ein. Ob das den Weg verlangsamt (A-03), lässt sich aus dem Repository nicht messen.
- evidence: PRODUCT-FIT-E04, PRODUCT-FIT-E09, E-005
- confidence: medium
- notes: answers: Q-product-fit-04, S06; assumption: A-03 contradicts (Risiko, untestiert)

### PRODUCT-FIT-F20 „Projekt“ und „Übersicht“ sind belegt oder gemieden, „Dashboard“ ist frei
- kind: product-fit
- statement: [inference] Das Glossar führt „Projekt“ auf der Meidenliste von Umgebung (im Oberflächentext „Ordner“) und Feature; nur „Projekt einrichten …“ steht in der Titelzeile. „Übersicht“ ist mehrfach belegt: „Session-Übersicht“ (Glossar, Startseite-Text), „Rückkehrübersicht“ (Inbox), „Übersicht“ als gemiedenes Wort für das Feature Backlog, das die Dialoge der Epics trotzdem sichtbar verwenden. „Startseite“ ist der Name des App-Fensters mit den zuletzt geöffneten Ordnern. „Dashboard“ kommt weder im Glossar noch im Sprachkatalog vor. Der Arbeitstitel „Projekt-Dashboard als Startseite“ kollidiert mit zwei festen Begriffen; das Dashboard im Fenster bräuchte einen neuen Glossar-Eintrag, der weder „Projekt“ noch „Übersicht“ noch „Startseite“ nutzt.
- evidence: PRODUCT-FIT-E01, PRODUCT-FIT-E26, PRODUCT-FIT-E27, PRODUCT-FIT-E19
- confidence: high
- notes: answers: Q-product-fit-05; Widerspruch im Bestand: Glossar meidet „Übersicht“ für das Feature Backlog, workflow/dialogs.ts nutzt es

### PRODUCT-FIT-F21 Für „seit dem letzten Besuch“ gibt es nur `openedAt` je Ordner
- kind: dependency
- statement: [inference] Der einzige Zeitpunkt je Ordner, den Minimap speichert, ist `openedAt` der zuletzt geöffneten Ordner (Startseite); die Inbox merkt sich gelesen/ungelesen je Nachricht (Q43). Einen „zuletzt gesehen“-Stand je Ordner für Sessions, Tickets, Dateien oder Worktrees gibt es nicht. A-09 braucht einen neuen lokalen Zustand; `openedAt` ändert sich schon beim Öffnen und taugt allein nicht als „seit dem letzten Blick“.
- evidence: PRODUCT-FIT-E28, E-006
- confidence: medium
- notes: answers: S05, S07; assumption: A-09 neutral

### PRODUCT-FIT-F22 Dashboard als erste Ansicht verdrängt „Alle Sessions“ als Heimat und doppelt drei Rückkehr-Signale
- kind: risk
- statement: [inference] Wird das Dashboard die erste Ansicht, verliert „Alle Sessions“ seine Rolle als Heimat (F16, F17), und drei vorhandene Signale wiederholen sich: Statuszähler des Rasters (F02), „N Ordner brauchen dich“ der Startseite (F01) und die Rückkehrübersicht der Inbox (F04). Ohne klare Teilung (A-06) wird das Dashboard eine zweite Kopie dieser Anzeigen. Echte Lücken, die keine Ansicht heute füllt, sind nach dem Bestand nur: Tickets in der Prüfspalte (F03), „was hat sich seit dem letzten Blick geändert“ (F21) und ein Board-Stand je Ordner auf der Startseite (F01).
- evidence: PRODUCT-FIT-E02, PRODUCT-FIT-E09, PRODUCT-FIT-E11, PRODUCT-FIT-E13, E-002
- confidence: medium
- notes: answers: S06, Q-product-fit-01; assumption: A-06 neutral; assumption: A-02 supports; related: PRODUCT-FIT-F03, PRODUCT-FIT-F04

## Evidence candidates

### PRODUCT-FIT-E01
- title: GLOSSARY.md, Begriffe Umgebung, Status, Feature Backlog, Session-Baum, Spalte, Workspace, Titelzeile
- source_url: repo:GLOSSARY.md@1686c0ebeb815553756e73f4fd8f6945ad6ed982
- source_type: internal-doc
- publisher: Minimap repository
- published: 2026-12-14
- retrieved: 2026-12-14
- evidence_class: verified-fact
- origin_key: repo:GLOSSARY.md@1686c0ebeb815553756e73f4fd8f6945ad6ed982
- duplicate_of: none
- confidence: high
- status: current
- iteration: ITER-01
- observed: Z. 9-13 Umgebung: „Im sichtbaren Text der Oberfläche heißt sie überall Ordner … _Avoid_: Workspace, Projekt, Repo“; Z. 35-38 Status: „Was eine Session gerade tut … genau vier: braucht dich …, frei …, läuft … und beendet“; Z. 135-138 Feature Backlog: „_Avoid_: Features (als Name der Seite), Übersicht (im sichtbaren Text)“; Z. 145-148 Session-Baum: „die Sessions des Ordners unter Feature und Ticket“; Z. 155-158 Spalte/Prüfspalte „in der Vorgabe ‚Nachprüfen‘, verify“; Z. 232-236 Workspace und Detailansicht mit „Session-Übersicht“; Z. 242-245 Titelzeile: „Zurück und Vor, Umschalter des Ordners, ‚Projekt einrichten …‘, die Lupe der Suche“. Kein Eintrag „Dashboard“.
- interpretation: Festes Vokabular; „Projekt“ und „Übersicht“ sind gemieden oder belegt, Status ist an Sessions gebunden.
- limitations: Glossar beschreibt Absicht; Abweichungen im Sprachkatalog siehe PRODUCT-FIT-E26.

### PRODUCT-FIT-E02
- title: View-Store startet mit dem Raster, gemerkte Anordnung nur geparkt
- source_url: repo:src/renderer/src/stores/view.ts@1686c0ebeb815553756e73f4fd8f6945ad6ed982
- source_type: source-code
- publisher: Minimap repository
- published: 2026-12-14
- retrieved: 2026-12-14
- evidence_class: verified-fact
- origin_key: repo:src/renderer/src/stores/view.ts@1686c0ebeb815553756e73f4fd8f6945ad6ed982
- duplicate_of: none
- confidence: high
- status: current
- iteration: ITER-01
- observed: Z. 75 `const view = shallowRef<View>({ kind: 'grid' })`; Z. 88-95 „Die Anordnung, solange Raster, Liste oder Board sie verdecken (app-rahmen/43) … kommen über ‚Workspace öffnen‘, eine Kachel oder den Explorer zurück“; Z. 198-207 `offerRemembered`: „Die gemerkte Anordnung der Umgebung steht bereit (layouts.json) … parked.value = restored“.
- interpretation: Erste Ansicht eines Fensters ist das Raster; eine Anordnung wird nicht als erste Ansicht geöffnet.
- limitations: Nur main-Stand; Branches ändern diese Datei (PRODUCT-FIT-E25).

### PRODUCT-FIT-E03
- title: Felder-Spec, Merken je Umgebung
- source_url: repo:.scratch/app-rahmen/specs/felder.md@1686c0ebeb815553756e73f4fd8f6945ad6ed982
- source_type: internal-doc
- publisher: Minimap repository
- published: 2026-12-14
- retrieved: 2026-12-14
- evidence_class: verified-fact
- origin_key: repo:.scratch/app-rahmen/specs/felder.md@1686c0ebeb815553756e73f4fd8f6945ad6ed982
- duplicate_of: none
- confidence: high
- status: current
- iteration: ITER-01
- observed: Z. 134: „Beim Öffnen einer Umgebung erscheint das Raster. Die gemerkte Anordnung steht bereit; ein Klick auf eine Kachel oder Datei führt in sie“; Z. 135-138 „Anordnung öffnen“ im Kopf der Übersicht (Entscheidung beim Clickdummy, 2026-12-09).
- interpretation: Ausdrückliche Entscheidung für das Raster als erste Ansicht.
- limitations: Spec vor Workspace 56-61; der Code (E02) bestätigt den Stand.

### PRODUCT-FIT-E04
- title: Ticket app-rahmen/43, Anordnung je Umgebung merken
- source_url: repo:.scratch/app-rahmen/issues/43-anordnung-je-umgebung-merken.md@1686c0ebeb815553756e73f4fd8f6945ad6ed982
- source_type: issue-tracker
- publisher: Minimap repository
- published: 2026-12-14
- retrieved: 2026-12-14
- evidence_class: verified-fact
- origin_key: repo:.scratch/app-rahmen/issues/43-anordnung-je-umgebung-merken.md@1686c0ebeb815553756e73f4fd8f6945ad6ed982
- duplicate_of: none
- confidence: high
- status: current
- iteration: ITER-01
- observed: stage: verify; Z. 47 „[x] Mit gemerkter Anordnung steht im Kopf der Übersicht ‚Sessions‘ … der Knopf ‚Anordnung öffnen · n Felder‘“; Z. 52 „[x] Nach einem Neustart der App zeigt die Umgebung zuerst das Raster; ein Klick auf eine Kachel einer gemerkten Session öffnet die gemerkte Anordnung mit diesem Feld aktiv (E2E)“.
- interpretation: Raster zuerst ist als E2E-geprüftes Kriterium festgeschrieben; der Weg in die Session ist ein Klick auf die Kachel.
- limitations: Ticket in der Prüfspalte, nicht vom Nutzer abgenommen.

### PRODUCT-FIT-E05
- title: Rezept „Ansicht im Hauptbereich“
- source_url: repo:docs/howto/ansicht-im-hauptbereich.md@1686c0ebeb815553756e73f4fd8f6945ad6ed982
- source_type: internal-doc
- publisher: Minimap repository
- published: 2026-12-14
- retrieved: 2026-12-14
- evidence_class: verified-fact
- origin_key: repo:docs/howto/ansicht-im-hauptbereich.md@1686c0ebeb815553756e73f4fd8f6945ad6ed982
- duplicate_of: none
- confidence: high
- status: current
- iteration: ITER-01
- observed: Z. 3 „Dieses Rezept gilt für eine Seite statt des Rasters, wie das Archiv“; Schritt 2 „das Ereignis back führt zurück ins Raster“; „EnvironmentView.vue, stores/view.ts, frame/main-view.ts, frame/view-history.ts und composables/use-view-history.ts bleiben unberührt.“
- interpretation: Neue Seiten sind vorgesehen, aber immer mit dem Raster als Rückziel; eine neue Standardansicht liegt außerhalb des Rezepts.
- limitations: Rezept beschreibt den Normalfall, keine Entscheidung gegen eine andere Startansicht.

### PRODUCT-FIT-E06
- title: View-Typen und Verlauf
- source_url: repo:src/renderer/src/frame/view-history.ts@1686c0ebeb815553756e73f4fd8f6945ad6ed982
- source_type: source-code
- publisher: Minimap repository
- published: 2026-12-14
- retrieved: 2026-12-14
- evidence_class: verified-fact
- origin_key: repo:src/renderer/src/frame/view-history.ts@1686c0ebeb815553756e73f4fd8f6945ad6ed982
- duplicate_of: none
- confidence: high
- status: current
- iteration: ITER-01
- observed: Z. 32-42 `export type View = | { kind: 'grid' } | { kind: SimplePage } | { kind: 'worktree'; path: string | null } | { kind: 'features' … } | { kind: 'board' … } | { kind: 'open' … } | { kind: 'detail' … } | { kind: 'starting' … }`; Z. 45 `MAX_ENTRIES = 50`. Ergänzend `src/renderer/src/frame/main-view.ts` Z. 91 `viewOfVia = (via) => via ?? { kind: 'grid' }`.
- interpretation: Kein Dashboard-Typ; das Raster ist der Rückfall jeder Ansicht; Worktrees haben eine eigene Sessions-Ansicht.
- limitations: main-Stand.

### PRODUCT-FIT-E07
- title: SessionOverview, was die Startseite je Ordner weiß
- source_url: repo:src/shared/session.ts@1686c0ebeb815553756e73f4fd8f6945ad6ed982
- source_type: source-code
- publisher: Minimap repository
- published: 2026-12-14
- retrieved: 2026-12-14
- evidence_class: verified-fact
- origin_key: repo:src/shared/session.ts@1686c0ebeb815553756e73f4fd8f6945ad6ed982
- duplicate_of: none
- confidence: high
- status: current
- iteration: ITER-01
- observed: Z. 79-87 „/** Was die Startseite über die Sessions einer Umgebung zeigt. */ export interface SessionOverview { count: number; /** Der dringendste Status … */ status?: SessionStatus | undefined }“.
- interpretation: Je Ordner nur Zahl und dringendster Status; keine Ticket- oder Board-Daten.
- limitations: Keine.

### PRODUCT-FIT-E08
- title: Karte eines Ordners auf der Startseite
- source_url: repo:src/renderer/src/components/start/RecentCard.vue@1686c0ebeb815553756e73f4fd8f6945ad6ed982
- source_type: source-code
- publisher: Minimap repository
- published: 2026-12-14
- retrieved: 2026-12-14
- evidence_class: verified-fact
- origin_key: repo:src/renderer/src/components/start/RecentCard.vue@1686c0ebeb815553756e73f4fd8f6945ad6ed982
- duplicate_of: none
- confidence: high
- status: current
- iteration: ITER-01
- observed: Z. 12-17 Props `environment`, `overview?: SessionOverview`; Z. 55-66 zeigt `t.start.sessionCount(overview.count)`, Statuswort `sessionStatusWord(overview.status)` und `<time>` mit `environment.openedAt`; fehlender Ordner als eigene Karte mit „Entfernen“.
- interpretation: Startseite zeigt Sessions-Zahl, Statuswort und Zeit des letzten Öffnens je Ordner.
- limitations: Keine.

### PRODUCT-FIT-E09
- title: Kopf von „Alle Sessions“ mit Workspace öffnen, Beendet, Archiv und Statuszählern
- source_url: repo:src/renderer/src/components/sessions/OverviewTop.vue@1686c0ebeb815553756e73f4fd8f6945ad6ed982
- source_type: source-code
- publisher: Minimap repository
- published: 2026-12-14
- retrieved: 2026-12-14
- evidence_class: verified-fact
- origin_key: repo:src/renderer/src/components/sessions/OverviewTop.vue@1686c0ebeb815553756e73f4fd8f6945ad6ed982
- duplicate_of: none
- confidence: high
- status: current
- iteration: ITER-01
- observed: Z. 2-7 „Der Kopf über dem Raster: Überschrift, die Knöpfe zu ‚Beendet‘ und ‚Archiv‘, davor ‚Workspace öffnen‘, solange es eine gemerkte Anordnung gibt (app-rahmen/43), die Zähler je Status und der Hinweis zu Sessions im Terminal“; StatusCounts.vue Z. 3-4 „Die Zähler je Status über dem Raster. Sie filtern das Raster (U6)“.
- interpretation: „Braucht dich“ und „läuft“ für Sessions stehen in der ersten Ansicht als filternde Zähler.
- limitations: Zwei Dateien unter einem Kandidaten (Kopf und Zähler-Komponente), gleiche Funktion.

### PRODUCT-FIT-E10
- title: Aufmerksamkeit je Feature zählt Sessions, die dich brauchen
- source_url: repo:src/renderer/src/stores/workflow-sessions.ts@1686c0ebeb815553756e73f4fd8f6945ad6ed982
- source_type: source-code
- publisher: Minimap repository
- published: 2026-12-14
- retrieved: 2026-12-14
- evidence_class: verified-fact
- origin_key: repo:src/renderer/src/stores/workflow-sessions.ts@1686c0ebeb815553756e73f4fd8f6945ad6ed982
- duplicate_of: none
- confidence: high
- status: current
- iteration: ITER-01
- observed: Z. 40-52 „Je Feature: Tickets, deren Session dich braucht, und solche, deren Session läuft“ … „needsYouTotal = computed(() => [...featureAttention.value.values()].reduce((sum, one) => sum + one.needsYou, 0))“ „Für den Knopf ‚Features‘ im Raster: Tickets aller Features, deren Session dich braucht“. EpicStand.vue Z. 2-5: „Der Stand eines Epics … ein Balken und die Zähler offen, blockiert, geschlossen“.
- interpretation: Board-Aufmerksamkeit ist sessionbasiert; Stand ist offen/blockiert/geschlossen, keine Prüfspalten-Zahl.
- limitations: Keine.

### PRODUCT-FIT-E11
- title: Keine Zählung von Tickets in der Prüfspalte im Code
- source_url: repo:src@1686c0ebeb815553756e73f4fd8f6945ad6ed982
- source_type: source-code
- publisher: Minimap repository
- published: 2026-12-14
- retrieved: 2026-12-14
- evidence_class: research-observation
- origin_key: repo:src@1686c0ebeb815553756e73f4fd8f6945ad6ed982
- duplicate_of: none
- confidence: medium
- status: current
- iteration: ITER-01
- observed: Am 2026-12-14 auf Commit 1686c0ebe: `grep -rn "'verify'" src --include=*.ts --include=*.vue` ergibt nur src/shared/workflow/config.ts:31 (defaultColumnIds) und :75 ('ready-for-human': 'verify'); `grep -rln "'verify'\|reviewColumn\|isReviewColumn\|Prüfspalte" src/shared src/renderer/src` ergibt nur board.ts, builtin-templates.ts, config.ts, prompt.ts, board-rules.ts, in denen `verify` als Spalten-ID oder im Prompt vorkommt; SidebarViews.vue, OverviewTop.vue, StartPage/RecentCard zeigen keine solche Zahl.
- interpretation: Tickets, die auf Abnahme warten, erscheinen nur als Karten in ihrer Spalte, nicht als Zähler in Seitenleiste, Raster oder Startseite.
- limitations: Textsuche; eine Zählung unter anderem Namen ist nicht ganz ausgeschlossen, aber in den gelesenen Anzeigekomponenten nicht vorhanden.

### PRODUCT-FIT-E12
- title: Standardspalten und Zuordnung des Workflows
- source_url: repo:src/shared/workflow/config.ts@1686c0ebeb815553756e73f4fd8f6945ad6ed982
- source_type: source-code
- publisher: Minimap repository
- published: 2026-12-14
- retrieved: 2026-12-14
- evidence_class: verified-fact
- origin_key: repo:src/shared/workflow/config.ts@1686c0ebeb815553756e73f4fd8f6945ad6ed982
- duplicate_of: none
- confidence: high
- status: current
- iteration: ITER-01
- observed: Z. 31 `const defaultColumnIds = ['inbox', 'clarify', 'ready', 'build', 'verify', 'closed'] as const`; Z. 70-78 `'ready-for-human': 'verify'`, `claimed: 'build'`, `resolved: 'closed'`; Titel „Nachprüfen“ in src/shared/i18n/de/workflow/board.ts:20.
- interpretation: „Nachprüfen“ ist eine einstellbare Standardspalte; ready-for-human-Tickets landen dort.
- limitations: Spalten sind je Umgebung konfigurierbar.

### PRODUCT-FIT-E13
- title: Rückkehrübersicht der Inbox
- source_url: repo:src/renderer/src/components/agent-inbox/InboxOverview.vue@1686c0ebeb815553756e73f4fd8f6945ad6ed982
- source_type: source-code
- publisher: Minimap repository
- published: 2026-12-14
- retrieved: 2026-12-14
- evidence_class: verified-fact
- origin_key: repo:src/renderer/src/components/agent-inbox/InboxOverview.vue@1686c0ebeb815553756e73f4fd8f6945ad6ed982
- duplicate_of: none
- confidence: high
- status: current
- iteration: ITER-01
- observed: Z. 11 `const groups = ['needs', 'unread', 'running', 'failed'] as const`; Z. 14-27 `<aside v-if="memory.preferences.overview" :aria-label="t.inbox.view.overview">` mit je einem Knopf `{{ t.inbox.filters[key] }} {{ lists[key].length }}` und Schließen-Knopf; i18n de/inbox-view.ts:17 `overview: 'Rückkehrübersicht'`, en `'Activity summary'`.
- interpretation: Bestandszähler mit Sprung in den Filter, kein Delta seit dem letzten Besuch.
- limitations: Nur Inbox-Unterhaltungen.

### PRODUCT-FIT-E14
- title: Ticket agent-inbox/46, Organisation und Rückkehrübersicht
- source_url: repo:.scratch/agent-inbox/issues/46-v2-organisation-und-rueckkehruebersicht.md@1686c0ebeb815553756e73f4fd8f6945ad6ed982
- source_type: issue-tracker
- publisher: Minimap repository
- published: 2026-12-14
- retrieved: 2026-12-14
- evidence_class: verified-fact
- origin_key: repo:.scratch/agent-inbox/issues/46-v2-organisation-und-rueckkehruebersicht.md@1686c0ebeb815553756e73f4fd8f6945ad6ed982
- duplicate_of: none
- confidence: high
- status: current
- iteration: ITER-01
- observed: stage: verify; Status ready-for-agent; Kriterien angehakt; Kommentar „12.12.2026 · 5cae36932, ba743b56b · Gebaut in Welle 8 … Lokale Labels, Sichten und Rückkehrübersicht“. `git merge-base --is-ancestor 5cae36932 HEAD` → contained.
- interpretation: Gebaut und auf main, in der Prüfspalte: implemented-unreleased.
- limitations: Nicht vom Nutzer abgenommen.

### PRODUCT-FIT-E15
- title: ADR 0016, Minimap führt git nur für Worktrees aus
- source_url: repo:docs/adr/0016-git-nur-fuer-worktrees.md@1686c0ebeb815553756e73f4fd8f6945ad6ed982
- source_type: internal-doc
- publisher: Minimap repository
- published: 2026-12-14
- retrieved: 2026-12-14
- evidence_class: verified-fact
- origin_key: repo:docs/adr/0016-git-nur-fuer-worktrees.md@1686c0ebeb815553756e73f4fd8f6945ad6ed982
- duplicate_of: none
- confidence: high
- status: current
- iteration: ITER-01
- observed: „Minimap startet git für Worktrees und nur dafür.“; Folgen: „Neue Git-Befehle für einen neuen Zweck brauchen ein neues ADR.“; Umsetzung (worktree-management/16): „Ansicht eines Worktrees … die Commits des Branches seit der Abzweigung mit `log … <basis>..<branch> --` … Sie läuft nur, wenn die Ansicht offen ist“. Entschieden am 10. Dezember 2026.
- interpretation: Commits gibt es nur je Worktree; ein Commit-Feed des Hauptordners ist ein neuer Zweck.
- limitations: Keine.

### PRODUCT-FIT-E16
- title: Reiter „Worktrees“ der Seitenleiste
- source_url: repo:src/renderer/src/components/sessions/WorktreeList.vue@1686c0ebeb815553756e73f4fd8f6945ad6ed982
- source_type: source-code
- publisher: Minimap repository
- published: 2026-12-14
- retrieved: 2026-12-14
- evidence_class: verified-fact
- origin_key: repo:src/renderer/src/components/sessions/WorktreeList.vue@1686c0ebeb815553756e73f4fd8f6945ad6ed982
- duplicate_of: none
- confidence: high
- status: current
- iteration: ITER-01
- observed: Z. 2-9 „Der Reiter ‚Worktrees‘ der Seitenleiste (worktree-management/09 …): die Anzahl, dann der Hauptordner als schmale Zeile …, die Worktrees neueste zuerst und darunter ‚Zusammengeführt (n)‘. Ohne Git steht ‚Kein Git‘.“ SidePanel.vue Z. 83 `const TABS = ['sessions', 'explorer', 'worktrees']`.
- interpretation: Worktrees haben eine eigene Liste mit Zustand; ein Dashboard-Modul dazu wäre eine zweite.
- limitations: Keine.

### PRODUCT-FIT-E17
- title: Statusleiste der Umgebung
- source_url: repo:src/renderer/src/components/frame/EnvironmentStatusBar.vue@1686c0ebeb815553756e73f4fd8f6945ad6ed982
- source_type: source-code
- publisher: Minimap repository
- published: 2026-12-14
- retrieved: 2026-12-14
- evidence_class: verified-fact
- origin_key: repo:src/renderer/src/components/frame/EnvironmentStatusBar.vue@1686c0ebeb815553756e73f4fd8f6945ad6ed982
- duplicate_of: none
- confidence: high
- status: current
- iteration: ITER-01
- observed: Z. 2-4 „Die Fußzeile einer Umgebung: Pfad des Ordners und, in einem Repo, der Git-Branch; mit nutzbarem Git daneben der Zustand des Checkouts (app-rahmen/48)“; Z. 21-25 Name der aktiven Workspace-Ansicht (`library.activeName`); Z. 26 `useInboxDelivery()`.
- interpretation: Git-Zustand und Workspace-Name stehen dauerhaft unten.
- limitations: Keine.

### PRODUCT-FIT-E18
- title: Overlay-Symbol und Dock-Badge des Fensters
- source_url: repo:src/main/adapters/electron/windows.ts@1686c0ebeb815553756e73f4fd8f6945ad6ed982
- source_type: source-code
- publisher: Minimap repository
- published: 2026-12-14
- retrieved: 2026-12-14
- evidence_class: verified-fact
- origin_key: repo:src/main/adapters/electron/windows.ts@1686c0ebeb815553756e73f4fd8f6945ad6ed982
- duplicate_of: none
- confidence: medium
- status: current
- iteration: ITER-01
- observed: Z. 79 `setTitle: (title) => window.setTitle(title)`; Z. 92-93 `window.setOverlayIcon(dotImage(), description)`; Z. 196 `app.dock.setBadge(badge)`. Ticket sessions/05 („Benachrichtigungen, wenn eine Session wartet“) hat Status resolved.
- interpretation: Das „braucht dich“-Signal reicht schon über das Fenster hinaus in Taskleiste und Dock.
- limitations: Was genau Titel und Badge zählen, nicht im Einzelnen gelesen.

### PRODUCT-FIT-E19
- title: Spec projekt-dashboard
- source_url: repo:.scratch/projekt-dashboard/spec.md@1686c0ebeb815553756e73f4fd8f6945ad6ed982
- source_type: internal-doc
- publisher: Minimap repository
- published: 2026-12-14
- retrieved: 2026-12-14
- evidence_class: verified-fact
- origin_key: repo:.scratch/projekt-dashboard/spec.md@1686c0ebeb815553756e73f4fd8f6945ad6ed982
- duplicate_of: none
- confidence: high
- status: current
- iteration: ITER-01
- observed: Titel „Projekt-Dashboard als Startseite“; „Die erste Ansicht eines Ordners ist ein Dashboard des Projekts: was dich braucht (Sessions, Tickets in Nachprüfen), was läuft, was sich zuletzt geändert hat (Dateien, Tickets, Commits, Worktrees)“; „Auf der Startseite: Die Liste der zuletzt geöffneten Ordner wird zu einem Überblick über alle Projekte“.
- interpretation: Der Wunsch nutzt „Projekt“, „Startseite“ und „braucht dich“ für Tickets und nennt Commits als Inhalt.
- limitations: Wunsch des Nutzers vom selben Tag, noch ohne Entscheidung.

### PRODUCT-FIT-E20
- title: Agent-Inbox-Spec: kein neues globales Dashboard
- source_url: repo:.scratch/agent-inbox/spec.md@1686c0ebeb815553756e73f4fd8f6945ad6ed982
- source_type: internal-doc
- publisher: Minimap repository
- published: 2026-12-14
- retrieved: 2026-12-14
- evidence_class: verified-fact
- origin_key: repo:.scratch/agent-inbox/spec.md@1686c0ebeb815553756e73f4fd8f6945ad6ed982
- duplicate_of: none
- confidence: high
- status: current
- iteration: ITER-01
- observed: Z. 390: „Die Agent Inbox wird eine eigene Hauptansicht im Umgebungsfenster … Sie verdrängt weder Explorer noch Sessions-Baum. ‚Was dich braucht‘ springt in die relevante Nachricht und nutzt den bestehenden Attention-Aggregator. … kein neues globales Dashboard.“
- interpretation: Einzige frühere Aussage zu einem Dashboard; ablehnend, im Kontext Inbox.
- limitations: Kontext ist die Inbox V1, nicht ein Projekt-Dashboard.

### PRODUCT-FIT-E21
- title: Suche nach „Dashboard“ im Bestand
- source_url: repo:.scratch@1686c0ebeb815553756e73f4fd8f6945ad6ed982
- source_type: internal-doc
- publisher: Minimap repository
- published: 2026-12-14
- retrieved: 2026-12-14
- evidence_class: research-observation
- origin_key: repo:.scratch@1686c0ebeb815553756e73f4fd8f6945ad6ed982
- duplicate_of: none
- confidence: medium
- status: current
- iteration: ITER-01
- observed: Am 2026-12-14 auf Commit 1686c0ebe: `grep -rl -i "dashboard" .scratch --include=*.md` (ohne projekt-dashboard) → nur .scratch/agent-inbox/spec.md; `grep -i dashboard GLOSSARY.md` → kein Treffer; `grep -rni dashboard src/shared/i18n/de src/shared/i18n/en` → kein Treffer; `git log --oneline -i --grep=dashboard` → nur 1686c0ebe; `git tag` → leer.
- interpretation: Kein früherer Dashboard-Plan, kein Begriff im Katalog, kein Release.
- limitations: Synonyme wie „Home“ nicht vollständig durchsucht.

### PRODUCT-FIT-E22
- title: Spec Always on Agents (Autopilot)
- source_url: repo:.scratch/always-on-agents/spec.md@1686c0ebeb815553756e73f4fd8f6945ad6ed982
- source_type: internal-doc
- publisher: Minimap repository
- published: 2026-12-14
- retrieved: 2026-12-14
- evidence_class: verified-fact
- origin_key: repo:.scratch/always-on-agents/spec.md@1686c0ebeb815553756e73f4fd8f6945ad6ed982
- duplicate_of: none
- confidence: high
- status: current
- iteration: ITER-01
- observed: Q7 „Ende eines Laufs: Ticket in der Prüfspalte (stage: verify). Worktree und Branch bleiben“; Q18 „keine neue Benachrichtigung; eine automatische Session auf braucht dich erscheint wie jede andere“; Q20 „Knopf im Kopf von ‚Alle Sessions‘ vor ‚Beendet (n)‘, Zustand als Wort“; Q21 „Verlauf: lokales Protokoll der Läufe (Ticket, Session, Worktree, Start, Ende, Ergebnis als Wort …)“. Tickets 02-08 Status ready-for-agent, 09 needs-triage, 01 resolved (Clickdummy).
- interpretation: Geplant; erzeugt genau die Tickets in Nachprüfen und ein eigenes Lauf-Protokoll.
- limitations: Plan, nicht gebaut (siehe E23).

### PRODUCT-FIT-E23
- title: Kein Autopilot-Wächter im Code
- source_url: repo:src/main@1686c0ebeb815553756e73f4fd8f6945ad6ed982
- source_type: source-code
- publisher: Minimap repository
- published: 2026-12-14
- retrieved: 2026-12-14
- evidence_class: research-observation
- origin_key: repo:src/main@1686c0ebeb815553756e73f4fd8f6945ad6ed982
- duplicate_of: none
- confidence: medium
- status: current
- iteration: ITER-01
- observed: Am 2026-12-14 auf Commit 1686c0ebe: `grep -rli "waechter\|watcher.*ticket\|auto-ticket" src/main` → kein Treffer; `grep -rli autopilot src` → nur agent-inbox/attention.ts, autopilot-questions.ts, agent-inbox/index.ts, question-actions.ts, app/inbox-autopilot.ts (Fragen der Inbox, nicht der Wächter).
- interpretation: Der Autopilot des Bereichs always-on-agents ist planned.
- limitations: Textsuche.

### PRODUCT-FIT-E24
- title: Research-Dossier „Linke Seitenleiste grundsätzlich neu gestalten“ auf Branch feature/sidepanel-redesign
- source_url: repo:.scratch/app-rahmen/research/seitenleiste-links/dossier.md@2708de2e2c3b4058c87aafc666a47c8cb6648d49
- source_type: internal-doc
- publisher: Minimap repository
- published: 2026-12-14
- retrieved: 2026-12-14
- evidence_class: verified-fact
- origin_key: repo:.scratch/app-rahmen/research/seitenleiste-links/dossier.md@2708de2e2c3b4058c87aafc666a47c8cb6648d49
- duplicate_of: none
- confidence: medium
- status: current
- iteration: ITER-01
- observed: Frontmatter `status: in-review`, `recommendation: research-more`, `confidence: medium`; Summary: „Die heutige Seitenleiste verdeckt nachweislich, was den Nutzer braucht, sobald ein anderer Reiter als ‚Work‘ offen ist, und mischt Seitenwechsel mit Objektbäumen … Variante ‚Zwei Zonen‘ (feste Orte oben, Umschalter nur für Objektbäume) gegen ‚Orte oben, Inhalt folgt dem Ort‘“.
- interpretation: Parallele IA-Arbeit an der Frage, wo „was braucht mich“ steht.
- limitations: Branch, nicht main; in-development; anderer Commit als der Produktkontext.

### PRODUCT-FIT-E25
- title: Branches, die Navigation und View-Store ändern
- source_url: repo:src/renderer/src/frame/pages.ts@2708de2e2c3b4058c87aafc666a47c8cb6648d49
- source_type: source-code
- publisher: Minimap repository
- published: 2026-12-14
- retrieved: 2026-12-14
- evidence_class: research-observation
- origin_key: repo:src/renderer/src/frame/pages.ts@2708de2e2c3b4058c87aafc666a47c8cb6648d49
- duplicate_of: none
- confidence: medium
- status: current
- iteration: ITER-01
- observed: Am 2026-12-14: `git diff --stat main...<branch>` zeigt für feature/sidepanel-redesign, feature/native-agent-sessions und codex/wave-a-stabilisierung je `SidebarViews.vue | 41`, `pages.ts | 15`, `stores/view.ts | 45`; `git log main..worktree-user-tasks` → „todos: Bereich für die persönliche Todo-Liste angelegt“; `git log main..worktree-worktree-ansicht-redesign` → „worktree-management: Recherche Worktree-Ansicht abgeschlossen (reshape) und IA-Vorlage“.
- interpretation: Mehrere offene Stränge ändern genau die Dateien, an denen eine neue erste Ansicht hinge.
- limitations: Nur Diff-Statistik gelesen, nicht der Inhalt der Änderungen; in-development.

### PRODUCT-FIT-E26
- title: „Übersicht“ und „Startseite“ im deutschen Sprachkatalog
- source_url: repo:src/shared/i18n/de@1686c0ebeb815553756e73f4fd8f6945ad6ed982
- source_type: source-code
- publisher: Minimap repository
- published: 2026-12-14
- retrieved: 2026-12-14
- evidence_class: research-observation
- origin_key: repo:src/shared/i18n/de@1686c0ebeb815553756e73f4fd8f6945ad6ed982
- duplicate_of: none
- confidence: high
- status: current
- iteration: ITER-01
- observed: Am 2026-12-14 `grep -rn "bersicht" src/shared/i18n/de`: inbox-view.ts:17 `'Rückkehrübersicht'`; start.ts:29 `'Die Session-Übersicht konnte nicht aktualisiert werden.'`; workflow/dialogs.ts:84, 92, 102, 109 „zurück in die Übersicht“, „steht direkt in der Übersicht“ (Feature Backlog); `grep Startseite`: start.ts:5 `title: 'Startseite'`, environment.ts:32 und :71, menu.ts:32 `startPage: 'Startseite'`. Kein Treffer für „Dashboard“.
- interpretation: „Übersicht“ ist dreifach belegt, „Startseite“ ist das App-Fenster.
- limitations: Nur deutscher Katalog vollständig; englisch: „overview“ in start.ts und workflow/dialogs.ts, „Activity summary“ für die Rückkehrübersicht.

### PRODUCT-FIT-E27
- title: Navigation der Seitenleiste ruft die Ansichten „Übersicht“
- source_url: repo:src/renderer/src/components/frame/SidebarViews.vue@1686c0ebeb815553756e73f4fd8f6945ad6ed982
- source_type: source-code
- publisher: Minimap repository
- published: 2026-12-14
- retrieved: 2026-12-14
- evidence_class: verified-fact
- origin_key: repo:src/renderer/src/components/frame/SidebarViews.vue@1686c0ebeb815553756e73f4fd8f6945ad6ed982
- duplicate_of: E-003
- confidence: high
- status: current
- iteration: ITER-01
- observed: Z. 41 Kommentar „Welche Übersicht der Hauptbereich zeigt, für aria-current“; Orte 'inbox', 'workspace', 'features', 'grid'.
- interpretation: Im Code heißen die Orte der Seitenleiste auch „Übersichten“.
- limitations: Code-Kommentar, nicht sichtbarer Text; gleiche Quelle wie E-003.

### PRODUCT-FIT-E28
- title: openedAt der zuletzt geöffneten Ordner
- source_url: repo:src/shared/environment.ts@1686c0ebeb815553756e73f4fd8f6945ad6ed982
- source_type: source-code
- publisher: Minimap repository
- published: 2026-12-14
- retrieved: 2026-12-14
- evidence_class: research-observation
- origin_key: repo:src/shared/environment.ts@1686c0ebeb815553756e73f4fd8f6945ad6ed982
- duplicate_of: none
- confidence: medium
- status: current
- iteration: ITER-01
- observed: src/shared/environment.ts:10 `openedAt: number` (RecentEnvironment). Am 2026-12-14 `grep -rln "lastSeen\|seenAt\|lastVisit\|lastOpened\|openedAt" src/shared src/main` → nur contract/environments.ts, environment.ts, recent-items.ts, main/environment/recent-environments.ts, main/environment/recent-items.ts (alle zu zuletzt geöffneten Ordnern bzw. Elementen).
- interpretation: Kein „zuletzt gesehen“-Stand für Inhalte eines Ordners.
- limitations: Textsuche nach üblichen Namen.

## Assumptions spotted

- [hypothesis] A-02: „What needs me“ is already reasonably served by grid, sidebar counts and the start page; the dashboard's added value lies mainly in return orientation and cross-artefact links. - supported by PRODUCT-FIT-F01, PRODUCT-FIT-F02, PRODUCT-FIT-F04, PRODUCT-FIT-F22
- [hypothesis] A-02: (Teil „Mehrwert liegt in Verknüpfungen“, und „braucht dich“ ist vollständig gedeckt) - contradicted by PRODUCT-FIT-F03, PRODUCT-FIT-F07
- [hypothesis] A-03: A dashboard as the first view does not slow the most frequent path. - untested by PRODUCT-FIT-F16, PRODUCT-FIT-F17, PRODUCT-FIT-F18, PRODUCT-FIT-F19
- [hypothesis] A-04: The dashboard can be composed from data Minimap already has without model calls, hooks or Claude config changes. - contradicted by PRODUCT-FIT-F09
- [hypothesis] A-05: A cross-project overview on the start page is wanted. - untested by PRODUCT-FIT-F08
- [hypothesis] A-06: A clear IA split is possible without duplicating Workspace, grid, board or inbox. - untested by PRODUCT-FIT-F03, PRODUCT-FIT-F12, PRODUCT-FIT-F15, PRODUCT-FIT-F22
- [hypothesis] A-07: The start page window can get per-folder board/ticket data at acceptable cost. - untested by PRODUCT-FIT-F01
- [hypothesis] A-08: A dashboard can stay calm and still be worth opening. - untested by PRODUCT-FIT-F10, PRODUCT-FIT-F11
- [hypothesis] A-09: „Changes since last visit“ can be computed from files with a locally stored last-seen time. - untested by PRODUCT-FIT-F21
- [hypothesis] new: Die Entscheidung „Raster zuerst“ (felder.md, app-rahmen/43) darf für das Dashboard umgekehrt werden, ohne dass die Rückwege „← Raster“ und Cmd/Ctrl+Shift+G neu gedacht werden. - kind: usability - importance: high - evidence: none
- [hypothesis] new: „braucht dich“ kann ohne Glossar-Änderung auch für Tickets in der Prüfspalte stehen. - kind: usability - importance: medium - evidence: none
- [hypothesis] new: Dashboard und Seitenleisten-Redesign (feature/sidepanel-redesign) lassen sich unabhängig voneinander entscheiden. - kind: viability - importance: high - evidence: none

## Open questions

- Gilt die Entscheidung „Beim Öffnen einer Umgebung erscheint das Raster“ (felder.md, app-rahmen/43) weiter, oder wird sie für das Dashboard aufgehoben? - would be answered by: Entscheidung des Nutzers im Grilling, als ADR oder Spec-Änderung
- Wie verhalten sich Dashboard und die Varianten des Seitenleisten-Redesigns („Zwei Zonen“, „Orte oben, Inhalt folgt dem Ort“) zueinander? - would be answered by: gemeinsamer Clickdummy beider Stränge oder Abgleich mit dem Dossier auf feature/sidepanel-redesign
- Soll ein Modul „letzte Commits“ des Hauptordners kommen, mit einem neuen ADR für `git log` im Hauptordner? - would be answered by: Entscheidung des Nutzers, neues ADR
- Welches Wort trägt das Signal „Tickets warten auf Abnahme“, wenn „braucht dich“ an Sessions gebunden bleibt? - would be answered by: Glossar-Entscheidung im Grilling
- Was genau zählen Fenstertitel, Taskleisten-Overlay und Dock-Badge heute? - would be answered by: Lesen von src/main/adapters/electron/windows.ts und dessen Aufrufern
- Welchen Inhalt hat der neue Bereich „todos“ (Branch worktree-user-tasks), und überschneidet er sich mit „was braucht dich“? - would be answered by: Lesen der spec.md auf dem Branch, sobald gemerged

## Sources unavailable

None.
