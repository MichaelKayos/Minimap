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
- Questions: Q-product-fit-01, Q-product-fit-02, Q-product-fit-03, S05, S06, S08 (S01 in Q-product-fit-01, S02–S04 in Q-product-fit-02, S07 in Q-product-fit-02 und Q-product-fit-03 mit abgedeckt)
- Queries:
  - Q-product-fit-01 | repo | PRODUCT.md@b7a743e1b ganz gelesen; git diff origin/main HEAD -- PRODUCT.md | 2026-12-13 | read 1, relevant 1 | answered
  - Q-product-fit-01 | repo | GLOSSARY.md@b7a743e1b ganz gelesen; git diff origin/main HEAD -- GLOSSARY.md | 2026-12-13 | read 1, relevant 1 | answered
  - Q-product-fit-01 | repo | grep -n -i "word beside\|seitenleiste\|sidebar\|exception\|ausnahme\|tree\|tooltip" DESIGN.md (HEAD und origin/main) | 2026-12-13 | read 1, relevant 1 | answered
  - Q-product-fit-01 | repo | SessionTreeRow.vue@b7a743e1b (grep status, Zeilen 1–12, 55–66, 145–200); git show origin/main:…/SessionTreeRow.vue \| grep row-status; git log -S"row-status" | 2026-12-13 | read 2, relevant 2 | answered
  - Q-product-fit-01 | repo | docs/user-flows.md Sitemap und Abschnitt 16a, Tastenkürzel (grep seitenleiste\|Reiter) | 2026-12-13 | read 1, relevant 1 | answered
  - Q-product-fit-01 | repo | grep tabs: src/shared/i18n/de/sidebar.ts, en/sidebar.ts; grep workspace src/shared/i18n/de/environment.ts | 2026-12-13 | read 3, relevant 2 | answered
  - Q-product-fit-01 | repo | grep -n -i seitenleiste docs/adr/*.md; ls docs/adr | 2026-12-13 | read 1, relevant 0 | no result
  - Q-product-fit-02 | repo | git tag; git rev-parse origin/main HEAD | 2026-12-13 | read 1, relevant 1 | answered
  - Q-product-fit-02 | repo | grep -rl -i "linke seitenleiste\|SidePanel\|SidebarViews\|Reiter der Seitenleiste\|sidebarTabs" .scratch --include=*.md | 2026-12-13 | read 63 Treffer, relevant 20 | answered
  - Q-product-fit-02 | repo | Status:/stage: aller Tickets unter .scratch/*/issues mit „seitenleiste\|sidebar“ (HEAD), dazu git show origin/main:<ticket> für 8 Tickets | 2026-12-13 | read 52, relevant 19 | answered
  - Q-product-fit-02 | repo | app-rahmen/issues/31 ganz; sessions/issues/42 Zeilen 1–40; integrationsreview/issues/12 ganz | 2026-12-13 | read 3, relevant 3 | answered
  - Q-product-fit-02 | repo | grep seitenleiste in design-studio/spec.md, workflows/specs/umsetzung.md, agent-inbox/spec.md, native-agent-sessions/spec.md, setup-onboarding/spec.md, always-on-agents/spec.md, worktree-management/spec.md, suche/specs/app-suche.md, sessions/spec.md, workflow-board/spec.md | 2026-12-13 | read 10, relevant 6 | answered
  - Q-product-fit-02 | repo | grep seitenleiste\|Reiter integrationsreview/specs/design-und-ux.md, befunde.md, verbesserungsplan.md | 2026-12-13 | read 3, relevant 1 | answered
  - Q-product-fit-02 | repo | worktree-management/research/seitenleiste-ux-2026-12-10.md Zeilen 1–60; design-studio/research grep „linke Seitenleiste“ | 2026-12-13 | read 3, relevant 2 | answered
  - Q-product-fit-02 | repo | git show --stat 529be81fb; Köpfe von native-agent-sessions/issues/37–45; grep Begleitfläche | 2026-12-13 | read 11, relevant 3 | answered
  - Q-product-fit-02 | repo | git log --format="%h %ad %s" -- SidePanel.vue SidebarViews.vue; git log -S"'Work'" -- src/shared/i18n; git show --stat 9c18bc147; git merge-base --is-ancestor 9c18bc147 origin/main | 2026-12-13 | read 4, relevant 3 | answered
  - Q-product-fit-02 | repo | git diff --stat origin/main HEAD -- frame-, studio-, sessions-Komponenten, stores/sidebar.ts, shared/contract/app.ts; git show origin/main:src/renderer/src/frame/pages.ts | 2026-12-13 | read 2, relevant 2 | answered
  - Q-product-fit-03 | repo | SidePanel.vue, SidebarViews.vue, stores/sidebar.ts @b7a743e1b ganz bzw. Zeilen 1–189 | 2026-12-13 | read 3, relevant 3 | answered
  - Q-product-fit-03 | repo | TitleBar.vue Kopfkommentar und Template; git show origin/main:TitleBar.vue \| grep -c "TitleAttention\|provider-settings"; TitleAttention.vue | 2026-12-13 | read 3, relevant 2 | answered
  - Q-product-fit-03 | repo | RightSidebarContent.vue Zeilen 1–131; EnvironmentStatusBar.vue Kopf und Template; stores/inbox-attention.ts grep | 2026-12-13 | read 3, relevant 2 | answered
  - Q-product-fit-03 | repo | frame/pages.ts Zeilen 1–80; MainPages.vue grep page; OverviewTop.vue Kopf; docs/howto/ansicht-im-hauptbereich.md grep Auslöser | 2026-12-13 | read 4, relevant 3 | answered
  - Q-product-fit-03 | repo | design-studio/spec.md Q2, Q9, Q11, Q17, N6; design-studio/research/ux-review-clickdummy.md grep „linke Seitenleiste“ | 2026-12-13 | read 2, relevant 2 | answered
  - S05 | repo | grep go-sessions/go-explorer über SidePanel.vue (appMenuKeys), app-rahmen/31 Kommentar „Aufbau“, user-interface/07 Status, agent-inbox/15 Kommentar zu E2E | 2026-12-13 | read 4, relevant 3 | answered
  - S06 | repo | app-rahmen/31, suche/specs/app-suche.md Q2/Q14, agent-inbox/spec.md Q29, design-studio/spec.md Q17, worktree-management/spec.md Q11, kosten/06 (Suche nach Gegenbelegen) | 2026-12-13 | read 6, relevant 6 | answered
  - S08 | repo | app-rahmen/31 „Nicht in diesem Ticket“; sessions/42 Abnahme „Umschalten und Kopf“; Commit 9c18bc147; workflow-board/spec.md Punkt 19 | 2026-12-13 | read 4, relevant 4 | answered
