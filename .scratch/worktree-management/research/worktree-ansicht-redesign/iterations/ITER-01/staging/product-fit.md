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
- Questions: Q-product-fit-01, Q-product-fit-02, Q-product-fit-03, S01 (über Q-product-fit-01), S02, S03, S04, S05, S06, S07, S08 (über Q-product-fit-03)
- Queries:
  - Q-product-fit-01 | repo | PRODUCT.md (ganz) | 2026-12-14 | read 1, relevant 1 | answered
  - Q-product-fit-01 | repo | grep "worktree|Hauptordner|Basis|Aufräumen|Besitzer|zusammengeführt|braucht dich|Status|Alle Sessions|Workspace" GLOSSARY.md; grep "nicht vorbereitet|Squash" GLOSSARY.md | 2026-12-14 | read 1, relevant 1 | answered
  - Q-product-fit-01 | repo | docs/adr/0016-git-nur-fuer-worktrees.md (ganz) | 2026-12-14 | read 1, relevant 1 | answered
  - Q-product-fit-01 | repo | README.md grep "worktree|Session|Board|Git" | 2026-12-14 | read 1, relevant 1 | answered
  - Q-product-fit-01 | repo | grep Zustandswörter und "'frei'|'bereit'" in src/shared/i18n/de/ | 2026-12-14 | read 2, relevant 2 | answered
  - Q-product-fit-02 | repo | src/renderer/src/components/sessions/SessionOverview.vue (Z. 1-120, 230-350) | 2026-12-14 | read 1, relevant 1 | answered
  - Q-product-fit-02 | repo | src/renderer/src/components/sessions/RasterTop.vue; grep "worktree" src/renderer/src/stores/view.ts | 2026-12-14 | read 2, relevant 1 | answered
  - Q-product-fit-02 | repo | src/renderer/src/components/sessions/SessionWorktree.vue | 2026-12-14 | read 1, relevant 1 | answered
  - Q-product-fit-02 | repo | grep "inWorktree|im Worktree" src/renderer/src; BoardWorktreeHint.vue; grep "BoardWorktreeHint|openWorktree" TicketDetails.vue | 2026-12-14 | read 3, relevant 2 | answered
  - Q-product-fit-02 | repo | .scratch/verified-delivery/spec.md, issues/01-umfang-klaeren.md | 2026-12-14 | read 2, relevant 2 | answered
  - Q-product-fit-02 | repo | grep "worktree|Ansicht|Alle Sessions|Verlauf|Lauf" .scratch/always-on-agents/spec.md; Status aller always-on-agents/issues | 2026-12-14 | read 10, relevant 2 | answered
  - Q-product-fit-02 | repo | grep -i "autopilot|auslöserspalte|triggerColumn" src/main src/renderer/src src/shared; src/main/app/inbox-autopilot.ts (Z. 1-25) | 2026-12-14 | read 2, relevant 1 | answered
  - Q-product-fit-02 | repo | .scratch/app-rahmen/spec.md; grep -l -i "worktree" .scratch/app-rahmen/issues/*.md; Status von 21, 30, 31, 44, 51, 56-61 | 2026-12-14 | read 12, relevant 1 | answered
  - Q-product-fit-02 | repo | .scratch/github/spec.md, Status github/issues; grep in .scratch/git, agent-inbox, agent-and-session-organization spec.md | 2026-12-14 | read 5, relevant 1 | answered
  - Q-product-fit-03 | repo | .scratch/worktree-management/spec.md (ganz) | 2026-12-14 | read 1, relevant 1 | answered
  - Q-product-fit-03 | repo | Kopf und Status aller .scratch/worktree-management/issues/*.md | 2026-12-14 | read 26, relevant 10 | answered
  - Q-product-fit-03 | repo | issues 16, 18, 22 ganz; Abnahmekriterien von 09, 20, 21, 24; grep "Ansicht|Kopf|Reiter" in 09-24 | 2026-12-14 | read 7, relevant 7 | answered
  - Q-product-fit-03 | repo | .scratch/worktree-management/prototype/worktrees/README.md | 2026-12-14 | read 1, relevant 1 | answered
  - Q-product-fit-03 | repo | git log --oneline -5 -- spec.md WorktreeTop.vue | 2026-12-14 | read 1, relevant 0 | no result
- Sources read: PRODUCT.md, README.md, GLOSSARY.md, ADR 0016, spec und Tickets von worktree-management, verified-delivery, always-on-agents, github, app-rahmen (Spec, Ticketköpfe), Komponenten SessionOverview, RasterTop, SessionWorktree, BoardWorktreeHint, TicketDetails (grep), i18n-Katalog de, Clickdummy-README, evidence-register.md (E-001..E-011).
- Negative results: Im Code (src/main, src/renderer/src, src/shared) kein Wächter oder Auslöserspalte des Autopiloten außerhalb von agent-inbox; in .scratch/app-rahmen/issues kein Ticket, das die Worktree-Ansicht zum Gegenstand hat (nur beiläufige Treffer); in GLOSSARY.md weder „nicht vorbereitet“ noch ein Begriff für Stufen eines Lebenszyklus; in TicketDetails.vue kein Weg vom Hinweis „im Worktree“ zur Worktree-Ansicht.
- Stop: answered, etwa 30 Befehle (Suchen und Lesen, teils gebündelt), 30 Quellen gelesen, Minutenbudget ausgeschöpft.

## Findings

### PRODUCT-FIT-F01 Ziel des Redesigns passt zu „ruhig“ und „Status als Wort“
- kind: product-fit
- statement: [inference] Das gewünschte Ergebnis (Stufe, nächster Schritt oder Sperrgrund ohne Suchen lesbar) setzt die Grundsätze 2 und 3 aus PRODUCT.md fort („Every view answers "where am I needed?" before anything else“; „state is legible at a glance and always also in words“). Für einen Sperrgrund als Wort gibt es mit „Aufräumen · 1 Session läuft“ (Ticket 18) schon ein gebautes Vorbild, und Ticket 16 verlangt ausdrücklich „Keine erklärenden Sätze“. A-06 ist damit für die Form (Wort statt Satz) gedeckt. Ob Nutzer den nächsten Schritt als Hauptelement wollen, sagen diese Quellen nicht.
- evidence: PRODUCT-FIT-E01, PRODUCT-FIT-E05, PRODUCT-FIT-E09
- confidence: medium
- notes: answers: Q-product-fit-01, S01; assumption: A-06 supports; Vision-Passagen wörtlich in PRODUCT-FIT-E01; Wunsch der Nutzer bleibt ungeprüft (nur PO, E-002).

### PRODUCT-FIT-F02 Spannung: „Was dich braucht, zuerst“ gegen Sessions auf niedrigerem Rang
- kind: product-fit
- statement: [inference] Grundsatz 2 („What needs you comes first“) gilt für jede Ansicht, und „braucht dich“ ist ein Status von Sessions, nicht von Worktrees. Wenn das Redesign Sessions nach A-01/A-07 weiter nach unten rückt, darf eine Session auf „braucht dich“ in der Worktree-Ansicht nicht unter Git-Inhalten verschwinden. Heute blendet die Worktree-Ansicht die Leiste `InboxAttentionLinks` aus (`v-if="!worktreeShown …"`), und die Autopilot-Spec nennt „braucht dich“ als Ergebnis eines Laufs. Das spricht dafür, „braucht dich“ als Teil des Sperrgrunds oder des nächsten Schritts zu zeigen, statt Sessions nur abzuwerten.
- evidence: PRODUCT-FIT-E01, PRODUCT-FIT-E10, PRODUCT-FIT-E15
- confidence: medium
- notes: answers: Q-product-fit-01, S01, S06; assumption: A-01 neutral; assumption: A-07 neutral; related: PRODUCT-FIT-F15

### PRODUCT-FIT-F03 Wo ein Redesign zum Git-Interface wird
- kind: risk
- statement: [inference] ADR 0016 erlaubt `git` nur für Worktrees und nennt Commit-Liste und geänderte Dateien der Ansicht „Zustand …, kein neuer Zweck“, ausdrücklich „nur lesend“; „Kein Commit, kein Merge, kein Push, kein Rebase“. Zum Git-Interface würde das Redesign mit: Diff je Datei, Vormerken/Stagen, Commit, Konfliktvorschau oder Rebase aus der Ansicht, Knöpfen, die `git` ausführen, statt eine Session zu starten („Zusammenführen …“ öffnet nach Q16 eine Vorlage), und PR/CI-Status, der zum Feature GitHub gehört. Eine Gliederung nach Commits und Branch-Stufen widerspräche außerdem Q1 („Oberfläche und Modell behandeln Git von Anfang an als eine Umsetzung unter mehreren“) und Ticket 14 (Worktree ohne Git, needs-triage). Stufen sollten daher in Minimap-Wörtern stehen (Zustand, Besitzer, Basis), nicht in Git-Wörtern.
- evidence: PRODUCT-FIT-E03, PRODUCT-FIT-E04, PRODUCT-FIT-E01, PRODUCT-FIT-E17
- confidence: medium
- notes: answers: Q-product-fit-01, S07; assumption: A-05 supports; assumption: A-08 neutral; neue Git-Befehle für einen neuen Zweck brauchen nach ADR 0016 ein neues ADR.

### PRODUCT-FIT-F04 Begriffe: Glossar, Katalog und Paket weichen voneinander ab
- kind: product-fit
- statement: [observation] GLOSSARY.md nennt fünf Zustandswörter eines Worktrees („sauber, offene Änderungen, n Commits voraus, zusammengeführt, fehlt“), der Katalog `src/shared/i18n/de/environment.ts` hat dazu `mergedSquash: 'zusammengeführt (Squash)'` und `unprepared: 'nicht vorbereitet'`; Tickets 18 und 24 bringen zusammengesetzte Formen („zusammengeführt in <basis> · Hauptordner auf <branch>“, „Ticket erledigt · n Commits voraus“, „Basis n neuer“, „fehlt · fremd gesperrt“). „nicht vorbereitet“ fehlt im Glossar. Das Statuswort heißt im Glossar und im Katalog „frei“ (`free: 'frei'`), nicht „bereit“ wie im Paket; README.md sagt „idle“. Für „Stufe des Lebenszyklus“ hat das Glossar keinen Begriff; das Redesign bräuchte einen oder müsste die Zustandswörter als Stufen nutzen.
- evidence: PRODUCT-FIT-E02, PRODUCT-FIT-E19, PRODUCT-FIT-E05, PRODUCT-FIT-E07, PRODUCT-FIT-E18
- confidence: high
- notes: answers: Q-product-fit-01, S07; assumption: A-02 neutral; Paketangabe „bereit“ ist zu korrigieren (Glossar Z. 36, Katalog status.ts Z. 5).

### PRODUCT-FIT-F05 „Minimap merged nie“ und Rückfragen sind feste Leitplanken
- kind: product-fit
- statement: [observation] Spec und ADR halten fest: „Minimap merged nie selbst“ (Q4), Aufräumen nur mit Rückfrage, „Minimap löscht nichts von selbst und fragt nicht von selbst nach“ (Q17), „Keine Sammelaktion“ (Q31), `worktree remove` ohne `--force` außer in eng begrenzten Fällen (Q42, ADR 0016). Ein hervorgehobener nächster Schritt passt dazu, solange er ein Knopf bleibt, der eine Session startet oder eine Rückfrage öffnet, und weder von selbst auffordert noch mehrere Worktrees auf einmal anfasst.
- evidence: PRODUCT-FIT-E04, PRODUCT-FIT-E03
- confidence: high
- notes: answers: Q-product-fit-01, S08; assumption: A-08 supports; Q17 begrenzt A-06: „nächster Schritt“ darf nicht zur Nachfrage von selbst werden.

### PRODUCT-FIT-F06 Hauptordner: im Reiter schon eigen, in der Ansicht nicht
- kind: product-fit
- statement: [observation] Q29 behandelt den Hauptordner im Reiter als eigenes Objekt (schmale Zeile, zählt nicht mit, kein Zusammenführen, kein Aufräumen, kein Menü), öffnet aber „dieselbe Ansicht wie bei einem Worktree“; Ticket 16 zeigt dort „nur die offenen Änderungen“. Dieselben Angaben (Branch, offene Änderungen, voraus/zurück) zeigt nach PRODUCT.md schon die Statusleiste (ADR 0017). [inference] A-03 ist durch die Spec gedeckt; eine eigene Gestalt muss die Doppelung mit der Statusleiste klären.
- evidence: PRODUCT-FIT-E04, PRODUCT-FIT-E09, PRODUCT-FIT-E01
- confidence: medium
- notes: answers: Q-product-fit-01, Q-product-fit-03; assumption: A-03 supports; ADR 0017 nicht ganz gelesen, nur über PRODUCT.md.

### PRODUCT-FIT-F07 Die Worktree-Ansicht ist eine Variante von „Alle Sessions“
- kind: dependency
- statement: [observation] `RasterTop.vue` wählt zwischen `WorktreeTop` und `OverviewTop`; `SessionOverview.vue` zeigt im Worktree dasselbe Raster, schaltet die Tabelle ab (`tableMode` nur ohne Worktree), blendet `InboxAttentionLinks` aus, hängt `WorktreeDetails` unter das Raster und hält die Kacheln anderer Worktrees „nur unsichtbar, samt Terminal“. Stand: implemented-unreleased (repo:src/renderer/src/components/sessions/SessionOverview.vue@abb81a62a, keine Release-Tags E-009, Tickets 09/16 stage verify), 2026-12-14. [inference] Ein Redesign, das das Raster verlässt, muss klären, wo die Terminals der Worktree-Sessions hängen, weil Kacheln und Terminals heute an einem Raster für alle Ansichten hängen.
- evidence: PRODUCT-FIT-E10, PRODUCT-FIT-E11
- confidence: high
- notes: answers: Q-product-fit-02, S02, S05, S07; assumption: A-07 neutral; assumption: A-05 neutral

### PRODUCT-FIT-F08 Wege zur Ansicht: Session-Kopf ja, Ticket-Details nein
- kind: product-fit
- statement: [observation] Der Worktree im Session-Kopf ist seit Ticket 22 ein Chip, der die Ansicht öffnet (`actions.openWorktree(path)` in `SessionWorktree.vue`), und der Kopf der Ansicht führt über „Alle Sessions › <name>“ zurück. Der Hinweis „im Worktree <Name>“ auf Karte, Zeile und in den Ticket-Details (`BoardWorktreeHint.vue`) ist ein `<span>` ohne Weg zur Ansicht. Alles implemented-unreleased (Tickets 22/12/23 stage verify, E-009), 2026-12-14. [inference] Wenn Tab = Index und Ansicht = Detail gelten sollen (A-04), gehören Session-Kopf und Ticket als weitere Einstiege dazu; das Redesign berührt Komponenten außerhalb der Ansicht.
- evidence: PRODUCT-FIT-E12, PRODUCT-FIT-E06, PRODUCT-FIT-E13
- confidence: medium
- notes: answers: Q-product-fit-02, S02; assumption: A-04 neutral

### PRODUCT-FIT-F09 „Arbeit prüfen“ überschneidet sich mit Verified Delivery
- kind: scope
- statement: [observation] Verified Delivery (planned, nur Recherche, Ticket 01 needs-triage) plant eine lesende Ansicht „Änderungen“ gegen die Basis (G03), Diff je Datei mit Kommentar (G04), Abweichung und Konflikte zur Basis und PR-Link (G08) sowie US01 „Prüfen“; GitHub (planned, Ticket 01 needs-triage) liefert PR- und CI-Status „zum Branch eines Worktrees“. Die Worktree-Ansicht hat seit Ticket 16 schon „Geänderte Dateien“ seit der Abzweigung, unter ADR 0016 als „kein neuer Zweck“; Offene Frage 1 von Verified Delivery nimmt dagegen an, eine lesende Änderungsansicht brauche ein neues ADR. [inference] Der PO-Zweck „Arbeit prüfen“ greift in den Umfang von Verified Delivery vor. Das Redesign sollte festlegen, was es selbst zeigt (Liste, Zahlen, Stand zur Basis) und was Verified Delivery überlassen bleibt (Diff, Nachweise, Abnahme, PR/CI).
- evidence: PRODUCT-FIT-E14, PRODUCT-FIT-E17, PRODUCT-FIT-E03, PRODUCT-FIT-E09
- confidence: medium
- notes: answers: Q-product-fit-02, S03, S04, S06; assumption: A-01 neutral; Widerspruch zwischen verified-delivery/spec.md Offene Frage 1 und ADR 0016 „Umsetzung“ zu Ticket 16 festgehalten.

### PRODUCT-FIT-F10 Autopilot hängt an Ansicht und Reiter, ist aber nicht gebaut
- kind: dependency
- statement: [observation] Die Autopilot-Spec sagt, die Sessions eines Laufs „erscheinen im Session-Raster, im Session-Baum und in der Worktree-Ansicht wie jede andere“; Aufgeben geschieht über „Aufräumen“ im Reiter (Q37); ein Lauf endet in der Prüfspalte mit Worktree und Branch, ohne Merge (Q7). Im Code gibt es außer `src/main/app/inbox-autopilot.ts` (Fragen von Autopilot-Läufen an die Inbox) keinen Wächter; die Tickets 02-08 stehen auf ready-for-agent, 09 needs-triage. Stand: planned (repo:.scratch/always-on-agents/spec.md@abb81a62a), 2026-12-14. Die Spec nennt Worktrees noch „Geplant, nicht gebaut“, obwohl 04, 06, 07 und 12 auf stage verify stehen. [inference] Mit dem Autopiloten wächst die Zahl der Worktrees mit Ticket in der Prüfspalte; „Ticket in Prüfung, n Commits voraus“ wird dann der häufigste Fall, den Reiter und Ansicht ordnen müssen.
- evidence: PRODUCT-FIT-E15, PRODUCT-FIT-E16
- confidence: medium
- notes: answers: Q-product-fit-02, S03, S04, S05; assumption: A-07 supports; related: PRODUCT-FIT-F13

### PRODUCT-FIT-F11 Workspace und App-Rahmen: kaum Überschneidung
- kind: product-fit
- statement: [observation] Kein Ticket unter .scratch/app-rahmen/issues hat die Worktree-Ansicht zum Gegenstand; „worktree“ kommt dort nur in Arbeitsnotizen vor (21, 29, 36, 39, 48, 54, 55, 58, 62, 63). Die Workspace-Tickets 56-61 stehen auf stage verify. PRODUCT.md beschreibt den Workspace als eigene Ansicht mit Feldern, deren Eintrag „above All Sessions“ steht. [inference] Das Redesign betrifft die Übersicht, nicht den Workspace. Eine Session aus der Ansicht öffnet aber in der Einzelansicht bzw. im Workspace, sodass Rückweg und Fokus mit app-rahmen abzustimmen sind.
- evidence: PRODUCT-FIT-E20, PRODUCT-FIT-E01
- confidence: low
- notes: answers: Q-product-fit-02, S04; assumption: A-04 neutral; Navigation Zurück/Vor (app-rahmen/30, 44) nicht auf die Art „worktree“ geprüft.

### PRODUCT-FIT-F12 Welche Spec-Entscheidungen ein Redesign revidiert
- kind: scope
- statement: [inference] Revidiert würden: Q28 (Ansicht „wie Alle Sessions, nur mit seinen Sessions“, Kopf und Aktionen), Q35 (zweite Kopfzeile, drei Listen „Unter dem Raster, vor „n beendet““), Q29 (Hauptordner öffnet „dieselbe Ansicht“), bei „eine Reihenfolge für Reiter und Ansicht“ auch „Aufbau des Reiters“ Runde 3 (neueste zuerst, springt nicht, „Zusammengeführt (n)“) und Q32 (Statuswort „ausgeschrieben … in der Worktree-Ansicht“), falls Sessions dort kompakter werden. Inhaltlich bleiben, nur neu platziert: Q11 (Zustand als Wort), Q30 (Menü ⋯), Q36-Q39 (Entfernen, Squash, Wird beendet, ein Maßstab), Q40/Ticket 20 („Vorbereiten“). Unberührt bleiben müssen Q4, Q16, Q17, Q27 (kein Zustand auf der Karte) und Q31 (keine Sammelaktion). Ebenfalls unberührt: Q1-Q3, Q5-Q10, Q12-Q15, Q19-Q26, Q33, Q34, Q41, Q42.
- evidence: PRODUCT-FIT-E04, PRODUCT-FIT-E21
- confidence: medium
- notes: answers: Q-product-fit-03, S08, S07; assumption: A-02 neutral; Einordnung je Entscheidung ist Schluss des Agenten aus dem Wortlaut der Spec.

### PRODUCT-FIT-F13 Offene Prüf-Tickets hängen an der heutigen Ansicht
- kind: dependency
- statement: [observation] Am Kopf oder Aufbau der heutigen Ansicht hängen Abnahmekriterien von 09 (Q28/Q29; ein Kriterium „Im Explorer öffnen“/„Im Terminal öffnen“ noch offen), 16 (Kopfzeile, drei Listen, Hauptordner), 18 („Aufräumen · 1 Session läuft“ im Kopf), 20 („nicht vorbereitet“ im Kopf), 22 (Rückweg „Alle Sessions › Name“, „Neues Terminal“ in der Ansicht), 24 („Eintrag entfernen …“ im Kopf, zusammengesetzte Zustände), dazu 10/11 (Aktionen). Alle stehen auf `Status: ready-for-agent` mit `stage: verify`. Die Prüfnotiz vom 2026-12-12 nennt „Von Hand prüfen“ und E2E-Fälle (`23-worktrees`, `25-worktree-aufraeumen`), die teils nicht liefen oder rot waren. [inference] Ein Redesign vor ihrer Abnahme macht Kriterien zu einem beweglichen Ziel. Entweder werden 16-25 zuerst abgenommen, oder die neuen Tickets nennen die Kriterien, die sie ersetzen.
- evidence: PRODUCT-FIT-E08, PRODUCT-FIT-E09, PRODUCT-FIT-E05, PRODUCT-FIT-E06, PRODUCT-FIT-E07
- confidence: high
- notes: answers: Q-product-fit-03, S03, S04, S05; assumption: A-02 neutral; Ticket 21 betrifft Daten (Zustand in 2 s), nicht das Layout; 17, 19, 23, 25, 26 hängen nicht am Aufbau der Ansicht.

### PRODUCT-FIT-F14 Auch der erste Clickdummy beschreibt die Ansicht als Raster
- kind: product-fit
- statement: [observation] Der Clickdummy unter .scratch/worktree-management/prototype/worktrees/ zeigt die Ansicht als „seine Sessions, Kopf mit Zustand, Besitzer und Branch, Aktionen und „Neue Session“ in diesem Worktree“; Commits und Dateilisten kamen erst mit Q35 (Ticket 16, 2026-12-11) dazu. [inference] Die Unordnung, die der PO beschreibt (E-002), passt dazu, dass die Listen an ein Raster angehängt wurden, das für Sessions entworfen war. Das stützt A-02 als Erklärung, beweist sie aber nicht.
- evidence: PRODUCT-FIT-E21, PRODUCT-FIT-E04
- confidence: medium
- notes: answers: Q-product-fit-03, S08; assumption: A-02 supports

### PRODUCT-FIT-F15 Nebenwirkung: Sessions im Worktree nur noch in „Alle Sessions“
- kind: risk
- statement: [inference] Rückt das Redesign das Raster aus der Worktree-Ansicht, so sieht man laufende Kacheln eines Worktrees nur noch in „Alle Sessions“ (gemischt mit anderen) oder im Workspace. Das schwächt den Weg „+n öffnet die Ansicht“ aus dem Reiter (Runde 3) und den Satz der Autopilot-Spec, dass Läufe in der Worktree-Ansicht erscheinen. Wahrscheinlich ist ein kleiner Sessionblock mit Statuswort günstiger als ein Wegfall (A-07).
- evidence: PRODUCT-FIT-E10, PRODUCT-FIT-E15, PRODUCT-FIT-E04
- confidence: low
- notes: answers: S06, Q-product-fit-02; assumption: A-07 supports; related: PRODUCT-FIT-F02

## Evidence candidates

### PRODUCT-FIT-E01
- title: PRODUCT.md: Grundsätze, Git-Grenze, Workspace
- source_url: repo:PRODUCT.md@abb81a62a
- source_type: internal-doc
- publisher: Minimap
- published: 2026-12-13
- retrieved: 2026-12-14
- evidence_class: verified-fact
- origin_key: repo:PRODUCT.md@abb81a62a
- duplicate_of: E-011
- confidence: high
- status: current
- iteration: ITER-01
- observed: Z. 70 "**What needs you comes first.** Every view answers "where am I needed?" before anything else."; Z. 71 "**Calm, not intrusive.** Nothing interrupts; state is legible at a glance and always also in words."; Z. 72 "Add a view onto the agents' work; never change how they run and never lose work someone else did."; Z. 48 "no Git interface (Minimap runs `git` only to create, inspect and clean up worktrees and to read the state of the checkout ...)"; Z. 45 "Git branch and the state of the checkout ... in the status bar"; Z. 51 "The **Workspace** entry above **All Sessions** shows the pane count and opens the Workspace."
- interpretation: Die Vision verlangt Dringliches zuerst, Zustand als Wort, nur lesende Git-Nutzung für Worktrees.
- limitations: Grundsätze sind allgemein, nennen die Worktree-Ansicht nicht.

### PRODUCT-FIT-E02
- title: GLOSSARY.md: Status, Worktree, Aufräumen, Worktree entfernen
- source_url: repo:GLOSSARY.md@abb81a62a
- source_type: internal-doc
- publisher: Minimap
- published: 2026-12-13
- retrieved: 2026-12-14
- evidence_class: verified-fact
- origin_key: repo:GLOSSARY.md@abb81a62a
- duplicate_of: none
- confidence: high
- status: current
- iteration: ITER-01
- observed: Z. 36 "Es gibt genau vier: *braucht dich* ..., *frei* ..., *läuft* ... und *beendet*."; Z. 60 "Sein Zustand ist immer ein Wort: *sauber*, *offene Änderungen*, *n Commits voraus*, *zusammengeführt*, *fehlt*. Minimap merged nie selbst"; Z. 85 "*zusammengeführt (Squash)*"; grep "nicht vorbereitet" ohne Treffer.
- interpretation: Glossar kennt fünf Zustandswörter plus Squash im Eintrag „Worktree entfernen“; „nicht vorbereitet“ fehlt; Statuswort ist „frei“.
- limitations: Keine Aussage über Stufen eines Lebenszyklus.

### PRODUCT-FIT-E03
- title: ADR 0016: git nur für Worktrees, Umsetzung der Ansicht
- source_url: repo:docs/adr/0016-git-nur-fuer-worktrees.md@abb81a62a
- source_type: internal-doc
- publisher: Minimap
- published: 2026-12-13
- retrieved: 2026-12-14
- evidence_class: verified-fact
- origin_key: repo:docs/adr/0016-git-nur-fuer-worktrees.md@abb81a62a
- duplicate_of: none
- confidence: high
- status: current
- iteration: ITER-01
- observed: "Kein Commit, kein Merge, kein Push, kein Rebase: Zusammenführen tut der Nutzer oder eine Session, die er startet."; "Neue Git-Befehle für einen neuen Zweck brauchen ein neues ADR."; zu Ticket 16: "Zustand wie `status` und `rev-list`, kein neuer Zweck: Die Ansicht soll sagen, was im Worktree geschah, bevor jemand zusammenführt."; "Die Umsetzung ohne Git (Kopie) bekommt denselben Port".
- interpretation: Die heutigen Git-Daten der Ansicht sind gedeckt; alles Schreibende und jeder neue Zweck nicht.
- limitations: Entscheidung vom 2026-12-10 mit späteren Ergänzungen; Stand des Commits.

### PRODUCT-FIT-E04
- title: Spec Worktree Management, Entscheidungen Q1-Q42
- source_url: repo:.scratch/worktree-management/spec.md@abb81a62a
- source_type: internal-doc
- publisher: Minimap
- published: 2026-12-13
- retrieved: 2026-12-14
- evidence_class: verified-fact
- origin_key: repo:.scratch/worktree-management/spec.md@abb81a62a
- duplicate_of: E-003
- confidence: high
- status: current
- iteration: ITER-01
- observed: Q1 "Oberfläche und Modell behandeln Git von Anfang an als eine Umsetzung unter mehreren."; Q4 "Minimap merged nie selbst"; Q17 "Minimap löscht nichts von selbst und fragt nicht von selbst nach."; Q29 "Ein Klick öffnet dieselbe Ansicht wie bei einem Worktree"; Q31 "kein „Alle aufräumen …“"; Q32 "Ausgeschrieben steht es auf der Karte, in der Kopfzeile und in der Worktree-Ansicht."; Q35 "Unter dem Raster, vor „n beendet“: „Commits“ ... „Geänderte Dateien“ ... und „Offene Änderungen“"; Runde 3 "Neueste zuerst, die Reihenfolge springt nicht bei Statuswechseln"; Q36-Q39 Entfernen, Squash, Wird beendet, ein Maßstab.
- interpretation: Die Spec legt Aufbau und Leitplanken der heutigen Ansicht fest; ein Redesign revidiert Teile davon.
- limitations: Spec beschreibt Absicht; Abnahme der Tickets steht aus.

### PRODUCT-FIT-E05
- title: Ticket worktree-management/18: Sperrgrund als Wort
- source_url: repo:.scratch/worktree-management/issues/18-aufraeumen-sperre-sichtbar.md@abb81a62a
- source_type: issue-tracker
- publisher: Minimap
- published: 2026-12-13
- retrieved: 2026-12-14
- evidence_class: verified-fact
- origin_key: repo:.scratch/worktree-management/issues/18-aufraeumen-sperre-sichtbar.md@abb81a62a
- duplicate_of: none
- confidence: high
- status: current
- iteration: ITER-01
- observed: "stage: verify"; "**Status:** ready-for-agent"; "Gesperrt mit Wort: „Aufräumen · 1 Session läuft“ ... im Kopf der Ansicht und im Menü."; Zustand „zusammengeführt in <basis> · Hauptordner auf <branch>“; Kriterien abgehakt.
- interpretation: Vorbild für „Sperrgrund als Wort“ im Kopf der Ansicht; hängt am heutigen Kopf.
- limitations: Nicht abgenommen; „Von Hand prüfen“ offen.

### PRODUCT-FIT-E06
- title: Ticket worktree-management/22: Wege zum Worktree
- source_url: repo:.scratch/worktree-management/issues/22-wege-zum-worktree.md@abb81a62a
- source_type: issue-tracker
- publisher: Minimap
- published: 2026-12-13
- retrieved: 2026-12-14
- evidence_class: verified-fact
- origin_key: repo:.scratch/worktree-management/issues/22-wege-zum-worktree.md@abb81a62a
- duplicate_of: none
- confidence: high
- status: current
- iteration: ITER-01
- observed: "stage: verify"; "[x] Ein Klick auf den Worktree im Session-Kopf öffnet seine Ansicht."; "[x] Der Kopf der Worktree-Ansicht führt über „Alle Sessions“ zurück."; "[x] „Neues Terminal“ in der Worktree-Ansicht startet im Worktree".
- interpretation: Einstiege und Rückweg der Ansicht sind gebaut, nicht abgenommen.
- limitations: E2E-Fall laut Kommentar nicht ausgeführt.

### PRODUCT-FIT-E07
- title: Ticket worktree-management/24: Zustände und Wortwahl
- source_url: repo:.scratch/worktree-management/issues/24-zustaende-und-wortwahl.md@abb81a62a
- source_type: issue-tracker
- publisher: Minimap
- published: 2026-12-13
- retrieved: 2026-12-14
- evidence_class: verified-fact
- origin_key: repo:.scratch/worktree-management/issues/24-zustaende-und-wortwahl.md@abb81a62a
- duplicate_of: none
- confidence: high
- status: current
- iteration: ITER-01
- observed: "[x] ... zeigt „Ticket erledigt · n Commits voraus“."; "[x] ... steht „Basis n neuer“ im Zustand."; "[x] Bei „fehlt“ bietet der Kopf „Eintrag entfernen …“, bei fremder Sperre steht „fehlt · fremd gesperrt“."
- interpretation: Zusammengesetzte Zustände und Kopf-Aktionen, die ein Redesign übernehmen muss.
- limitations: stage verify, nicht abgenommen.

### PRODUCT-FIT-E08
- title: Ticket worktree-management/09: Reiter und Ansicht, Kriterien
- source_url: repo:.scratch/worktree-management/issues/09-reiter-worktrees.md@abb81a62a
- source_type: issue-tracker
- publisher: Minimap
- published: 2026-12-13
- retrieved: 2026-12-14
- evidence_class: verified-fact
- origin_key: repo:.scratch/worktree-management/issues/09-reiter-worktrees.md@abb81a62a
- duplicate_of: E-008
- confidence: high
- status: current
- iteration: ITER-01
- observed: "[ ] Aktionen „Im Explorer öffnen“ und „Im Terminal öffnen“ (Shell im Worktree)."; "[x] Klick auf einen Worktree öffnet die Worktree-Ansicht in der Arbeitsfläche (spec Q28)"; "[x] Erste Zeile „Hauptordner · Branch“ ... (spec Q29)"; "**Status:** ready-for-agent", "stage: verify".
- interpretation: Ein Kriterium offen (inzwischen über Ticket 22 gebaut); die übrigen hängen an Q28/Q29.
- limitations: Offenes Kriterium nicht gegen den Code geprüft.

### PRODUCT-FIT-E09
- title: Ticket worktree-management/16: Details der Ansicht, keine erklärenden Sätze
- source_url: repo:.scratch/worktree-management/issues/16-worktree-ansicht-details.md@abb81a62a
- source_type: issue-tracker
- publisher: Minimap
- published: 2026-12-13
- retrieved: 2026-12-14
- evidence_class: verified-fact
- origin_key: repo:.scratch/worktree-management/issues/16-worktree-ansicht-details.md@abb81a62a
- duplicate_of: E-007
- confidence: high
- status: current
- iteration: ITER-01
- observed: "Leer ein Wort („Keine Commits“, „Keine Änderungen“) ... Keine erklärenden Sätze."; "[x] Der Hauptordner zeigt nur die offenen Änderungen; bei „fehlt“ entfallen sie."; Prüfnotiz 2026-12-12: "E2E fake: 170 bestanden, 20 rot"; "Von Hand prüfen: Aufräumen/Entfernen mit echtem `claude` und echtem Git (Windows) ...".
- interpretation: Regel „keine erklärenden Sätze“ im Repo belegt; Abnahme von 16-25 steht aus.
- limitations: Prüfnotiz gilt gemeinsam für 16-25.

### PRODUCT-FIT-E10
- title: SessionOverview.vue: Worktree-Ansicht im selben Raster
- source_url: repo:src/renderer/src/components/sessions/SessionOverview.vue@abb81a62a
- source_type: source-code
- publisher: Minimap
- published: 2026-12-13
- retrieved: 2026-12-14
- evidence_class: verified-fact
- origin_key: repo:src/renderer/src/components/sessions/SessionOverview.vue@abb81a62a
- duplicate_of: E-004
- confidence: high
- status: current
- iteration: ITER-01
- observed: "const tableMode = computed(() => !worktreeShown.value && settings.values.sessionsLayout === 'table')"; "<InboxAttentionLinks v-if="!worktreeShown && (!statusFilter || statusFilter === 'needs-you')" />"; "In der Ansicht eines Worktrees bleiben die Kacheln der anderen nur unsichtbar, samt Terminal."; "<WorktreeDetails v-if="worktreeShown" ... />" nach dem Raster.
- interpretation: Die Ansicht ist das gefilterte Raster; Inbox-Hinweise und Tabelle fehlen dort.
- limitations: Nur Code gelesen, nicht im Programm geprüft.

### PRODUCT-FIT-E11
- title: RasterTop.vue: Kopf wechselt zwischen OverviewTop und WorktreeTop
- source_url: repo:src/renderer/src/components/sessions/RasterTop.vue@abb81a62a
- source_type: source-code
- publisher: Minimap
- published: 2026-12-13
- retrieved: 2026-12-14
- evidence_class: verified-fact
- origin_key: repo:src/renderer/src/components/sessions/RasterTop.vue@abb81a62a
- duplicate_of: none
- confidence: high
- status: current
- iteration: ITER-01
- observed: "Der Kopf über dem Raster (EnvironmentView.vue): im ganzen Raster OverviewTop.vue, in der Ansicht eines Worktrees oder des Hauptordners WorktreeTop.vue"; Prop `worktree: { path: string | null } | undefined` ("`null`: der Hauptordner").
- interpretation: Worktree-Ansicht und „Alle Sessions“ teilen Platz und Komponente; der Hauptordner ist nur `path: null`.
- limitations: Nur Code gelesen.

### PRODUCT-FIT-E12
- title: SessionWorktree.vue: Worktree im Session-Kopf als Weg zur Ansicht
- source_url: repo:src/renderer/src/components/sessions/SessionWorktree.vue@abb81a62a
- source_type: source-code
- publisher: Minimap
- published: 2026-12-13
- retrieved: 2026-12-14
- evidence_class: verified-fact
- origin_key: repo:src/renderer/src/components/sessions/SessionWorktree.vue@abb81a62a
- duplicate_of: none
- confidence: high
- status: current
- iteration: ITER-01
- observed: "Der Worktree in der Kopfzeile einer Session: Name, Zustand als Wort und Branch"; "<button v-if="path" ... @click.stop="actions.openWorktree(path)">".
- interpretation: Der Session-Kopf zeigt den Zustand des Worktrees und führt zur Ansicht.
- limitations: Nur Code gelesen.

### PRODUCT-FIT-E13
- title: BoardWorktreeHint.vue und TicketDetails.vue: „im Worktree“ ohne Weg zur Ansicht
- source_url: repo:src/renderer/src/components/workflow/BoardWorktreeHint.vue@abb81a62a
- source_type: source-code
- publisher: Minimap
- published: 2026-12-13
- retrieved: 2026-12-14
- evidence_class: research-observation
- origin_key: repo:src/renderer/src/components/workflow/BoardWorktreeHint.vue@abb81a62a
- duplicate_of: none
- confidence: medium
- status: current
- iteration: ITER-01
- observed: Template "<span class="hint in-worktree" ...>"; kein Button, kein Klick-Handler. TicketDetails.vue Z. 144 "<BoardWorktreeHint v-if="ticket.worktree" ... />"; grep "openWorktree" in src/renderer/src trifft nur SidePanel.vue, SessionWorktree.vue, use-environment-search-sources.ts, use-sidebar-actions.ts, stores/worktree-details.ts (2026-12-14, abb81a62a).
- interpretation: Vom Ticket führt heute kein direkter Weg zur Worktree-Ansicht.
- limitations: Ein Weg über die Suche (use-environment-search-sources.ts) existiert; nicht geprüft, ob er vom Ticket aus naheliegt.

### PRODUCT-FIT-E14
- title: Verified Delivery: Spec und Ticket 01
- source_url: repo:.scratch/verified-delivery/spec.md@abb81a62a
- source_type: internal-doc
- publisher: Minimap
- published: 2026-12-13
- retrieved: 2026-12-14
- evidence_class: verified-fact
- origin_key: repo:.scratch/verified-delivery/spec.md@abb81a62a
- duplicate_of: none
- confidence: high
- status: current
- iteration: ITER-01
- observed: "Stand: nur Recherche, kein Grilling. Alles unten ist Vorschlag."; G03 "Nur lesende Ansicht „Änderungen“ aus Git-Status und Diff gegen die Basis des Worktrees"; G08 "Abweichung und Konflikte zur Basis, Link auf den PR ... Minimap merged weiter nicht selbst"; Offene Frage 1 "Eine lesende Ansicht der Änderungen (G03) braucht `git diff`. Wird die Grenze verschoben, braucht es ein neues ADR."; issues/01 "**Status:** needs-triage".
- interpretation: Prüfen und Abnehmen der Arbeit ist als eigener Bereich vorgesehen, aber nicht entschieden (planned).
- limitations: Vorschläge aus einer nicht versionierten Produktrecherche.

### PRODUCT-FIT-E15
- title: Always on Agents (Autopilot): Spec
- source_url: repo:.scratch/always-on-agents/spec.md@abb81a62a
- source_type: internal-doc
- publisher: Minimap
- published: 2026-12-13
- retrieved: 2026-12-14
- evidence_class: verified-fact
- origin_key: repo:.scratch/always-on-agents/spec.md@abb81a62a
- duplicate_of: none
- confidence: high
- status: current
- iteration: ITER-01
- observed: Z. 10 "Sie erscheinen im Session-Raster, im Session-Baum und in der Worktree-Ansicht wie jede andere."; Z. 18 "**Geplant, nicht gebaut:** Worktrees aus der App"; Q7 "Ticket in der Prüfspalte ... Worktree und Branch bleiben, kein Merge, kein Aufräumen."; Q21 Ergebnisse "*in Prüfung*, *Check rot*, *braucht dich*, *hängengeblieben*"; Q37 "räumt seinen Worktree im Reiter „Worktrees“ auf".
- interpretation: Der Autopilot setzt die Worktree-Ansicht als Ort seiner Sessions und den Reiter fürs Aufgeben voraus.
- limitations: Z. 18 ist gegenüber den Tickets veraltet.

### PRODUCT-FIT-E16
- title: Suche nach Autopilot-Code und Ticketstatus always-on-agents
- source_url: repo:src/main/app/inbox-autopilot.ts@abb81a62a
- source_type: source-code
- publisher: Minimap
- published: 2026-12-13
- retrieved: 2026-12-14
- evidence_class: research-observation
- origin_key: repo:src/main/app/inbox-autopilot.ts@abb81a62a
- duplicate_of: none
- confidence: medium
- status: current
- iteration: ITER-01
- observed: grep -i "autopilot|auslöserspalte|triggerColumn" über src/main, src/renderer/src, src/shared (2026-12-14, abb81a62a): Treffer nur in src/main/agent-inbox/*, src/main/app/inbox-autopilot.ts, inbox-lifecycle.ts, inbox-parts.ts, src/main/ipc/routes/all.ts, inbox.ts, src/main/ports/autopilot-questions.ts; kein Treffer im i18n-Katalog de. inbox-autopilot.ts importiert `createAutopilotQuestions`. Tickets always-on-agents 01 resolved, 02-08 ready-for-agent (05 stage build), 09 needs-triage.
- interpretation: Wächter und Dialog „Autopilot“ sind nicht gebaut (planned); nur die Anbindung von Autopilot-Fragen an die Inbox existiert.
- limitations: Suche nach Wörtern; ein Wächter unter anderem Namen ist nicht ausgeschlossen.

### PRODUCT-FIT-E17
- title: GitHub: Spec (PR und CI zum Branch eines Worktrees)
- source_url: repo:.scratch/github/spec.md@abb81a62a
- source_type: internal-doc
- publisher: Minimap
- published: 2026-12-13
- retrieved: 2026-12-14
- evidence_class: verified-fact
- origin_key: repo:.scratch/github/spec.md@abb81a62a
- duplicate_of: none
- confidence: high
- status: current
- iteration: ITER-01
- observed: "Noch ist nichts entschieden und nichts gebaut"; "**PR und CI lesen** (G08): Status des PR und der CI zum Branch eines Worktrees anzeigen, nur lesend."; "Eine GitHub-Anbindung braucht dazu eine eigene Entscheidung."; issues/01 "**Status:** needs-triage".
- interpretation: PR/CI im Worktree ist planned und an eine eigene Entscheidung gebunden.
- limitations: Nur Kandidaten.

### PRODUCT-FIT-E18
- title: README.md: Vision und Stand
- source_url: repo:README.md@abb81a62a
- source_type: internal-doc
- publisher: Minimap
- published: 2026-12-13
- retrieved: 2026-12-14
- evidence_class: verified-fact
- origin_key: repo:README.md@abb81a62a
- duplicate_of: none
- confidence: medium
- status: current
- iteration: ITER-01
- observed: "You see at once what needs you, whether a session or a ticket, and pick up exactly there."; "Every session has a **status** (*needs you*, *idle*, *running*, *ended*)"; "no Git interface"; "As of 7 December 2026."; grep "worktree" ohne Treffer in den Abschnitten zu Funktionen.
- interpretation: README trägt dieselbe Vision, ist aber älter als die Worktrees und nennt „idle“ statt „ready“.
- limitations: Stand 7. Dezember 2026, vor worktree-management.

### PRODUCT-FIT-E19
- title: i18n-Katalog de: Zustandswörter und Statuswort
- source_url: repo:src/shared/i18n/de/environment.ts@abb81a62a
- source_type: source-code
- publisher: Minimap
- published: 2026-12-13
- retrieved: 2026-12-14
- evidence_class: verified-fact
- origin_key: repo:src/shared/i18n/de/environment.ts@abb81a62a
- duplicate_of: none
- confidence: high
- status: current
- iteration: ITER-01
- observed: Z. 147-162 "clean: 'sauber'", "dirty: 'offene Änderungen'", "mergedSquash: 'zusammengeführt (Squash)'", "missing: 'fehlt'", "unprepared: 'nicht vorbereitet'"; src/shared/i18n/de/status.ts Z. 5 "free: 'frei'".
- interpretation: Die Oberfläche kennt mehr Zustandswörter als das Glossar.
- limitations: Nur deutscher Katalog gelesen.

### PRODUCT-FIT-E20
- title: Suche nach der Worktree-Ansicht in den app-rahmen-Tickets
- source_url: repo:.scratch/app-rahmen/issues@abb81a62a
- source_type: issue-tracker
- publisher: Minimap
- published: 2026-12-13
- retrieved: 2026-12-14
- evidence_class: research-observation
- origin_key: repo:.scratch/app-rahmen/issues@abb81a62a
- duplicate_of: none
- confidence: medium
- status: current
- iteration: ITER-01
- observed: grep -l -i "worktree" .scratch/app-rahmen/issues/*.md (2026-12-14, abb81a62a): 21, 29, 31, 36, 39, 48, 54, 55, 58, 62, 63; die Treffer sind Branch-/Worktree-Namen in Arbeitsnotizen und der Git-Port (48). Status: 21 claimed/stage verify, 30 und 31 resolved, 44, 51, 56-61 ready-for-agent/stage verify.
- interpretation: Kein app-rahmen-Ticket plant etwas an der Worktree-Ansicht; Workspace-Arbeit ist unabhängig davon in Prüfung.
- limitations: Nur Wortsuche; Ticket 31 nicht ganz gelesen.

### PRODUCT-FIT-E21
- title: Clickdummy Worktrees (README)
- source_url: repo:.scratch/worktree-management/prototype/worktrees/README.md@abb81a62a
- source_type: internal-doc
- publisher: Minimap
- published: 2026-12-13
- retrieved: 2026-12-14
- evidence_class: verified-fact
- origin_key: repo:.scratch/worktree-management/prototype/worktrees/README.md@abb81a62a
- duplicate_of: none
- confidence: medium
- status: current
- iteration: ITER-01
- observed: "Ein Klick auf einen Worktree öffnet rechts seine Ansicht: seine Sessions, Kopf mit Zustand, Besitzer und Branch, Aktionen und „Neue Session“ in diesem Worktree."; "Grundlage sind die Entscheidungen Q1–Q25".
- interpretation: Die Ansicht war ursprünglich ein Session-Raster mit Kopf; Git-Listen kamen später.
- limitations: Clickdummy, nicht die gebaute App.

## Assumptions spotted
- [hypothesis] A-01: In the worktree view users mainly want to judge whether the work may go back and take the next step; watching sessions is secondary. - untested by PRODUCT-FIT-F02, PRODUCT-FIT-F09
- [hypothesis] A-02: The disorder comes from independent blocks stacked without rank; ordering by state and next step fixes it. - supported by PRODUCT-FIT-F14
- [hypothesis] A-03: The main folder is a different object than a worktree and needs its own shape. - supported by PRODUCT-FIT-F06
- [hypothesis] A-04: Tab and view should follow one object model: tab = index, view = detail. - untested by PRODUCT-FIT-F08, PRODUCT-FIT-F11
- [hypothesis] A-05: The new IA works with the git data read today (ADR 0016), no new git commands. - supported by PRODUCT-FIT-F03
- [hypothesis] A-06: Showing the next step or its blocking reason as a primary element is wanted and stays calm, without explanatory sentences. - supported by PRODUCT-FIT-F01, PRODUCT-FIT-F05
- [hypothesis] A-07: Sessions stay needed in the view but may rank lower. - supported by PRODUCT-FIT-F10, PRODUCT-FIT-F15
- [hypothesis] A-08: The new IA keeps "Minimap never merges itself" and confirmations before destructive actions. - supported by PRODUCT-FIT-F05
- [hypothesis] new: Ein Begriff für „Stufe des Lebenszyklus“ lässt sich aus den vorhandenen Zustandswörtern bilden, ohne neue Glossar-Einträge. - kind: usability - importance: medium - evidence: none
- [hypothesis] new: Die Worktree-Ansicht kann sich vom gemeinsamen Raster lösen, ohne dass Terminals der Sessions neu angehängt werden müssen. - kind: feasibility - importance: high - evidence: some
- [hypothesis] new: Der Umfang „Arbeit prüfen“ der Ansicht lässt sich von Verified Delivery abgrenzen, bevor dessen Grilling stattfindet. - kind: viability - importance: medium - evidence: none

## Open questions
- Welche Abnahmekriterien von 09, 16, 18, 20, 22 und 24 ersetzt das Redesign, und werden 16-25 vorher abgenommen? - would be answered by: Entscheidung des PO, Triage der Prüfspalte
- Wo endet „Arbeit prüfen“ in der Worktree-Ansicht, wo beginnt Verified Delivery (Diff, Nachweise, PR/CI)? - would be answered by: Grilling verified-delivery/01 oder Entscheidung im Redesign-Grilling
- Braucht das Glossar einen Begriff für Stufen, und gehören „nicht vorbereitet“ und die zusammengesetzten Zustände ins Glossar? - would be answered by: Glossar-Review (domain-modeling)
- Zeigt die Worktree-Ansicht künftig Sessions auf „braucht dich“ zuerst, und kehren Inbox-Hinweise dorthin zurück? - would be answered by: Clickdummy-Runde mit dem PO
- Berücksichtigt Zurück/Vor (app-rahmen/30, 44) die Art „worktree“ der Hauptansicht? - would be answered by: Lesen von src/renderer/src/stores/view.ts und der Tickets 30/44
- ADR 0017 ganz lesen: Welche Angaben zum Hauptordner zeigt die Statusleiste schon? - would be answered by: docs/adr/0017-git-status-in-der-statusleiste.md

## Sources unavailable
- C:/Projects/Minimap/docs/research/Minimap-Product-Research-Report-2026-12-10.md: nicht gelesen, Budget ausgeschöpft (nur im Haupt-Checkout, nicht versioniert)
- .scratch/worktree-management/research/seitenleiste-ux-2026-12-10.md: nicht gelesen, Budget ausgeschöpft (über E-010 im Register vorhanden)