- Sources read: PRODUCT.md, GLOSSARY.md, DESIGN.md, README-freie Produktdokumente (docs/user-flows.md, docs/howto/ansicht-im-hauptbereich.md, docs/adr/ per grep), Quellcode der Seitenleiste und des Rahmens (SidePanel.vue, SidebarViews.vue, stores/sidebar.ts, TitleBar.vue, TitleAttention.vue, RightSidebarContent.vue, EnvironmentStatusBar.vue, frame/pages.ts, MainPages.vue, OverviewTop.vue, SessionTreeRow.vue, i18n sidebar.ts/environment.ts), Tickets und Specs unter .scratch (app-rahmen, sessions, suche, worktree-management, design-studio, workflows, agent-inbox, workflow-board, kosten, terminal, native-agent-sessions, integrationsreview, technik), git log/tag/diff gegen origin/main@abb81a62a.
- Negative results: keine Release-Tags (`git tag` leer); keine ADR zur Seitenleiste (grep „seitenleiste“ in docs/adr/*.md: nur ein Nebensatz in ADR 0014 zum Schema des Reiters); DESIGN.md enthält keine Ausnahme für die Seitenleiste von „The Word Beside the Colour Rule“ (grep exception\|ausnahme\|tree\|tooltip\|sidebar\|seitenleiste, HEAD und main); setup-onboarding/spec.md, always-on-agents/spec.md, sessions/spec.md, native-agent-sessions/spec.md und workflows/specs/umsetzung.md nennen die Seitenleiste nicht (grep „seitenleiste“); keine Nutzungsdaten, Nutzerstimmen oder Messungen zur Seitenleiste im Repository.
- Stop: answered, rund 45 Suchen, rund 55 Quellen gelesen, etwa 35 Minuten.

## Findings

### PRODUCT-FIT-F01 Vision: „Was dich braucht, zuerst“, ruhig, Status als Wort, Projekt als Mitte
- kind: product-fit
- statement: [fact] PRODUCT.md legt fünf Prinzipien fest, die jede Seitenleiste erfüllen muss: „The project is the center … files, documentation, backlog and sessions belong to one picture“, „What needs you comes first. Every view answers ‚where am I needed?‘ before anything else“, „Calm, not intrusive. Nothing interrupts; state is legible at a glance and always also in words“, „Restraint toward Claude Code and running work“ und „Files are the truth“; dazu Barrierefreiheit „everything is usable by keyboard“. Zur Informationsarchitektur der Seitenleiste selbst (Reiter, Reihenfolge, Navigation gegen Inhalt) sagen die Visionsdokumente nichts.
- evidence: PRODUCT-FIT-E01
- confidence: high
- notes: answers: Q-product-fit-01, S01; assumption: A-09 neutral; Die Vision gibt Leitplanken (Dringlichkeit zuerst, Status als Wort, Tastatur), keine Struktur. Ob ein Neuentwurf sie besser erfüllt, ist offen.

### PRODUCT-FIT-F02 Passung zur Vision: Neuordnung dient Prinzip 1 und 2, nur wenn „braucht dich“ oben bleibt
- kind: product-fit
- statement: [inference] Eine Neuordnung, die alle Orte und Objekte des Ordners in wenigen vorhersagbaren Schritten erreichbar macht, unterstützt „one picture of the project“ und „Every view answers ‚where am I needed?‘“. Sie widerspräche der Vision, sobald sie die heutigen Dringlichkeitsanzeigen der Seitenleiste (Wort „braucht dich“ an Feature Backlog und Inbox, amber Punkt an Überschriften des Baums) hinter einen Reiter oder eine tiefere Ebene schiebt.
- evidence: PRODUCT-FIT-E01, E-002, PRODUCT-FIT-E04
- confidence: medium
- notes: answers: Q-product-fit-01, S01; assumption: A-04 neutral; assumption: A-09 neutral; Folgerung aus zitierten Prinzipien und dem Code, kein Nutzerbeleg.

### PRODUCT-FIT-F03 Begriffe, die die Seitenleiste tragen muss
- kind: product-fit
- statement: [fact] GLOSSARY.md legt die Wörter fest: Die Umgebung heißt in der Oberfläche „Ordner“ (nie Workspace, Projekt, Repo); „Seitenleiste“ statt „Sidebar“ in der Oberfläche; „Workspace“ ist die Ansicht im Hauptbereich mit Feldern, und der Eintrag „Workspace“ über „Alle Sessions“ zeigt die Zahl der Felder (der Katalog `de/environment.ts` sagt ebenfalls „Workspace“, nicht „Arbeitsbereich“; „Arbeitsbereich“ steht bei *Worktree* unter _Avoid_); „Feld“ ist ein Teil des Workspace; „Feature“ heißt in diesem Repo „Bereich“, „Fenster-Bereich“ ist etwas anderes; „Feature Backlog“ ist der Name der Seite und ihres Eintrags; Status hat genau vier Wörter (braucht dich, frei, läuft, beendet), Subagent-Status und Zustellung bewusst andere; Worktree-Zustand ist „immer ein Wort“. „Keine Tabs“ steht nur bei *Anordnung* (Workspace), nicht bei der Seitenleiste.
- evidence: PRODUCT-FIT-E02, PRODUCT-FIT-E08
- confidence: high
- notes: answers: Q-product-fit-01; Die Frage des Leads nennt „Arbeitsbereich“: Im sichtbaren Text heißt der Eintrag „Workspace“; „Arbeitsbereich“ kommt nur in Code-Kommentaren vor (etwa stores/sidebar.ts Zeile 73).

### PRODUCT-FIT-F04 Status als Wort: Ticket nennt eine Ausnahme, die DESIGN.md nicht enthält; main und Branch unterscheiden sich
- kind: risk
- statement: [observation] sessions/42 nahm für den Session-Baum „rechts nur den Status-Punkt“ ab, das Wort nur in `aria-label` und Tooltip, und schreibt: „DESIGN.md hält diese Ausnahme von ‚The Word Beside the Colour Rule‘ für die Seitenleiste fest.“ DESIGN.md (HEAD und main) enthält die Regel „A status colour never appears alone: the status word … is always on screen with it“, aber keine Ausnahme. Auf main zeigt die Zeile nur den Punkt (kein `row-status`, so auch user-flows 16a.3); auf dem Feature-Branch steht das Statuswort sichtbar in der Zeile (`<span … class="row-status">{{ statusWord }}</span>`, eingeführt mit agent-providers/22).
- evidence: PRODUCT-FIT-E03, PRODUCT-FIT-E04, PRODUCT-FIT-E05, PRODUCT-FIT-E06, PRODUCT-FIT-E07
- confidence: high
- notes: answers: Q-product-fit-01, S07; assumption: A-09 neutral; Der Neuentwurf muss entscheiden, ob er dem Branch (Wort sichtbar) oder der Ausnahme aus sessions/42 folgt; die Ausnahme ist nirgends verbindlich festgehalten. Statuswort sichtbar: in-development (Branch b7a743e1b), Punkt mit Wort im Tooltip: implemented-unreleased (main abb81a62a), Stand 2026-12-13.

### PRODUCT-FIT-F05 Doku und Code nennen die Reiter verschieden
- kind: other
- statement: [observation] Der Katalog nennt die Reiter „Work | Dateien | Worktrees | Studio“ (en: „Work | Files | Worktrees | Studio“), umbenannt von „Sessions“ zu „Work“ in Commit 9c18bc147 (2026-12-11, auf main). GLOSSARY.md spricht weiter vom „Reiter Sessions“ und „Daneben der Reiter Explorer“ und nennt das Feature Backlog „erreichbar über den gleichnamigen Reiter der Seitenleiste“, obwohl es im Code eine Zeile im Reiter „Work“ ist; docs/user-flows.md 16a und die Kürzeltabelle beschreiben „Explorer | Sessions“ und „die Breite gilt für beide Reiter“. PRODUCT.md nennt dagegen schon „Work“ und „Files“.
- evidence: PRODUCT-FIT-E02, PRODUCT-FIT-E07, PRODUCT-FIT-E08, PRODUCT-FIT-E28, PRODUCT-FIT-E01
- confidence: high
- notes: answers: Q-product-fit-01, Q-product-fit-02, S07; Die Begriffe der Seitenleiste haben sich in drei Tagen schneller geändert als Glossar und User Flows; ein Neuentwurf muss beide nachziehen.

### PRODUCT-FIT-F06 Nichts davon ist veröffentlicht: main ist implemented-unreleased, der Branch in-development
- kind: product-fit
- statement: [observation] Das Repository hat keine Release-Tags. Stand 2026-12-13: auf main (abb81a62a, implemented-unreleased) die Seitenleiste mit drei Reitern „Work | Dateien | Worktrees“, im Reiter Work die Zeilen Workspace, Alle Sessions, Feature Backlog, Inbox über dem Session-Baum, Explorer, Worktree-Liste, Einklappen, Breite, Schublade, Reiter je Ordner gemerkt, rechte Seitenleiste; Hauptseiten archive, ended, inbox, features, board. Nur auf dem Feature-Branch (b7a743e1b, in-development): Reiter „Studio“, Zeile „Workflows“ mit bis zu drei laufenden Läufen, Seiten studio und workflows, Statuswort in der Baumzeile, Zähler „braucht dich“ und Anbieter-Einstellungen in der Titelzeile, Einklappen der linken Leiste im Studio unter 1440 px.
- evidence: PRODUCT-FIT-E09, E-001, E-002, E-003, E-005, PRODUCT-FIT-E18, PRODUCT-FIT-E15, PRODUCT-FIT-E05, PRODUCT-FIT-E06
- confidence: high
- notes: answers: Q-product-fit-02, S02, S07; „released“ trifft auf keine Fähigkeit zu; PRODUCT.md „Built“ beschreibt den Code, nicht ein Release.

### PRODUCT-FIT-F07 Tickets und Specs, die die linke Seitenleiste heute bestimmen, mit Stand
- kind: product-fit
- statement: [observation] Stand 2026-12-13 (HEAD b7a743e1b; main abb81a62a, wo geprüft): app-rahmen/31 Seitenleiste unter der Titelzeile (resolved; Umschalter über volle Breite, Einklappen, Menü „Ansicht → Seitenleiste“); sessions/42 Session-Baum (ready-for-agent, stage verify, auf main gleich); suche/07 Suchfelder der Seitenleiste entfernen (ready-for-agent, verify, main gleich); worktree-management/09 Reiter Worktrees (ready-for-agent, verify, main gleich); design-studio/08 Reiter Studio (Branch ready-for-agent, verify; main needs-triage); design-studio/16 rechte Seitenleiste folgt Tab (verify, Branch); workflows/06 Workflows als Hauptansicht, Zeile mit Plus (verify, nur Branch); app-rahmen/51 EnvironmentView entlasten, Aktionen der Seitenleiste (ready-for-agent, verify, main gleich); app-rahmen/60 Workspace-Umschalter am Plus der Zeile Workspace (ready-for-agent, verify); terminal/45 Gruppe „Terminals“ im Session-Baum (ready-for-agent, verify); workflow-board/49 und workflow-board/spec Punkt 19 Name „Feature Backlog“ (verify); user-interface/07 Zustand der Seitenleiste in die App-Daten (resolved); agent-inbox/spec Q29 Inbox als Zeile unter „Alle Sessions“ und „Features“. „verify“ ist die Prüfspalte, nicht geschlossen.
- evidence: PRODUCT-FIT-E10, PRODUCT-FIT-E04, PRODUCT-FIT-E11, PRODUCT-FIT-E23, PRODUCT-FIT-E20, PRODUCT-FIT-E26, PRODUCT-FIT-E22, PRODUCT-FIT-E27, PRODUCT-FIT-E29
- confidence: high
- notes: answers: Q-product-fit-02, S03, S04; Relation zum Vorhaben: alle „depended on by“ (ein Neuentwurf ändert ihr Ergebnis); keines ist ein Duplikat; app-rahmen/31 und suche/07 sind frühere Entscheidungen zur selben Fläche (siehe PRODUCT-FIT-F15).

### PRODUCT-FIT-F08 Offene Tickets, die die Seitenleiste ändern würden oder bewusst aussparen
- kind: scope
- statement: [observation] Offen (nicht in der Prüfspalte), Stand 2026-12-13: integrationsreview/12 „Projekt- und Ticketkontext in schmalen Feldern erhalten“ (needs-triage, nur Branch) verlangt „Bei Standardbreite sind Work und Worktrees in DE und EN unterscheidbar“ und nennt SidePanel.vue; design-studio/23 (needs-triage) lässt „die Seitenleiste“ den Agenten-Chat zeigen (rechte Seitenleiste); kosten/06 (needs-triage) schließt Beträge in der Seitenleiste ausdrücklich aus; native-agent-sessions/40 (needs-triage) legt die PR-Übersicht „in der bestehenden Begleitfläche“ ab, /44 Dienste ebenfalls in die Begleitfläche (Status nicht gelesen), also neben dem Chat im Feld, nicht in der linken Leiste.
- evidence: PRODUCT-FIT-E12, PRODUCT-FIT-E24, PRODUCT-FIT-E25
- confidence: high
- notes: answers: Q-product-fit-02, S03, S04; assumption: A-07 neutral; integrationsreview/12 überschneidet sich mit dem Vorhaben (contains: Unterscheidbarkeit der Reiter) und wäre bei einem Neuentwurf zu verschmelzen oder hinfällig; kosten/06 und native-agent-sessions/40, 44 sind Gegenbeispiele für „jede neue Fähigkeit landet links“.

### PRODUCT-FIT-F09 Internes Review: vier gleich breite Reiter kürzen „Work…“ und „Datei…“
- kind: product-fit
- statement: [observation] Das Integrationsreview zu PR 34 (design-und-ux.md) hält an Bildern bei 1720 × 980 und unter Windows fest: „Die vier gleich breiten Reiter zeigen trotzdem ‚Work‘ neben ‚Work…‘, deutsch zusätzlich ‚Datei…‘. IR-12 hat Vorrang vor kosmetischen Änderungen.“ Im Code dürfen die Wörter kürzen: „Vier Reiter in der schmalsten Leiste: wenig Rand, das Wort darf kürzen“ (`text-overflow: ellipsis`).
- evidence: PRODUCT-FIT-E13, PRODUCT-FIT-E12, E-001
- confidence: medium
- notes: answers: Q-product-fit-02, Q-product-fit-03, S07; assumption: A-02 neutral; Belegt ein Problem der Beschriftung bei vier Reitern (ein internes Review, ein Ursprung), nicht, dass Nutzer Inhalte gleichzeitig brauchen; das Review sieht IR-12 als Lösung durch Verteilung nach Textbreite, nicht als Neuentwurf.

### PRODUCT-FIT-F10 Die Seitenleiste wächst mit jedem Bereich
- kind: product-fit
- statement: [observation] SidePanel.vue und SidebarViews.vue wurden zwischen 2026-12-09 und 2026-12-13 in 42 Commits geändert (2, 15, 11, 7, 7 je Tag). In diesem Zeitraum kamen die Zeilen Workspace, Inbox und Workflows, die Reiter Worktrees und Studio, das Entfernen der Suchfelder und die Umbenennung zu „Work“ hinzu; vier Bereiche (worktree-management, design-studio, workflows, agent-inbox) haben je einen eigenen Eintrag links bekommen.
- evidence: PRODUCT-FIT-E14, E-001, E-003
- confidence: high
- notes: answers: Q-product-fit-02, S07; assumption: A-03 supports; assumption: A-07 neutral; Belegt Wachstum und häufige Änderung der Fläche, nicht, dass sie für Nutzer unübersichtlich ist.

### PRODUCT-FIT-F11 Keine Nutzer außer dem Eigentümer, kein Beleg für das Problem
- kind: product-fit
- statement: [fact] PRODUCT.md: „No known users besides the owner, no testimonials, no customers, no metrics. Future work must not invent any.“ Für das Problem liegt nur die Aussage des Produktverantwortlichen vor (E-004, „Nur meine Erfahrung“).
- evidence: PRODUCT-FIT-E01, E-004
- confidence: high
- notes: answers: Q-product-fit-01, S01; assumption: A-01 neutral; assumption: A-02 neutral; assumption: A-03 neutral; A-01 bis A-03 bleiben ungetestet; Belege müssen aus Selbstbeobachtung, Clickdummy-Test oder dem internen Review kommen.

### PRODUCT-FIT-F12 Bereits vorhandene Recherche zur Seitenleiste, entgegen dem Paket
- kind: other
- statement: [observation] Das Paket sagt „Existing research on the sidebar: none found“. Es gibt aber worktree-management/research/seitenleiste-ux-2026-12-10.md (564 Zeilen, wie Conductor und andere Agenten-Werkzeuge Worktrees in ihrer Seitenleiste zeigen) und design-studio/research/ux-review-clickdummy.md (Flächen und Breiten mit linker Seitenleiste im Studio).
- evidence: PRODUCT-FIT-E23, PRODUCT-FIT-E21
- confidence: high
- notes: answers: Q-product-fit-02; Für die Perspektiven prior-art und ux nachzuziehen; hier nur Zeilen 1–60 bzw. per grep gelesen.

### PRODUCT-FIT-F13 Abgrenzung zur Titelzeile, rechten Seitenleiste und Statusleiste
- kind: product-fit
- statement: [observation] Titelzeile: Menü (nicht macOS), Knopf der Seitenleiste, Zurück/Vor, Ordner-Umschalter (Logo, Ordner, Branch), „Projekt einrichten …“, Lupe der Suche, Knopf der rechten Seitenleiste; nur auf dem Branch zusätzlich der Zähler „braucht dich“ der Inbox (TitleAttention) und Anbieter-Einstellungen. Rechte Seitenleiste: genau eine Session oder Shell (Leseansicht/Terminal mit Statuswort, „zum Workspace“, Schließen), im Studio die Karte des Prototyps, sonst ein leerer Zustand; sie ist auf main. Statusleiste: Pfad, Name der aktiven Anordnung, Branch, Zustand des Checkouts, „Zustellung angehalten“ der Inbox. Linke Seitenleiste: Navigation zu Hauptseiten plus Objektbäume und Listen.
- evidence: PRODUCT-FIT-E15, PRODUCT-FIT-E16, PRODUCT-FIT-E17, PRODUCT-FIT-E02, E-001, E-002
- confidence: high
- notes: answers: Q-product-fit-03, S07; assumption: A-08 neutral; Überschneidungen: Branch in Titelzeile und Statusleiste; Workspace über Zeile links, „Workspace öffnen“ im Raster und Name in der Statusleiste; „braucht dich“ in Titelzeile (Branch), an Feature Backlog und Inbox. Ordnerwechsel und Suche sind schon aus der Seitenleiste in die Titelzeile gewandert (app-rahmen/31, suche/07).

### PRODUCT-FIT-F14 Abgrenzung zum Hauptbereich: Seiten haben verschiedene Einstiege, nur fünf Orte werden markiert
- kind: product-fit
- statement: [observation] Der Hauptbereich kennt die Seiten archive, ended, inbox, features, board (main) sowie studio und workflows (Branch), dazu Raster, Workspace (Anordnung) und Detailansicht. `place` in SidebarViews.vue setzt `aria-current` nur für workspace, grid, features (auch Board), workflows und inbox; Archiv, Beendet, Studio, Worktree-Ansicht, Vollbild und Detailansicht bekommen keine Markierung. Archiv, Beendet, Autopilot und „Workspace öffnen“ erreicht man über den Kopf des Rasters (OverviewTop.vue), das Studio über den Reiter Studio, das Board über das Feature Backlog. Das Rezept für eine neue Hauptseite legt ihren Auslöser in den Kopf des Rasters, nicht in die Seitenleiste.
- evidence: E-002, PRODUCT-FIT-E18, PRODUCT-FIT-E19
- confidence: high
- notes: answers: Q-product-fit-03, S07; assumption: A-01 neutral; Beobachtung der Struktur, kein Beleg für Orientierungsverlust.

### PRODUCT-FIT-F15 Das Studio stellt die linke Seitenleiste in der Rangfolge nach hinten
- kind: product-fit
- statement: [observation] Spec design-studio N6: „Im Studio ist die linke Seitenleiste eingeklappt (Reiter bleibt erreichbar)“; das UX-Review nennt die Rangfolge „Seite ≥ 560 px > Chat 360–400 px > Rückmeldungen 300 px > linke Seitenleiste“ und „Sieben Flächen gleichzeitig“ bei 1280 px als Obergrenze. Der Store setzt das um (`studioFoldsLeft`, unter 1440 px, nur auf dem Branch).
- evidence: PRODUCT-FIT-E20, PRODUCT-FIT-E21, E-005
- confidence: high
- notes: answers: Q-product-fit-03, S06; assumption: A-06 neutral; assumption: A-08 neutral; Ein Neuentwurf muss einen Modus kennen, in dem die linke Leiste weg ist und ihr Inhalt (Studio-Prototypen) über Tableiste und Titelzeile erreichbar bleibt.

### PRODUCT-FIT-F16 Abhängigkeiten: Vertrag, Einstellungen, Menü und Tests reichen über den Renderer hinaus
- kind: dependency
- statement: [inference] Die Reiter sind Teil des gemeinsamen Vertrags (`SidebarTab` aus `shared/contract/app.ts`, mit Schema laut ADR 0014), der gemerkte Reiter je Ordner liegt in den Einstellungen des Hauptprozesses (`sidebarTabs`, user-interface/07 resolved), Einklappen und der Menüeintrag „Ansicht → Seitenleiste“ wurden in app-rahmen/31 im Hauptprozess gebaut (`main/sidebar-collapsed.ts`, `app.sidebarToggleRequested`), und die Kürzel Strg+Umschalt+E/S hängen am Menü „Gehe zu“ (`appMenuKeys(… 'go-sessions')`). E2E-Fälle wählen Bereiche der Seitenleiste gezielt an (agent-inbox/15). Eine Neuordnung, die Reiter umbenennt oder entfernt, berührt darum wahrscheinlich Vertrag, Menü und E2E, nicht nur den Renderer.
- evidence: PRODUCT-FIT-E10, PRODUCT-FIT-E29, E-001, E-005, PRODUCT-FIT-E30
- confidence: medium
- notes: answers: S05; assumption: A-05 contradicts; Tiefe gehört zur Perspektive feasibility; hier nur aus Tickets und Importen geschlossen, Hauptprozess-Code nicht gelesen.

### PRODUCT-FIT-F17 Nebenwirkung: Der Neuentwurf kehrt junge, abgenommene Entscheidungen um
- kind: risk
- statement: [observation] Die heutige Form ist Ergebnis von Entscheidungen der letzten Woche: app-rahmen/31 machte den Umschalter über die volle Breite zur „ruhigeren Form aus dem Klick-Dummy“, vom Nutzer am 2026-12-08 unter Windows „alles wie gewünscht“ geprüft; suche/07 und die Spec app-suche (Q2, Q14) entfernten die Suchfelder der Seitenleiste „ersatzlos“ und knüpfen den vorgewählten Filter an den Reiter („Files → Dateien, Work → Sessions“); agent-inbox Q29 legte die Inbox als Zeile unter „Alle Sessions“ und „Features“ fest; design-studio Q17 den Einstieg als „Reiter ‚Studio‘ in der linken Seitenleiste“; worktree-management Q11 den Reiter „Worktrees“. Die Kürzel Strg+Umschalt+E/S ersetzen seit sessions/42 „Session wechseln“.
- evidence: PRODUCT-FIT-E10, PRODUCT-FIT-E11, PRODUCT-FIT-E22, PRODUCT-FIT-E20, PRODUCT-FIT-E23, PRODUCT-FIT-E04
- confidence: high
- notes: answers: S06, S08; assumption: A-04 neutral; assumption: A-07 neutral; Gegenbeleg im Sinne von deep: Die Entscheidungen sind jung und einzeln getroffen, keine vergleicht eine Gesamtstruktur. Ein Neuentwurf müsste Specs von fünf Bereichen, Suche-Filter und Kürzel nachziehen.

### PRODUCT-FIT-F18 Frühere Entscheidungen zur Struktur
- kind: product-fit
- statement: [observation] app-rahmen/31 schloss aus: „Die flache Liste ‚Alle Sessions / Features / Aktiv / Beendet‘ aus dem Dummy. Sie war nur Platzhalter; der Session-Baum bleibt.“ sessions/42 begann mit „Explorer | Sessions“ und einem Suchfeld im Baum; Commit 9c18bc147 (2026-12-11) benannte „Sessions“ in „Work“ um; workflow-board/spec Punkt 19 benannte „Features“ in „Feature Backlog“ um, „ebenso ihr Reiter in der Seitenleiste“; kosten/06 entschied nach dem Klick-Dummy: „Kosten erscheinen nur in eigenen Ansichten, nicht im Board, nicht an Kacheln und nicht in der Seitenleiste.“ Keine ADR behandelt die Seitenleiste.
- evidence: PRODUCT-FIT-E10, PRODUCT-FIT-E04, PRODUCT-FIT-E28, PRODUCT-FIT-E27, PRODUCT-FIT-E24
- confidence: high
- notes: answers: S08; Eine flache Navigationsliste wurde schon einmal als Platzhalter verworfen, ohne Begründung über „Session-Baum bleibt“ hinaus; eine Entscheidung gegen eine Trennung von Navigation und Inhalt ist nicht dokumentiert.

### PRODUCT-FIT-F19 Leitplanken für den Neuentwurf
- kind: product-fit
- statement: [recommendation] Der Clickdummy sollte als feste Anforderungen übernehmen: Wörter aus GLOSSARY.md (Ordner, Workspace, Feld, Feature Backlog, Seitenleiste, vier Statuswörter); „braucht dich“ als Wort sichtbar an der obersten Ebene; Entscheidung zu Statuswort oder Punkt in der Baumzeile, danach in DESIGN.md festhalten; Tastatur (Reiter-Kürzel oder Ersatz, Baum-Tastatur, `aria-current` für jede Hauptseite); Schublade, Einklappen und Studio-Einklappen; keine Suchfelder und keine Kosten in der Leiste; Platz für neue Bereiche ohne neue Reiter, wie es native-agent-sessions schon über die Begleitfläche löst; dazu Glossar und User Flows nachziehen und integrationsreview/12 einbeziehen.
- evidence: PRODUCT-FIT-E01, PRODUCT-FIT-E02, PRODUCT-FIT-E03, PRODUCT-FIT-E11, PRODUCT-FIT-E24, PRODUCT-FIT-E25, PRODUCT-FIT-E12
- confidence: medium
- notes: answers: Q-product-fit-01, Q-product-fit-03; assumption: A-09 neutral; Empfehlung aus den Befunden F01–F18.

## Evidence candidates

### PRODUCT-FIT-E01
- title: PRODUCT.md: Prinzipien, Fähigkeiten, Belege
- source_url: repo:PRODUCT.md@b7a743e1b
- source_type: internal-doc
- publisher: Minimap
- published: 2026-12-13
- retrieved: 2026-12-13
- evidence_class: verified-fact
- origin_key: repo:PRODUCT.md@b7a743e1b
- duplicate_of: none
- confidence: high
- status: current
- iteration: ITER-01
- observed: Zeilen 69–75 „1. The project is the center … 2. What needs you comes first. Every view answers ‚where am I needed?‘ before anything else. 3. Calm, not intrusive. Nothing interrupts; state is legible at a glance and always also in words. 4. Restraint toward Claude Code and running work … 5. Files are the truth.“; Zeile 61 „Status is always also a word, never color alone.“; Zeile 67 „No known users besides the owner, no testimonials, no customers, no metrics. Future work must not invent any.“; Zeile 53 nennt „the Work tab“ und „Files (Dateien in German)“; Zeile 79 „everything is usable by keyboard“. Diff zu main nur in Operating Context (native Aufgaben).
- interpretation: Verbindliche Leitplanken der Vision; zur Struktur der Seitenleiste schweigt das Dokument.
- limitations: Produktdokument des Eigentümers; beschreibt Absicht, keine Nutzung.

### PRODUCT-FIT-E02
- title: GLOSSARY.md: Begriffe Umgebung, Status, Workspace, Feld, Feature/Bereich, Session-Baum, Titelzeile, Feature Backlog
- source_url: repo:GLOSSARY.md@b7a743e1b
- source_type: internal-doc
- publisher: Minimap
- published: 2026-12-13
- retrieved: 2026-12-13
- evidence_class: verified-fact
- origin_key: repo:GLOSSARY.md@b7a743e1b
- duplicate_of: none
- confidence: high
- status: current
- iteration: ITER-01
- observed: Z. 11 „Im sichtbaren Text der Oberfläche heißt sie überall Ordner“; Z. 48 Status „genau vier“; Z. 73 Worktree „_Avoid_: Arbeitsbereich, Workspace“; Z. 137 „In diesem Repo ist jedes Feature ein Bereich“; Z. 148 Feature Backlog „erreichbar über den gleichnamigen Reiter der Seitenleiste“; Z. 158 Session-Baum „Der Reiter Sessions der Seitenleiste … Daneben der Reiter Explorer“, „_Avoid_: … Sidebar (in der Oberfläche heißt sie ‚Seitenleiste‘)“; Z. 240–251 Feld, Workspace („‚Workspace‘ über ‚Alle Sessions‘ zeigt die Zahl der Felder“), Anordnung „Keine Tabs“; Z. 255 Titelzeile mit Inhalten; Z. 260 Suche „die Seitenleiste hat kein eigenes Suchfeld mehr“.
- interpretation: Festes Vokabular, das der Neuentwurf übernehmen muss; Stellen zu Reitern sind veraltet.
- limitations: Glossar hinkt dem Code bei den Reiternamen hinterher.

### PRODUCT-FIT-E03
- title: DESIGN.md: Regel „Word Beside the Colour“ ohne Ausnahme
- source_url: repo:DESIGN.md@b7a743e1b
- source_type: internal-doc
- publisher: Minimap
- published: 2026-12-13
- retrieved: 2026-12-13
- evidence_class: research-observation
- origin_key: repo:DESIGN.md@b7a743e1b
- duplicate_of: none
- confidence: high
- status: current
- iteration: ITER-01
- observed: Z. 151 „The Word Beside the Colour Rule. A status colour never appears alone: the status word (needs you, running, ready, ended) is always on screen with it“. grep -n -i "exception\|ausnahme\|tree\|tooltip" DESIGN.md: kein Treffer; grep "seitenleiste\|sidebar": nur Farbwert Z. 6. Auf origin/main (abb81a62a) grep "session tree\|exception": kein Treffer.
- interpretation: Die in sessions/42 genannte Ausnahme ist in DESIGN.md nicht festgehalten.
- limitations: Nur per grep geprüft, Datei nicht ganz gelesen.

### PRODUCT-FIT-E04
- title: Ticket sessions/42 Session-Baum in der Seitenleiste
- source_url: repo:.scratch/sessions/issues/42-session-baum-in-der-seitenleiste.md@b7a743e1b
- source_type: issue-tracker
- publisher: Minimap
- published: unknown
- retrieved: 2026-12-13
- evidence_class: verified-fact
- origin_key: repo:.scratch/sessions/issues/42-session-baum-in-der-seitenleiste.md@b7a743e1b
- duplicate_of: none
- confidence: high
- status: current
- iteration: ITER-01
- observed: stage: verify, Status: ready-for-agent (main gleich). „links ein Umschalter ‚Explorer | Sessions‘“; „Strg+Umschalt+S ersetzt ‚Session wechseln‘“; „Session-Zeilen zeigen Titel und rechts nur den Status-Punkt … Das Status-Wort steht im aria-label und im Tooltip. Überschriften zeigen einen amber Punkt, wenn darunter … eine Session dich braucht … DESIGN.md hält diese Ausnahme von ‚The Word Beside the Colour Rule‘ für die Seitenleiste fest.“; Abschnitt „Suche“ mit Feld „Session suchen“ (später durch suche/07 entfernt).
- interpretation: Ursprüngliche Struktur und die Ausnahme beim Statuswort.
- limitations: Zeilen 1–40 gelesen; Teile sind durch spätere Tickets überholt.

### PRODUCT-FIT-E05
- title: SessionTreeRow.vue auf dem Branch mit sichtbarem Statuswort
- source_url: repo:src/renderer/src/components/sessions/SessionTreeRow.vue@b7a743e1b
- source_type: source-code
- publisher: Minimap
- published: unknown
- retrieved: 2026-12-13
- evidence_class: verified-fact
- origin_key: repo:src/renderer/src/components/sessions/SessionTreeRow.vue@b7a743e1b
- duplicate_of: none
- confidence: high
- status: current
- iteration: ITER-01
- observed: Z. 59–61 `statusWord` aus `sessionStatusWord(row.session.status)`; Z. 161 `<span v-else-if="statusWord" class="row-status">{{ statusWord }}</span>` vor dem Punkt; git log -S"row-status": 3a8a41bcb, 4ccb28df5 (agent-providers/22).
- interpretation: Auf dem Branch steht das Statuswort in jeder Session-Zeile.
- limitations: Nur Code gelesen, nicht in der laufenden App gesehen.

### PRODUCT-FIT-E06
- title: SessionTreeRow.vue auf main ohne Statuswort
- source_url: repo:src/renderer/src/components/sessions/SessionTreeRow.vue@abb81a62a
- source_type: source-code
- publisher: Minimap
- published: unknown
- retrieved: 2026-12-13
- evidence_class: research-observation
- origin_key: repo:src/renderer/src/components/sessions/SessionTreeRow.vue@abb81a62a
- duplicate_of: none
- confidence: high
- status: current
- iteration: ITER-01
- observed: git show origin/main:src/renderer/src/components/sessions/SessionTreeRow.vue | grep -n "row-status": kein Treffer.
- interpretation: Auf main zeigt die Baumzeile nur den Punkt.
- limitations: Nur per grep auf die Klasse geprüft.

### PRODUCT-FIT-E07
- title: docs/user-flows.md Abschnitt 16a und Kürzel
- source_url: repo:docs/user-flows.md@b7a743e1b
- source_type: internal-doc
- publisher: Minimap
- published: unknown
- retrieved: 2026-12-13
- evidence_class: verified-fact
- origin_key: repo:docs/user-flows.md@b7a743e1b
- duplicate_of: none
- confidence: high
- status: current
- iteration: ITER-01
- observed: „Stand: 4. Dezember 2026“; Z. 255 „Oben in der Seitenleiste schaltet Explorer | Sessions zwischen Datei-Baum und Session-Baum um“; Z. 257 „Jede Session-Zeile zeigt den Titel und rechts den Status-Punkt; das Status-Wort steht im Tooltip“; Z. 262 „Die Breite gilt für beide Reiter“; Z. 376–377 Cmd+Shift+E „Reiter Explorer“, Cmd+Shift+S „Reiter Sessions“.
- interpretation: User Flows beschreiben die Seitenleiste vor Work, Worktrees, Studio und Statuswort.
- limitations: Dokument ist laut Kopf vom 4. Dezember; nur 16a und Kürzel gelesen.

### PRODUCT-FIT-E08
- title: Katalog: Reiter- und Eintragsnamen der Seitenleiste
- source_url: repo:src/shared/i18n/de/sidebar.ts@b7a743e1b
- source_type: source-code
- publisher: Minimap
- published: unknown
- retrieved: 2026-12-13
- evidence_class: verified-fact
- origin_key: repo:src/shared/i18n/de/sidebar.ts@b7a743e1b
- duplicate_of: none
- confidence: high
- status: current
- iteration: ITER-01
- observed: de Z. 41 `tabs: { sessions: 'Work', explorer: 'Dateien', worktrees: 'Worktrees', studio: 'Studio' }`; en/sidebar.ts Z. 39 `tabs: { sessions: 'Work', explorer: 'Files', worktrees: 'Worktrees', studio: 'Studio' }`; de Z. 160 `features: 'Feature Backlog'`; de/environment.ts Z. 309 `workspace: 'Workspace'`.
- interpretation: Sichtbare Namen; der Reiter heißt „Work“, der Eintrag „Workspace“.
- limitations: Nur die Zeilen per grep gelesen.

### PRODUCT-FIT-E09
- title: Keine Release-Tags; Stand von main und Branch
- source_url: repo:.git@b7a743e1b
- source_type: source-code
- publisher: Minimap
- published: 2026-12-13
- retrieved: 2026-12-13
- evidence_class: research-observation
- origin_key: repo:.git@b7a743e1b
- duplicate_of: none
- confidence: high
- status: current
- iteration: ITER-01
- observed: `git tag`: keine Ausgabe; origin/main = abb81a62a (2026-12-13 21:53), HEAD = b7a743e1b (2026-12-13 23:14); git show origin/main:src/renderer/src/frame/pages.ts: `simplePages = ['archive', 'ended', 'inbox']`, `PageKind = SimplePage | 'features' | 'board'`; git show origin/main:SidePanel.vue Z. 83 `['sessions', 'explorer', 'worktrees']`.
- interpretation: Nichts ist released; main ist implemented-unreleased, Branch-Inhalte in-development.
- limitations: Release-Notizen außerhalb des Repos (etwa GitHub Releases) nicht geprüft.

### PRODUCT-FIT-E10
- title: Ticket app-rahmen/31 Seitenleiste unter der Titelzeile
- source_url: repo:.scratch/app-rahmen/issues/31-seitenleiste-unter-der-titelzeile.md@b7a743e1b
- source_type: issue-tracker
- publisher: Minimap
- published: unknown
- retrieved: 2026-12-13
- evidence_class: verified-fact
- origin_key: repo:.scratch/app-rahmen/issues/31-seitenleiste-unter-der-titelzeile.md@b7a743e1b
- duplicate_of: none
- confidence: high
- status: current
- iteration: ITER-01
- observed: Status: resolved. „Die Seitenleiste bekommt die ruhigere Form aus dem Klick-Dummy … die Reiter sind ein Schalter über die volle Breite, und Suche und Ordnerwechsel … verschwinden aus ihr.“ „Nicht in diesem Ticket: Die flache Liste ‚Alle Sessions / Features / Aktiv / Beendet‘ aus dem Dummy. Sie war nur Platzhalter; der Session-Baum bleibt.“ Aufbau: „main/sidebar-collapsed.ts … Vertrag app.sidebarCollapsed … Menü: ‚Ansicht → Seitenleiste‘ (sidebar-toggle)“. „2026-12-08: Vom Nutzer unter Windows von Hand geprüft: alles wie gewünscht.“
- interpretation: Junge, abgenommene Entscheidung zur Form; Einklappen hängt am Hauptprozess.
- limitations: Beschreibt den Stand vom 2026-12-08; spätere Änderungen (user-interface/07) können den Speicherort verschoben haben.

### PRODUCT-FIT-E11
- title: Spec suche/app-suche und Ticket suche/07: keine Suchfelder in der Seitenleiste
- source_url: repo:.scratch/suche/specs/app-suche.md@b7a743e1b
- source_type: internal-doc
- publisher: Minimap
- published: unknown
- retrieved: 2026-12-13
- evidence_class: verified-fact
- origin_key: repo:.scratch/suche/specs/app-suche.md@b7a743e1b
- duplicate_of: none
- confidence: high
- status: current
- iteration: ITER-01
- observed: Z. 19 „Q2 Kontext: Aus einem Reiter der Seitenleiste geöffnet, ist dessen Filter vorgewählt (Files → Dateien, Work → Sessions).“ Z. 44 „Die Suchfelder der Seitenleiste (Work, Worktrees) entfallen ersatzlos.“ Ticket suche/07: stage verify, Status ready-for-agent (main gleich).
- interpretation: Suche ist bewusst aus der Seitenleiste in die Titelzeile gewandert; Filter hängt am Reiter.
- limitations: Spec nur per grep gelesen.

### PRODUCT-FIT-E12
- title: Ticket integrationsreview/12 Orientierung in schmalen Feldern
- source_url: repo:.scratch/integrationsreview/issues/12-orientierung.md@b7a743e1b
- source_type: issue-tracker
- publisher: Minimap
- published: 2026-12-13
- retrieved: 2026-12-13
- evidence_class: verified-fact
- origin_key: repo:.scratch/integrationsreview/issues/12-orientierung.md@b7a743e1b
- duplicate_of: none
- confidence: high
- status: current
- iteration: ITER-01
- observed: Status: needs-triage; nicht auf origin/main. „Work und Work… sind schwer auseinanderzuhalten.“ „Seitennavigation nach Textbreite verteilen.“ Abnahme „Bei Standardbreite sind Work und Worktrees in DE und EN unterscheidbar.“ Nennt src/renderer/src/components/frame/SidePanel.vue.
- interpretation: Offenes Ticket, das die Reiterzeile ändern würde; überschneidet sich mit dem Vorhaben.
- limitations: Vorschlag aus einem Review, nicht triagiert.

### PRODUCT-FIT-E13
- title: Integrationsreview design-und-ux: gekürzte Reiter
- source_url: repo:.scratch/integrationsreview/specs/design-und-ux.md@b7a743e1b
- source_type: internal-doc
- publisher: Minimap
- published: 2026-12-13
- retrieved: 2026-12-13
- evidence_class: research-observation
- origin_key: repo:.scratch/integrationsreview/specs/design-und-ux.md@b7a743e1b
- duplicate_of: none
- confidence: medium
- status: current
- iteration: ITER-01
- observed: Z. 13 „Karten, Menü und Sidebar ordnen sich der Arbeit unter. Die vier gleich breiten Reiter zeigen trotzdem ‚Work‘ neben ‚Work…‘, deutsch zusätzlich ‚Datei…‘. IR-12 hat Vorrang vor kosmetischen Änderungen.“ (Bilder projekt.png 1720 × 980, electron.png unter Windows).
- interpretation: Internes Review sieht die Beschriftung der vier Reiter als Problem, die Seitenleiste sonst als zurückhaltend.
- limitations: Ein Review, ein Ursprung; Bilder nicht selbst angesehen.

### PRODUCT-FIT-E14
- title: Änderungshäufigkeit von SidePanel.vue und SidebarViews.vue
- source_url: repo:src/renderer/src/components/frame/SidebarViews.vue@b7a743e1b
- source_type: source-code
- publisher: Minimap
- published: 2026-12-13
- retrieved: 2026-12-13
- evidence_class: research-observation
- origin_key: repo:git-log:SidePanel.vue+SidebarViews.vue@b7a743e1b
- duplicate_of: none
- confidence: high
- status: current
- iteration: ITER-01
- observed: git log -- SidePanel.vue SidebarViews.vue: 42 Commits; je Tag 2026-12-09: 2, -10: 15, -11: 11, -12: 7, -13: 7; SidebarViews.vue angelegt 2026-12-09. Darunter cb42120ce „design-studio/08: Reiter ‚Studio‘ …“, 4bdbb3af5 „workflows/06: Workflow-Bibliothek …“, b35945fc5 „suche/07: Suchfelder der Seitenleiste entfernt“, 9c18bc147 „… Work-Reiter …“, cf824f553 „app-rahmen/60: Workspace-Auswahl …“, c5227dfba „agent-inbox/05 …“.
- interpretation: Die Fläche ist der Sammelpunkt neuer Bereiche und ändert sich fast täglich.
- limitations: Zählt Commits, nicht Umfang; Merge-Commits eingeschlossen.

### PRODUCT-FIT-E15
- title: TitleBar.vue und TitleAttention.vue
- source_url: repo:src/renderer/src/components/frame/TitleBar.vue@b7a743e1b
- source_type: source-code
- publisher: Minimap
- published: unknown
- retrieved: 2026-12-13
- evidence_class: verified-fact
- origin_key: repo:src/renderer/src/components/frame/TitleBar.vue@b7a743e1b
- duplicate_of: none
- confidence: high
- status: current
- iteration: ITER-01
- observed: Kopfkommentar: „Links ☰ … und in einer Umgebung der Knopf der Seitenleiste … der Umschalter des Ordners (FolderSwitcher.vue: Logo, Ordner, Branch), rechts ‚Projekt einrichten …‘, dann die Lupe der Suche … und der Knopf der rechten Seitenleiste“; Template: Zurück/Vor, `<TitleAttention />` (zeigt `t.workflow.needsYou.count(attention.total)`), Knopf `provider-settings`. git show origin/main:TitleBar.vue | grep -c "TitleAttention\|provider-settings": 0.
- interpretation: Titelzeile trägt Navigation (Zurück/Vor), Ordner, Suche; der Zähler „braucht dich“ ist nur auf dem Branch.
- limitations: FolderSwitcher.vue nicht gelesen.

### PRODUCT-FIT-E16
- title: RightSidebarContent.vue
- source_url: repo:src/renderer/src/components/frame/RightSidebarContent.vue@b7a743e1b
- source_type: source-code
- publisher: Minimap
- published: unknown
- retrieved: 2026-12-13
- evidence_class: verified-fact
- origin_key: repo:src/renderer/src/components/frame/RightSidebarContent.vue@b7a743e1b
- duplicate_of: none
- confidence: high
- status: current
- iteration: ITER-01
- observed: `session = props.sessions.find(({ id }) => id === sidebar.sessionId)`, `shell = sidebar.shellId ? …`, Status über `sessionStatusWord`/`shellStateWord`; `toWorkspace()`, `clear()`; Template: ReadingView, sonst `<StudioSidebarCard v-else-if="studioSidebar.card" />`, sonst `<RightSidebarEmpty …>`. Datei existiert auf origin/main.
- interpretation: Die rechte Seitenleiste hält genau ein Objekt neben dem Hauptbereich, keine Navigation.
- limitations: Store right-sidebar.ts nicht gelesen.

### PRODUCT-FIT-E17
- title: EnvironmentStatusBar.vue
- source_url: repo:src/renderer/src/components/frame/EnvironmentStatusBar.vue@b7a743e1b
- source_type: source-code
- publisher: Minimap
- published: unknown
- retrieved: 2026-12-13
- evidence_class: verified-fact
- origin_key: repo:src/renderer/src/components/frame/EnvironmentStatusBar.vue@b7a743e1b
- duplicate_of: none
- confidence: high
- status: current
- iteration: ITER-01
- observed: „Die Fußzeile einer Umgebung …: Pfad des Ordners und, in einem Repo, der Git-Branch; mit nutzbarem Git daneben der Zustand des Checkouts (app-rahmen/48).“ Template: Pfad, `workspace-context` (activeName), Branch, `checkout`-Teile, `inbox-paused`.
- interpretation: Statusleiste zeigt Zustand, nicht Navigation.
- limitations: Nur Kopf und Template-Klassen gelesen.

### PRODUCT-FIT-E18
- title: frame/pages.ts: Seiten des Hauptbereichs
- source_url: repo:src/renderer/src/frame/pages.ts@b7a743e1b
- source_type: source-code
- publisher: Minimap
- published: unknown
- retrieved: 2026-12-13
- evidence_class: verified-fact
- origin_key: repo:src/renderer/src/frame/pages.ts@b7a743e1b
- duplicate_of: none
- confidence: high
- status: current
- iteration: ITER-01
- observed: `const simplePages = ['archive', 'ended', 'inbox', 'studio'] as const`; `export type PageKind = SimplePage | 'features' | 'board' | 'workflows'`; `hasPageFilter`: board, features, inbox. SidebarViews.vue Z. 41–46 `place`: inbox/workflows, `view.kind === 'open'` → workspace, Vollbild/simplePage/worktree → undefined, sonst features oder grid.
- interpretation: Sieben Seiten plus Raster, Workspace, Detailansicht; die Seitenleiste markiert nur fünf Orte.
- limitations: Board-Zuordnung zu „features“ aus `workflowView` geschlossen, nicht in der App geprüft.

### PRODUCT-FIT-E19
- title: OverviewTop.vue und Rezept „Ansicht im Hauptbereich“
- source_url: repo:docs/howto/ansicht-im-hauptbereich.md@b7a743e1b
- source_type: internal-doc
- publisher: Minimap
- published: unknown
- retrieved: 2026-12-13
- evidence_class: verified-fact
- origin_key: repo:docs/howto/ansicht-im-hauptbereich.md@b7a743e1b
- duplicate_of: none
- confidence: high
- status: current
- iteration: ITER-01
- observed: Rezept Z. 12 „Auslöser: ein Knopf, der { type: 'page', kind } an navigate gibt; im Raster über das Ereignis list von …/OverviewTop.vue“. OverviewTop.vue@b7a743e1b Kopf: „Der Kopf über dem Raster …: Überschrift, die Knöpfe zu ‚Autopilot‘, ‚Beendet‘ und ‚Archiv‘, davor ‚Workspace öffnen‘ …, die Zähler je Status“.
- interpretation: Ein zweiter Navigationsort für Seiten liegt im Kopf des Rasters.
- limitations: OverviewTop.vue nur Kopf und grep gelesen.

### PRODUCT-FIT-E20
- title: Spec design-studio: Q2, Q9, Q17, N6
- source_url: repo:.scratch/design-studio/spec.md@b7a743e1b
- source_type: internal-doc
- publisher: Minimap
- published: unknown
- retrieved: 2026-12-13
- evidence_class: verified-fact
- origin_key: repo:.scratch/design-studio/spec.md@b7a743e1b
- duplicate_of: none
- confidence: high
- status: current
- iteration: ITER-01
- observed: Z. 53 „Q17 Einstieg: Reiter ‚Studio‘ in der linken Seitenleiste: Prototypen der Umgebung mit Name, Quelle, Session, Zahl offener Rückmeldungen …“; Z. 69 „N6 Layout: Im Studio ist die linke Seitenleiste eingeklappt (Reiter bleibt erreichbar).“; Z. 38 „Die zugehörige Session steht in der rechten Seitenleiste …, die genau eine Session oder Shell neben dem Arbeitsbereich hält.“ Ticket design-studio/08: Branch stage verify, ready-for-agent; origin/main Status needs-triage. design-studio/16: stage verify (Branch).
- interpretation: Studio verankert sich links als Reiter und klappt die linke Leiste zugleich weg.
- limitations: Spec per grep gelesen.

### PRODUCT-FIT-E21
- title: UX-Review des Studio-Clickdummys
- source_url: repo:.scratch/design-studio/research/ux-review-clickdummy.md@b7a743e1b
- source_type: internal-doc
- publisher: Minimap
- published: unknown
- retrieved: 2026-12-13
- evidence_class: research-observation
- origin_key: repo:.scratch/design-studio/research/ux-review-clickdummy.md@b7a743e1b
- duplicate_of: none
- confidence: medium
- status: current
- iteration: ITER-01
- observed: Z. 26 „Sieben Flächen gleichzeitig: linke Seitenleiste, Tableiste, Adresszeile, Modusleiste, Seite, Spalte …, rechte Seitenleiste. Bei Arbeitsfenstern von 1280 px ist das die Obergrenze“; Z. 83 „Rangfolge: Seite ≥ 560 px > Chat 360–400 px > Rückmeldungen 300 px > linke Seitenleiste. Im Studio ist die linke Seitenleiste unter 1440 px standardmäßig eingeklappt.“
- interpretation: Bestehende interne Recherche ordnet die linke Leiste im Studio zuletzt ein.
- limitations: Per grep gelesen; Review eines Clickdummys, nicht der gebauten App.

### PRODUCT-FIT-E22
- title: Spec agent-inbox Q29: Ort der Inbox
- source_url: repo:.scratch/agent-inbox/spec.md@b7a743e1b
- source_type: internal-doc
- publisher: Minimap
- published: unknown
- retrieved: 2026-12-13
- evidence_class: verified-fact
- origin_key: repo:.scratch/agent-inbox/spec.md@b7a743e1b
- duplicate_of: none
- confidence: high
- status: current
- iteration: ITER-01
- observed: Z. 48 „Q29 Ort: Die Inbox ist eine dritte Zeile ‚Inbox‘ in der Seitenleiste unter ‚Alle Sessions‘ und ‚Features‘ und öffnet eine Seite im Hauptbereich“.
- interpretation: Entscheidung, neue Seiten als Zeile im Reiter Work zu verankern.
- limitations: Nur die Zeile gelesen.

### PRODUCT-FIT-E23
- title: worktree-management: Spec Q11 und Recherche „Worktrees in der Seitenleiste“
- source_url: repo:.scratch/worktree-management/research/seitenleiste-ux-2026-12-10.md@b7a743e1b
- source_type: internal-doc
- publisher: Minimap
- published: 2026-12-10
- retrieved: 2026-12-13
- evidence_class: research-observation
- origin_key: repo:.scratch/worktree-management/research/seitenleiste-ux-2026-12-10.md@b7a743e1b
- duplicate_of: none
- confidence: medium
- status: current
- iteration: ITER-01
- observed: Titel „Worktrees in der Seitenleiste: wie Werkzeuge sie zeigen (Stand 2026-12-10)“, 564 Zeilen, Abschnitt 1.1 Conductor aus dessen Changelog. Spec worktree-management Z. 66 „Reiter ‚Worktrees‘ in der Seitenleiste neben ‚Sessions‘ und ‚Explorer‘ (Q11)“. Ticket 09: stage verify, ready-for-agent (main gleich).
- interpretation: Es gibt schon Recherche zur Seitenleiste, entgegen dem Paket.
- limitations: Nur Zeilen 1–60 gelesen; ihre Webquellen nicht selbst geprüft.

### PRODUCT-FIT-E24
- title: Ticket kosten/06: keine Kosten in der Seitenleiste
- source_url: repo:.scratch/kosten/issues/06-ansicht-kosten.md@b7a743e1b
- source_type: issue-tracker
- publisher: Minimap
- published: unknown
- retrieved: 2026-12-13
- evidence_class: verified-fact
- origin_key: repo:.scratch/kosten/issues/06-ansicht-kosten.md@b7a743e1b
- duplicate_of: none
- confidence: high
- status: current
- iteration: ITER-01
- observed: Status needs-triage. Z. 13 „Ein Knopf ‚Kosten‘ öffnet die Seite: im Kopf des Session-Rasters neben ‚Features‘, ‚Beendet‘ und ‚Archiv‘ … Kacheln, Session-Baum, Seitenleiste … bleiben unverändert.“ Z. 26 „2026-12-08: Nach dem Klick-Dummy geändert. Kosten erscheinen nur in eigenen Ansichten, … nicht in der Seitenleiste.“
- interpretation: Ein geplanter Bereich wird bewusst nicht in die Seitenleiste gelegt.
- limitations: Ticket nicht triagiert; PRODUCT.md schließt Kosten für Version 1 aus.

### PRODUCT-FIT-E25
- title: native-agent-sessions: Begleitfläche für PR-Übersicht und Dienste
- source_url: repo:.scratch/native-agent-sessions/issues/40-pr-uebersicht.md@b7a743e1b
- source_type: issue-tracker
- publisher: Minimap
- published: 2026-12-13
- retrieved: 2026-12-13
- evidence_class: verified-fact
- origin_key: repo:.scratch/native-agent-sessions/issues/40-pr-uebersicht.md@b7a743e1b
- duplicate_of: none
- confidence: high
- status: current
- iteration: ITER-01
- observed: 40: Status needs-triage, „Die GitHub-Anbindung aus Ticket 23 um eine projektbezogene PR-Übersicht in der bestehenden Begleitfläche ergänzen.“ 44: „Server, Testläufe und weitere Dienste … starten und in der Begleitfläche verfolgen.“ specs/laufzeiten-und-arbeitsbereich.md Z. 27 „Im breiten Feld stehen Chat und Begleitfläche nebeneinander.“ Commit 529be81fb (2026-12-13).
- interpretation: Neue Fähigkeiten von M16/M17 sitzen im Feld neben dem Chat, nicht in der linken Leiste.
- limitations: Status von 44 nicht gelesen; nur Kopfzeilen der Tickets.

### PRODUCT-FIT-E26
- title: Ticket workflows/06 Workflows als Hauptansicht
- source_url: repo:.scratch/workflows/issues/06-workflows-als-hauptansicht-oeffnen.md@b7a743e1b
- source_type: issue-tracker
- publisher: Minimap
- published: unknown
- retrieved: 2026-12-13
- evidence_class: verified-fact
- origin_key: repo:.scratch/workflows/issues/06-workflows-als-hauptansicht-oeffnen.md@b7a743e1b
- duplicate_of: none
- confidence: high
- status: current
- iteration: ITER-01
- observed: stage: verify, Status ready-for-agent; „Der Eintrag Workflows öffnet eine eigene Hauptseite, das Plus öffnet die Anlage.“ git show origin/main:<Pfad>: „exists on disk, but not in ‚origin/main‘“.
- interpretation: Zeile Workflows ist in-development, nur auf dem Branch.
- limitations: Nur Kopf gelesen.

### PRODUCT-FIT-E27
- title: Spec workflow-board Punkt 19: Name „Feature Backlog“
- source_url: repo:.scratch/workflow-board/spec.md@b7a743e1b
- source_type: internal-doc
- publisher: Minimap
- published: unknown
- retrieved: 2026-12-13
- evidence_class: verified-fact
- origin_key: repo:.scratch/workflow-board/spec.md@b7a743e1b
- duplicate_of: none
- confidence: high
- status: current
- iteration: ITER-01
- observed: Z. 41 „19. Name ‚Feature Backlog‘. Die Seite heißt ‚Feature Backlog‘ statt ‚Features‘, ebenso ihr Reiter in der Seitenleiste und der Rückweg …“. Ticket workflow-board/49: stage verify.
- interpretation: Die Spec nennt den Eintrag „Reiter“, obwohl er eine Zeile im Reiter Work ist.
- limitations: Nur die Zeile gelesen.

### PRODUCT-FIT-E28
- title: Commit 9c18bc147: Umbenennung zu „Work“
- source_url: repo:src/shared/i18n/de/sidebar.ts@9c18bc147
- source_type: source-code
- publisher: Minimap
- published: 2026-12-11
- retrieved: 2026-12-13
- evidence_class: verified-fact
- origin_key: repo:commit:9c18bc147
- duplicate_of: none
- confidence: high
- status: current
- iteration: ITER-01
- observed: git log -S"'Work'" -- src/shared/i18n: 9c18bc147 „Detailansicht im Raster, Work-Reiter und Terminalnamen“, 2026-12-11; ändert GLOSSARY.md, PRODUCT.md, SidePanel.vue, SidebarViews.vue, i18n sidebar.ts; `git merge-base --is-ancestor 9c18bc147 origin/main`: ja.
- interpretation: Der Reitername ist zwei Tage alt und auf main.
- limitations: Diff des Commits nicht im Einzelnen gelesen.

### PRODUCT-FIT-E29
- title: Statuszeilen der Seitenleisten-Tickets (HEAD und main)
- source_url: repo:.scratch@b7a743e1b
- source_type: issue-tracker
- publisher: Minimap
- published: 2026-12-13
- retrieved: 2026-12-13
- evidence_class: research-observation
- origin_key: repo:.scratch-status-scan@b7a743e1b
- duplicate_of: none
- confidence: high
- status: current
- iteration: ITER-01
- observed: grep Status:/stage: über 52 Tickets mit „seitenleiste|sidebar“: app-rahmen/51, app-rahmen/60, terminal/45, worktree-management/22, workflow-board/49 je „ready-for-agent | verify“; user-interface/07 „resolved“ (stage verify); design-studio/23 und kosten/06 „needs-triage“; app-rahmen/51 auf origin/main „stage: verify, ready-for-agent“. terminal/45: „Der Reiter ‚Sessions‘ der Seitenleiste zeigt offene und beendete Shells in einer eigenen Gruppe ‚Terminals‘“.
- interpretation: Fast alle Tickets der Fläche liegen in der Prüfspalte; offen sind nur Vorschläge und Randtickets.
- limitations: Nur erste Status-/stage-Zeile je Datei; für viele Tickets nicht gegen main geprüft.

### PRODUCT-FIT-E30
- title: Ticket agent-inbox/15: E2E wählt Bereiche der Seitenleiste
- source_url: repo:.scratch/agent-inbox/issues/15-haertung-und-nutzerprobe.md@b7a743e1b
- source_type: issue-tracker
- publisher: Minimap
- published: unknown
- retrieved: 2026-12-13
- evidence_class: verified-fact
- origin_key: repo:.scratch/agent-inbox/issues/15-haertung-und-nutzerprobe.md@b7a743e1b
- duplicate_of: none
- confidence: medium
- status: current
- iteration: ITER-01
- observed: Status ready-for-agent. Z. 28 „Der erste gefilterte Fake-Lauf meldete vier Zeitüberschreitungen beim Klick auf die Inbox im ausgeblendeten Bereich ‚Work‘ … Die Fälle wählen jetzt den richtigen Seitenleistenbereich“.
- interpretation: E2E-Fälle hängen an der Reiterstruktur; ein Umbau zieht Testanpassungen nach sich.
- limitations: Nur die Zeile gelesen.

## Assumptions spotted
- [hypothesis] A-01: Vermischte Navigation und Bäume kosten Orientierung und Zeit - untested by PRODUCT-FIT-F11, PRODUCT-FIT-F14
- [hypothesis] A-02: Reiter verbergen Inhalte, die gleichzeitig gebraucht werden - untested by PRODUCT-FIT-F09, PRODUCT-FIT-F11
- [hypothesis] A-03: Die Seitenleiste wird mit vielen Sessions, Features und Worktrees unhandlich - supported by PRODUCT-FIT-F10
- [hypothesis] A-04: Feste Orte getrennt von einem kontextabhängigen Inhaltsbereich sind leichter zu verstehen als Reiter mit gemischtem Inhalt - untested by PRODUCT-FIT-F02, PRODUCT-FIT-F17
- [hypothesis] A-05: Die Neuordnung betrifft nur den Renderer plus eine Migration gespeicherter Einstellungen - contradicted by PRODUCT-FIT-F16
- [hypothesis] A-06: Tastatur, Screenreader, Schublade und Einklappen bleiben mindestens so gut - untested by PRODUCT-FIT-F15
- [hypothesis] A-07: Die neue Struktur nimmt künftige Bereiche ohne neue Reiter oder Zeilen auf - untested by PRODUCT-FIT-F08, PRODUCT-FIT-F10, PRODUCT-FIT-F17
- [hypothesis] A-08: Rechte Seitenleiste, Titelzeile oder Statusleiste können Teile der linken übernehmen - untested by PRODUCT-FIT-F13, PRODUCT-FIT-F15
- [hypothesis] A-09: „Ruhig statt aufdringlich“ und „Status immer auch als Wort“ bleiben erhalten - untested by PRODUCT-FIT-F01, PRODUCT-FIT-F04, PRODUCT-FIT-F19
- [hypothesis] new: Die Ausnahme vom Statuswort im Session-Baum (nur Punkt) gilt weiter, obwohl der Branch das Wort zeigt und DESIGN.md sie nicht enthält - kind: usability - importance: medium - evidence: some
- [hypothesis] new: Die Seitenleiste ist der vorgesehene Ort für den Einstieg jedes neuen Bereichs; Gegenbeispiele (Kosten, Begleitfläche, Kopf des Rasters) zeigen, dass das nicht festgelegt ist - kind: viability - importance: medium - evidence: some
- [hypothesis] new: Glossar und User Flows werden mit dem Neuentwurf nachgezogen; heute beschreiben sie eine ältere Struktur - kind: feasibility - importance: low - evidence: strong

## Open questions
- Gilt für die Baumzeile das Statuswort (Branch) oder die Ausnahme aus sessions/42 (main)? - would be answered by: Entscheidung des Produktverantwortlichen, danach Eintrag in DESIGN.md
- Wird integrationsreview/12 eigenständig umgesetzt oder im Neuentwurf aufgehen? - would be answered by: Triage des Tickets
- Welche Teile von Vertrag (`SidebarTab`), Einstellungen (`sidebarTabs`), Menü „Gehe zu“ und E2E ändert eine Neuordnung konkret? - would be answered by: Spike oder Perspektive feasibility mit Lesen von `src/main` und `tests/e2e`
- Wie oft wechselt der Eigentümer heute zwischen Reitern, und welche Kombination braucht er gleichzeitig? - would be answered by: Selbstbeobachtung oder Aufzeichnung über einige Arbeitstage, Clickdummy-Test
- Wie sieht die Seitenleiste in der laufenden App bei 252 px in DE und EN aus? - would be answered by: Bilder der App (integrationsreview/assets) oder eigene Inspektion

## Sources unavailable
- Laufende App: nicht gestartet (Auftrag nur lesend), Aussagen zur Darstellung stammen aus Code und internem Review.
- integrationsreview/assets/*.png: nicht angesehen, nur die Beschreibung im Review gelesen.
