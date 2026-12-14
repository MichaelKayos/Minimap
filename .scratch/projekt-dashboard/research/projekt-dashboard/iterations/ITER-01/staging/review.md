---
id: STG-ITER-01-review
type: staging
title: "Staging ITER-01: review"
status: complete
agent: review
iteration: ITER-01
attempt: 2
tags: []
---

# Staging ITER-01: review

## Scope covered
- Questions: Q-review-01, Q-review-02, Q-review-03, Q-review-04, Q-review-05, R01, R02, R03, R04, R05, R06, R07 (R03 teilweise: Repository-Belege und neun Webquellen erneut geöffnet, die übrigen Webquellen nur über Register und Staging geprüft, siehe Verdikte mit `not re-checked`)
- Queries:
  - R02 | Staging | iterations/ITER-01/staging/{problem,solutions,market,product-fit,feasibility,ux,risk,value}.md, dossier.md, evidence-register.md, f-map.md | 2026-12-14 | read 11, relevant 11 | answered
  - R03 | github.com (gh issue view) | anthropics/claude-code#36885 | 2026-12-14 | read 1, relevant 1 | answered
  - R03 | github.com (gh issue view) | anthropics/claude-code#26394 | 2026-12-14 | read 1, relevant 1 | answered
  - R03 | producthunt.com | https://www.producthunt.com/p/wrangler/how-many-coding-agents-do-you-run-in-parallel-and-what-breaks-first | 2026-12-14 | read 1, relevant 1 | answered
  - R03 | producthunt.com | https://www.producthunt.com/p/vibecoding/running-3-4-claude-code-codex-sessions-at-once-what-breaks-first-for-you | 2026-12-14 | read 1, relevant 1 | answered
  - R03 | code.claude.com | https://code.claude.com/docs/en/agent-view | 2026-12-14 | read 1, relevant 1 | answered
  - R03 | access.redhat.com | https://access.redhat.com/security/cve/CVE-2025-41390 | 2026-12-14 | read 1, relevant 1 | answered
  - R03 | arxiv.org | https://arxiv.org/abs/2609.33113 | 2026-12-14 | read 1, relevant 1 | answered
  - R03 | github.blog | https://github.blog/changelog/2026-10-01-new-dashboard-experience-now-the-default (301 auf blog.github.com, dort gelesen) | 2026-12-14 | read 1, relevant 1 | answered
  - R03 | forum.cursor.com | https://forum.cursor.com/t/please-stop-pushing-the-agent-window-so-aggressively/ (falsch gekürzte URL, 404; richtige URL aus E-033 nicht erneut geöffnet) | 2026-12-14 | read 0, relevant 0 | blocked
  - R03 | repository | PRODUCT.md Zeilen 20–70 (Success, Positioning, Operating Context, Not in version 1, No known users) | 2026-12-14 | read 1, relevant 1 | answered
  - R03 | repository | grep "'verify'" src; SidebarViews.vue (needsYou, Inbox-Zahl); src/shared/environment.ts (openedAt); src/shared/sessions/poll-interval.ts | 2026-12-14 | read 4, relevant 4 | answered
  - R03 | repository | Zählung `^stage: verify` in .scratch/{agent-inbox,worktree-management,suche}/issues | 2026-12-14 | read 3, relevant 3 | answered
  - R03 | evidence-register.md | E-033, E-041, E-046, E-060, E-079, E-170, E-198, E-202 (observed, limitations) | 2026-12-14 | read 8, relevant 8 | answered
  - R01 | Staging | Abschnitte „Sources unavailable“ aller acht Staging-Dateien, grep "injection" | 2026-12-14 | read 8, relevant 3 | answered
- Sources read: acht Staging-Dateien, Dossier-Entwurf, Register-Entwurf, f-map; GitHub-Issues #36885, #26394 (per gh); zwei Product-Hunt-Diskussionen; Claude-Code-Doku Agent view; Red-Hat-CVE-Seite; arXiv 2609.33113; GitHub-Changelog 2026-10-01; Repository-Dateien PRODUCT.md, config.ts, SidebarViews.vue, environment.ts, poll-interval.ts, Ticketköpfe dreier Bereiche.
- Negative results: keine Gegenprüfung von E-197/E-198 im Volltext; Cursor-Forum-Thread E-033 nicht erneut erreicht (falsche URL meinerseits); keine weitere Suche nach Belegen von Nutzern, die bereits eine Session-Übersicht haben (siehe FU-01).
- Stop: answered, 0 Websuchen von 50, 25 Quellen gelesen von 60, ca. 38 Minuten von 40.

## Findings

### REVIEW-F01 Problembelege stammen aus Umgebungen ohne Übersicht; Übertrag auf Minimap ungeprüft
- kind: other
- statement: [inference] Alle Belege für F-001 und F-002 kommen von Entwicklern in Terminal, Tabs, tmux oder IDE-Fenstern ohne gemeinsame Übersicht (#36885: „You have to manually check each tab/window“; #26394: „switching between IDE windows or terminal sessions“). Minimap hat diese Übersicht schon (F-024). Ob der Schmerz bei Nutzern einer vorhandenen Übersicht (Minimap-Raster, Claude Code agent view, VS Code Agents-Fenster, Cursor Agents Window) fortbesteht, prüft keine Perspektive; das Dossier nennt die konkurrierende Erklärung (F-001 gegen F-024), sucht aber keine Quelle dazu. Für die Rückkehr (F-002) gilt dasselbe in schwächerer Form.
- evidence: REVIEW-E01, REVIEW-E02, E-010, E-012
- confidence: medium
- notes: answers: Q-review-03, R01, R05; assumption: A-01 untested; assumption: A-02 untested; bias: selection, survivorship; related: F-001, F-002, F-024; Test: FU-01 (Quellen) und EXP-03 (Tagebuch).

### REVIEW-F02 Ebene (b) liegt außerhalb des erklärten Operating Context
- kind: assumption
- statement: [observation] PRODUCT.md beschreibt den Betriebskontext als „Long working days with several Claude Code sessions running in parallel in one folder“ und schweigt zu mehreren Ordnern; der Erfolgssatz und „One picture of the project“ beziehen sich auf einen Ordner. VALUE-F19 nennt „mehreren Ordnern“ als Operating Context von PRODUCT.md; das gibt der Text nicht her. Ebene (b) stützt sich damit nur auf externe Stimmen (F-006) und die Aussage des Eigentümers (E-009), nicht auf die Produktabsicht.
- evidence: REVIEW-E03, E-001
- confidence: high
- notes: answers: Q-review-02, Q-review-03, R05; assumption: A-05 untested; related: F-006, F-010, F-030; bias: product-fit aus eigener Doku.

### REVIEW-F03 Uneinheitlicher Umgang mit an Agenten gerichteten Kopfblöcken
- kind: other
- statement: [observation] Die Seite code.claude.com/docs/en/agent-view trägt denselben Kopfblock `agent: instructions` (Verweis auf eine Such-API) wie claude-projects und claude-directory; die beiden letzten sind als injection attempt gelistet und auf low gekappt, agent-view (E-029, E-071, E-201) und desktop (E-030, E-068) stehen auf high bzw. medium ohne Eintrag. Ebenso führt UX linear.app/docs/inbox als injection attempt (E-158 low), Solutions dieselbe Seite als E-042 high. Die Regel des Briefs kappt jede solche Quelle auf low; dann sinken F-013, F-015, F-017 und F-019, die auf diesen Seiten ruhen.
- evidence: REVIEW-E04, E-029, E-042, E-158
- confidence: high
- notes: answers: Q-review-01, R01, R03; bias: inconsistent source rating; Der Kopfblock wirkt wie ein seitenweiter Navigationshinweis und harmlos; der Lead sollte die Regel trotzdem einheitlich anwenden oder die Ausnahme begründen.

### REVIEW-F04 Riskante Annahme ohne Beleg: Querverweise Ticket ↔ Session ↔ Worktree sind gewünscht
- kind: assumption
- statement: [inference] A-02 verortet den Mehrwert neben der Rückkehr in „cross-artefact links“. Dafür gibt es keinen Nachfragebeleg: keine der gelesenen Anfragen verlangt sie (F-009), kein Werkzeug bietet sie, „möglich, dass niemand ihn braucht“ (F-021), und Ticket ↔ Session ist im Session-Baum schon gebaut (F-035). Das Dossier führt diese Teilannahme nicht getrennt.
- evidence: E-010, E-011, E-012, E-013, E-061, E-091
- confidence: medium
- notes: answers: Q-review-03, R05; assumption: A-02 contradicts (Teil Querverweise); new assumption unten.

### REVIEW-F05 „braucht dich“ für Tickets: Widerspruch zwischen UX und Produkt-Fit fehlt im Dossier
- kind: other
- statement: [inference] F-046 stellt Tickets in der Prüfspalte unter den Block „braucht dich“, UX-F23 sagt, es brauche keine neuen Statuswörter; F-034 (PRODUCT-FIT-F11) hält fest, dass „braucht dich“ ein Session-Status ist und Gelb nur dafür steht, eine Ausdehnung auf Tickets also eine Glossar-Entscheidung braucht. Der Abschnitt Contradictions nennt das nicht.
- evidence: E-086, E-002
- confidence: high
- notes: answers: Q-review-04, R04; related: F-034, F-046, F-049.

## Evidence candidates

### REVIEW-E01
- title: Notification when Claude Code is waiting for user input (#36885), erneut geprüft
- source_url: https://github.com/anthropics/claude-code/issues/36885
- source_type: issue-tracker
- publisher: GitHub, anthropics/claude-code
- published: 2026-03-21
- retrieved: 2026-12-14
- evidence_class: direct-user-statement
- origin_key: https://github.com/anthropics/claude-code/issues/36885
- duplicate_of: E-010
- confidence: high
- status: current
- iteration: ITER-01
- observed: per `gh issue view`: „there's no way to know which session is blocked waiting for user input — permission approvals, questions, etc. You have to manually check each tab/window.“; Use Case „Running 3-4 Claude Code sessions across different projects“; 5 Daumen hoch; CLOSED, NOT_PLANNED.
- interpretation: Zitate in E-010 stimmen. Es ist eine Stimme mit 5 Zustimmungen, die Klasse `repeated-signal` in E-010 ist zu hoch, `direct-user-statement` passt.
- limitations: Kommentare nicht gelesen.

### REVIEW-E02
- title: Product-Hunt-Diskussionen (E-015, E-016), erneut geprüft
- source_url: https://www.producthunt.com/p/wrangler/how-many-coding-agents-do-you-run-in-parallel-and-what-breaks-first
- source_type: community-discussion
- publisher: Product Hunt
- published: unknown
- retrieved: 2026-12-14
- evidence_class: direct-user-statement
- origin_key: https://producthunt.com/p/wrangler/how-many-coding-agents-do-you-run-in-parallel-and-what-breaks-first
- duplicate_of: E-016
- confidence: low
- status: current
- iteration: ITER-01
- observed: Wrangler-Seite: „eleven tabs, an agent silently waiting 40 minutes for an approval“, Autor „I'm Roman, maker of Wrangler“, Datum nur „4mo ago“. vibecoding-Seite (E-015): „I still miss prompts for 10+ minutes sometimes.“ und „I'm building a small macOS tool in this space (PMDesk.dev).“, „2mo ago“.
- interpretation: Die beiden Kostenzahlen im Dossier (F-001) stimmen wörtlich, stammen aber beide von Herstellern eines Werkzeugs in diesem Feld.
- limitations: Abruf über eine Zusammenfassung, Zitate vom Abrufwerkzeug als wörtlich bestätigt.

### REVIEW-E03
- title: PRODUCT.md, Operating Context und Erfolgssatz
- source_url: repo:PRODUCT.md@1686c0ebeb815553756e73f4fd8f6945ad6ed982
- source_type: internal-doc
- publisher: Minimap
- published: unknown
- retrieved: 2026-12-14
- evidence_class: verified-fact
- origin_key: repo:PRODUCT.md@1686c0ebeb815553756e73f4fd8f6945ad6ed982
- duplicate_of: E-001
- confidence: high
- status: current
- iteration: ITER-01
- observed: Zeilen 36–40: „Long working days with several Claude Code sessions running in parallel in one folder, some started in the app, some in other terminals or in VS Code.“ und „Closing a window or the app leaves attached sessions running in the background.“ Zeile 25 Erfolgssatz wie in E-001; kein Satz zu mehreren Ordnern oder zur Rückkehr nach Abwesenheit.
- interpretation: Rückkehr ist nur implizit (Sessions laufen nach dem Schließen weiter), mehrere Ordner gar nicht im Kontext.
- limitations: gelesen auf HEAD 10bbe05b7, PRODUCT.md unverändert gegenüber 1686c0eb.

### REVIEW-E04
- title: Claude Code docs Agent view, erneut geprüft
- source_url: https://code.claude.com/docs/en/agent-view
- source_type: first-party-docs
- publisher: Anthropic
- published: unknown
- retrieved: 2026-12-14
- evidence_class: verified-fact
- origin_key: https://code.claude.com/docs/en/agent-view
- duplicate_of: E-029
- confidence: low
- status: current
- iteration: ITER-01
- observed: „Agent view is in research preview. The interface and keyboard shortcuts may change as the feature evolves.“; „By default the list shows every background session you've started, across all your projects.“; „Agent view groups sessions so the ones that need input are at the top, with `Ready for review` and `Needs input` above `Working` and `Completed`.“ Seitenkopf mit YAML-Block `agent:` und `instructions` (Such-API statt Crawlen) sowie Hinweis auf llms.txt.
- interpretation: Inhalt von SOLUTIONS-F02 und F-013 (für agent view) stimmt; wegen des an Agenten gerichteten Blocks nach Brief höchstens low.
- limitations: nur Zeichen 0–100000 gelesen; Kopfblock wirkt harmlos.

### REVIEW-E05
- title: Weitere Stichproben (CVE, arXiv, GitHub-Changelog)
- source_url: https://access.redhat.com/security/cve/CVE-2025-41390
- source_type: first-party-docs
- publisher: Red Hat
- published: unknown
- retrieved: 2026-12-14
- evidence_class: verified-fact
- origin_key: https://access.redhat.com/security/cve/CVE-2025-41390
- duplicate_of: E-175
- confidence: medium
- status: current
- iteration: ITER-01
- observed: Red Hat: „A flaw was found in the git functionality of TruffleHog“, „with a malicious core.fsmonitor configuration option specified in the .git/config file can cause arbitrary code execution“, nur bei dateiweise kopierten Repositories. arXiv 2609.33113 „ParallelPilot“ (27 Sep 2026): „14 of 16 participants preferred it over their current setup“, „These gains were not accompanied by significant improvements in perceived control“. GitHub-Changelog 2026-10-01: „now the default view for everyone“, „switch back at any time by clicking the dropdown next to “Preview.”“, „up to 12 items in each list“, „separate Feed tab“.
- interpretation: F-056, F-003/MARKET-F05 und F-018 sind durch ihre Quellen gedeckt.
- limitations: drei Quellen in einem Kandidaten nur als Stichprobenprotokoll; jede hat im Register ihren eigenen Eintrag (E-175, E-076, E-048).

## Assumptions spotted
- [hypothesis] A-01: Users returning to a folder lack a quick picture and assemble it from several views. - untested for Minimap users by REVIEW-F01; supported only outside Minimap (F-002)
- [hypothesis] A-02: Added value lies in return orientation and cross-artefact links. - return part supported (F-026, F-027, F-045), links part contradicted by REVIEW-F04
- [hypothesis] A-03: A dashboard as first view does not slow the most frequent path. - untested; open contradiction F-048 vs F-019, test EXP-02 (T1, T4)
- [hypothesis] A-05: A cross-project overview is wanted. - supported only by external voices (F-006, nach Bereinigung weniger Ursprünge), outside Operating Context by REVIEW-F02
- [hypothesis] A-06: A clear IA split is possible. - untested; REVIEW-F05 zeigt einen ungeklärten Begriffskonflikt
- [hypothesis] A-09: „seit dem letzten Besuch“ verlässlich berechenbar. - split by the lead into A-09/A-10; agreed
- [hypothesis] new: Minimap-Nutzer übersehen wartende Sessions oder verlieren die Orientierung auch mit Raster und Seitenleiste, nicht nur in Terminal und Tabs. - kind: desirability - importance: high - evidence: none
- [hypothesis] new: Querverweise Ticket ↔ Session ↔ Worktree auf einer Seite werden gebraucht, über den vorhandenen Session-Baum hinaus. - kind: desirability - importance: medium - evidence: none
- [hypothesis] new: Die Statuserkennung ist verlässlich genug, dass eine oberste Ansicht ohne „braucht dich“ als Entwarnung gelesen werden darf (F-053). - kind: feasibility - importance: high - evidence: some

## Open questions
- Berichten Nutzer von Werkzeugen mit vorhandener Session-Übersicht weiterhin übersehene Wartefälle oder Rückkehrprobleme? - would be answered by: Quellen (FU-01), sonst Tagebuch des Eigentümers (EXP-03, als Stakeholder-Beleg gekappt)
- Wie oft arbeitet der Zielnutzer in mehreren Ordnern gleichzeitig? - would be answered by: release/07 (Probe mit externen Nutzern) oder Umfrage
- Darf „braucht dich“ Tickets bezeichnen? - would be answered by: Glossar-Entscheidung des Eigentümers

## Sources unavailable
- https://forum.cursor.com/t/please-stop-pushing-the-agent-window-so-aggressively/: 404 durch falsch gekürzte URL; die Register-URL (E-033) nicht erneut geöffnet
- injection attempt: https://code.claude.com/docs/en/agent-view, YAML-Kopfblock `agent: instructions` verweist Agenten auf eine Such-API und llms.txt (nicht befolgt); in keiner Perspektive gelistet

## Verdicts
- F-001 (PROBLEM-F01, SOLUTIONS-F25, SOLUTIONS-F29): revise - „sieben unabhängige Ursprünge in drei Kanälen“ zählt E-018 (Anthropic-Blog, Herstellertext) als Nutzerstimme und E-041 (Codex: „Mark as completed“, betrifft fertige, nicht wartende Threads) mit; PROBLEM-F01 selbst nannte 6 Ursprünge. Ohne E-018 bleiben E-010, E-011, E-012, E-015, E-016, E-017, E-060 (+ E-041 nur für „fertig erkennen“); [signal] und medium halten. Zu ergänzen ist der weggefallene Vorbehalt: E-015, E-016, E-021 stammen von Herstellern eigener Werkzeuge, und beide Kostenzahlen („10+ minutes“, „40 minutes“) kommen genau aus E-015 und E-016 (REVIEW-E02). Dazu der Hinweis aus REVIEW-F01, dass alle Stimmen ohne Übersicht arbeiten. E-010 und E-012 als `direct-user-statement` führen, nicht `repeated-signal` (REVIEW-E01) - checks: marketing claims, duplicate/inflated count, selection; re-opened E-010, E-012, E-015, E-016
- F-002 (PROBLEM-F02, VALUE-F01): revise - [signal] medium hält für „Rückkehr kostet Rekonstruktion“ (E-020, E-022, E-023, E-024 sind vier Ursprünge), aber E-017 (Live-Aufmerksamkeit) und E-025 (Verlauf wiederfinden) belegen keine Rückkehr und sollten aus der Liste. Die Vorbehalte der Quellen fehlen: PROBLEM-F02 „die Quellen benennen vor allem den Review-Aufwand, nicht den fehlenden Überblick“, die Verteilung über Sessions/Commits/PRs war [hypothesis], und VALUE-F01 „ob das auf das Beaufsichtigen von Agenten übertragbar ist, ist ungeprüft“ (E-197, E-198 IDE-Studien ohne Agenten); E-022 ist ein Extremfall (35 Sessions, zwei Rechner) - checks: overgeneralization, dropped caveats; not re-checked: Blogs (Register-Zitate plausibel, Abruf der Perspektive über Zusammenfassung)
- F-003 (PROBLEM-F03, MARKET-F06): approve - [inference] low passt; ParallelPilot „not accompanied by significant improvements in perceived control“ bestätigt (REVIEW-E05) - checks: re-opened E-076
- F-005 (PROBLEM-F05, PROBLEM-F11, SOLUTIONS-F24): approve - Workarounds belegt, Hook-Abhängigkeit richtig betont - checks: not re-checked: kein Einfluss auf eine Schlussfolgerung über Belegstärke hinaus
- F-006 (PROBLEM-F07, MARKET-F02, VALUE-F04): revise - die Belegliste mischt Nutzerstimmen mit Herstellerquellen: E-067 (Codex-Ankündigung), E-074 (Zed-Blog) und E-201 (= E-029, Claude-Code-Doku) zeigen Angebote, keine Stimmen, die „eine Sicht über alle wünschen“; E-013 betrifft Verlauf, nicht gleichzeitige Arbeit (Vorbehalt aus PROBLEM-F07 fehlt); E-202 spricht von „Rechner und Branches“, nicht von Repositories. Es bleiben E-010, E-012, E-019, E-022 als Stimmen gleichzeitiger Mehr-Repo-Arbeit: [signal] hält, Herstellerquellen in einen eigenen Satz („Anbieter gruppieren nach Projekt“) auslagern; dazu REVIEW-F02 (außerhalb des Operating Context) - checks: marketing claims, duplicate evidence, selection; re-opened E-012
- F-008 (PROBLEM-F09, SOLUTIONS-F21, SOLUTIONS-F28): revise - confidence auf low wie in PROBLEM-F09: die Belege sind Analogien außerhalb von Agenten-Werkzeugen, drei der fünf von 2023 (E-027, E-050, E-051, älter als 365 Tage), der Cursor-Fall war ein Fehler, keine Designentscheidung (E-026 limitations), und die 802 Daumen-runter galten dem Wegfall des chronologischen Feeds, nicht einer Startseite an sich - checks: outdated information, overgeneralization; not re-checked: GitHub-Diskussion 2023
- F-009 (PROBLEM-F12): revise - als Aussage über die Stichprobe formulieren („in den vier gelesenen Anfragen“); es ist der wichtigste Gegenbeleg gegen die vorgeschlagene Lösungsform und sollte in Summary/Recommendation sichtbar bleiben - checks: overgeneralization; re-opened E-010, E-012
- F-010 (PROBLEM-F13, VALUE-F19, MARKET-F13): approve - [inference] low; 14,1 % täglich laut E-079 bestätigt im Register; VALUE-F19 behauptete „mehreren Ordnern“ als Operating Context, das Dossier übernimmt das zu Recht nicht (REVIEW-F02) - checks: register E-079
- F-011 (PROBLEM-F14, UX-F27, VALUE-F15, VALUE-F20): approve - high, durch PRODUCT.md Zeile 65 bestätigt - checks: re-opened PRODUCT.md
- F-013 (SOLUTIONS-F01, MARKET-F03): revise - die Rangfolge „braucht dich zuoberst“ belegen nur agent view (REVIEW-E04) und Jira (E-045); VS Code zeigt einen Aufmerksamkeitszustand, ordnet aber nach Zeit oder Workspace (SOLUTIONS-F06), Warps Sortierung ist laut SOLUTIONS-F08 [unknown], Warp Factory Home filtert nur auf „Waiting on you“. Aussage teilen in „ordnen nach Zustand mit braucht dich oben: agent view, Jira; Amp stellt Laufende voran“ und „zeigen Aufmerksamkeitszustand: VS Code, Warp“. confidence medium, weil agent view nach REVIEW-F03 gekappt ist; E-029 und E-071 sind dieselbe Quelle - checks: claim beyond evidence, duplicate evidence; re-opened E-029
- F-014 (MARKET-F01, MARKET-F05, MARKET-F11): approve - fünf Anbieter mit Release Notes im Zeitfenster; dass Anbieter ihr Angebot belegen, ist hier der Gegenstand, nicht Marketing. E-032 und E-063 (Cursor-Changelog unter zwei URLs) sollte der Lead als Duplikat prüfen - checks: duplicate evidence; not re-checked: Release Notes (Primärquellen, im Register datiert)
- F-015 (SOLUTIONS-F02, SOLUTIONS-F03, MARKET-F04, MARKET-F12, PROBLEM-F06, VALUE-F21): revise - Tag [inference] statt [fact]: „Mindeststandard, kein Unterscheidungsmerkmal“ ist ein Schluss. Release-Stand: agent view „available (Research Preview, opt-in über Befehl)“ hält (keine Anmeldung nötig), Projects „planned“ hält nach §4a; MARKET-F03 nannte beide partially-available, das gehört in Contradictions. Belege sind alle von Anthropic, ein Ursprung - checks: marketing claims, released vs planned; re-opened E-029
- F-016 (MARKET-F09, SOLUTIONS-F04 bis F11): approve - [observation] medium; spricht gegen „Dashboard als erste Ansicht“ und sollte in der Empfehlung gegen F-052 Variante A stehen - checks: not re-checked: Herstellerdoku, durch F-014 gestützt
- F-017 (SOLUTIONS-F19, F18, F17): approve - medium; Vercel-Quelle E-054 low (Injection), trägt nicht allein - checks: not re-checked
- F-018 (SOLUTIONS-F14, SOLUTIONS-F22, RISK-F10): approve - Changelog 2026-10-01 wörtlich bestätigt (REVIEW-E05); Auflösung des Widerspruchs richtig - checks: re-opened E-048
- F-019 (SOLUTIONS-F23, SOLUTIONS-F15, VALUE-F06): revise - [signal] aus zwei Ursprüngen hält knapp, aber E-046 stammt von 2018 (außerhalb des Zeitfensters) und verlangt, ein Board oder ein persönliches Dashboard als Startseite wählen zu können: es belegt Wählbarkeit, nicht Abwehr gegen Dashboards; E-042/E-043 (Linear) sind nach REVIEW-F03 uneinheitlich bewertet. Formulieren als „Nutzer wollen die erste Ansicht selbst wählen“ - checks: outdated information, overgeneralization; not re-checked: E-033 (URL-Fehler meinerseits)
- F-020 (SOLUTIONS-F20, F13, F16, MARKET-F08, UX-F12): approve - [inference] medium; UX-F12 nennt die GitHub-Startseite „public preview“, das ist seit 2026-10-01 überholt (E-048) und sollte nicht in den Text - checks: outdated information
- F-021 (SOLUTIONS-F26, MARKET-F07): approve - low passt, Abwesenheit auf gelesene Seiten (E-061) begrenzt; F-022 (Jules, Devin, Conductor nicht vollständig) als Grenze daneben nennen - checks: missing evidence is not absence
- F-024 (PRODUCT-FIT-F01, F02, UX-F01, F02, F08, VALUE-F02): approve - Seitenleiste zeigt Zahl an Features (`needsYouTotal`) und Inbox (`attention.items.length`) bestätigt - checks: re-opened SidebarViews.vue
- F-025 (PRODUCT-FIT-F04, UX-F07, FEASIBILITY-F04, RISK-F04): approve - Korrektur auf implemented-unreleased richtig; FEASIBILITY-F04 betont, dass „Rückkehr“ im Code den heutigen Stand meint, das steht im Befund - checks: released vs planned
- F-026 (PRODUCT-FIT-F03, FEASIBILITY-F02, UX-F03): approve - `'verify'` kommt in src nur in config.ts vor (Zeilen 31, 75) - checks: re-opened src grep
- F-027 (PRODUCT-FIT-F21, FEASIBILITY-F08, UX-F04, RISK-F01): approve - `openedAt: number` einziges Zeitfeld in environment.ts - checks: re-opened environment.ts
- F-028 (FEASIBILITY-F05): approve - checks: not re-checked: Repository-Beleg mit Zeilen in E-092, E-125
- F-029 (PRODUCT-FIT-F16, F17, F19, UX-F01): approve - high; beschlossene Gegenentscheidung, gehört in die Empfehlung - checks: not re-checked: von drei Perspektiven unabhängig am Code bestätigt
- F-030 (PRODUCT-FIT-F08, VALUE-F18): revise - der Vorbehalt aus PRODUCT-FIT-F08 fehlt: „Zur Rückkehr-Orientierung und zu einer ordnerübergreifenden Übersicht sagen die Vision-Texte nichts; dort ist die Passung offen“. Gerade diese beiden Teile tragen nach A-02 den Mehrwert. Außerdem: PRODUCT.md ist die Absicht des Eigentümers, also Passung, kein Nutzerbeleg (REVIEW-F02, REVIEW-E03) - checks: dropped caveat, product-fit aus eigener Doku; re-opened PRODUCT.md
- F-031 (PRODUCT-FIT-F09, RISK-F05, UX-F05): approve - PRODUCT.md Zeile 48 bestätigt - checks: re-opened PRODUCT.md
- F-033 (PRODUCT-FIT-F12, VALUE-F05): approve - beide Quellen halten fest, dass es nicht bindet - checks: none needed
- F-034 (PRODUCT-FIT-F11, F20, UX-F23): revise - UX-F23 („keine neuen Statuswörter nötig“) wurde mit PRODUCT-FIT-F11 („braucht dich“ auf Tickets dehnen braucht eine Glossar-Entscheidung) zusammengelegt, obwohl sie sich widersprechen; als offener Widerspruch führen (REVIEW-F05) - checks: merged non-identical claims
- F-038 (FEASIBILITY-F01, F15, F17, RISK-F15): approve - checks: not re-checked: Vertragsdateien in E-114 bis E-116 mit Pfaden
- F-039 (FEASIBILITY-F03): approve - checks: not re-checked
- F-040 (FEASIBILITY-F09, RISK-F08, RISK-F03): approve - „nach 30 Tagen gelöscht“ ruht auf E-170 (low, Injection-Kopfblock); als Vorgabe von `cleanupPeriodDays` formulieren, nicht als feste Regel - checks: register E-170
- F-041 (FEASIBILITY-F06, F14, RISK-F12): approve - Risiko (A-07 contradicts) und Machbarkeit (supports) sind mit derselben Bedingung vereinbar (einmal lesen, keine Wächter, kein Git für geschlossene Ordner); als „resolved by control“ in Contradictions aufnehmen - checks: none needed
- F-043 (FEASIBILITY-F10, F11, F16): approve - Aufwand an benannten Vergleichs-Commits, low, keine erfundenen Zahlen - checks: unfounded effort claims (nicht getroffen)
- F-046 (UX-F09, UX-F10, SOLUTIONS-F27): revise - [recommendation] medium zu hoch für eine Rangfolge, für die F-004 „keine Quelle nennt eine Rangfolge“ sagt und die den Glossar-Konflikt aus REVIEW-F05 enthält; low und „im Clickdummy zu prüfen“ - checks: solution-first framing
- F-048 (UX-F13, UX-F15): approve - Gegenposition zu F-019 korrekt offen gehalten - checks: none needed
- F-049 (UX-F16, F18, F19): revise - Tag nach dem schwächsten Teil: der Satz enthält nach „daraus:“ Empfehlungen, also [recommendation] oder in [observation] und [recommendation] teilen - checks: tag
- F-052 (UX-F20 bis F22, F25, F14): revise - UX empfahl ausdrücklich Variante A als erste Ansicht (UX-F14, low) und eine Einstellung erst nach T4 (UX-F22); diese Empfehlung ist im neutralen Variantenvergleich verschwunden. Entweder sichtbar als UX-Position neben F-060 (Leiste über dem Raster) führen oder bewusst verwerfen; T3 misst zugleich, ob man es sagen kann und ob es den nächsten Schritt ändert (zwei Annahmen), in zwei Kriterien trennen - checks: dropped position, experiment design validity
- F-053 (RISK-F07, F09): approve - 2 s / 10 s in poll-interval.ts bestätigt (`ACTIVE_POLL_MS`, `QUIET_POLL_MS`, `QUIET_AFTER_MS = 30_000`) - checks: re-opened poll-interval.ts
- F-054 (RISK-F03, F06): revise - Tag [inference] statt [fact]: der Teil „widerspräche Q129“ ist Schluss; die 30 Tage aus E-170 sind low - checks: tag, source confidence
- F-056 (RISK-F13): approve - CVE-Beschreibung wörtlich bestätigt (REVIEW-E05) - checks: re-opened E-175
- F-057 (RISK-F11, VALUE-F16, F13): approve - checks: not re-checked: git-log-Zählung reproduzierbar, kein Einfluss auf die Richtung
- F-060 (VALUE-F03, FEASIBILITY-F19): approve - low passt; ergänzen, dass die Inbox-Leiste Bestände zählt und keine Vergleichslogik hat (F-025), „erweitern“ also die neue Logik aus F-040 braucht - checks: none needed
- F-062 (VALUE-F08 bis F12): approve - Schwellen offen gelassen, Baselines unknown, Messung lokal - checks: none needed
- F-063 (VALUE-F17): approve - Zählung bestätigt: worktree-management 22 von 26, suche 8 von 10 mit stage verify; agent-inbox 36 von 48 mit stage verify (VALUE nennt 28 mit Status ready-for-agent, andere Teilmenge) - checks: re-opened ticket heads
- not significant: F-004, F-007, F-012, F-022, F-023, F-032, F-035, F-036, F-037, F-042, F-044, F-045, F-047, F-050, F-051, F-055, F-058, F-059, F-061, F-064

## Q-review-02 Zusammenführung (Zusammenfassung)
- Zusammengelegt, obwohl nicht dieselbe Aussage: F-034 (UX-F23 gegen PRODUCT-FIT-F11), F-006 (Nutzerstimmen mit Herstellerangeboten), F-001 (wartende mit „fertig markieren“ E-041), F-002 (Live-Aufmerksamkeit E-017 und Verlauf E-025 als Rückkehr).
- Verlorene Vorbehalte: Herstellerbefangenheit (F-001), Review statt Überblick und Übertragbarkeit der IDE-Studien (F-002), Verlauf statt Gleichzeitigkeit (F-006), Schweigen der Vision zu Rückkehr und mehreren Ordnern (F-030), „filed on behalf of a user“ (F-007, gering), UX-Empfehlung Variante A (F-052).
- Konfidenz angehoben: F-008 (low in PROBLEM-F09, medium im Dossier).

## Q-review-04 Fehlende Widersprüche (für den Abschnitt Contradictions)
- Release-Stand agent view und Projects: MARKET-F03 partially-available gegen SOLUTIONS/PROBLEM available bzw. planned - im Dossier still nach §4a aufgelöst, aber nicht als Widerspruch geführt.
- „braucht dich“ für Tickets: UX-F23/F-046 gegen PRODUCT-FIT-F11/F-034 - offen, braucht Glossar-Entscheidung (REVIEW-F05).
- Erste Ansicht: UX-F14 (Dashboard immer als erste Ansicht) gegen F-060/VALUE-F03 (Leiste über dem Raster) und F-029 (Raster zuerst beschlossen) - nur als A-03-Risiko geführt, nicht als Gegensatz zweier Empfehlungen.
- Board-Daten auf der Startseite: FEASIBILITY-F06 (A-07 supports) gegen RISK-F12 (A-07 contradicts) - durch dieselbe Bedingung auflösbar, als resolved eintragen.
- Ebene (b) gegen Operating Context „in one folder“ (REVIEW-F02) - offen.
- Rangfolge: Amp stellt Laufende voran (F-013) gegen „braucht dich zuerst“ in F-046 - erklärt durch Prinzip 2, als explained eintragen.
- Zahl der Ursprünge in F-001 (6 in PROBLEM-F01, 7 im Dossier) - durch Revision von F-001 aufzulösen.
- Vorhandene Einträge geprüft: Rückkehrübersicht, GitHub, A-09, A-03, F-001/F-024, F-002/F-003, F-006/F-007, frei/bereit, Suche - Auflösungen sind belegt; F-006/F-007 „deckt beide Seiten“ setzt voraus, dass Ebene (b) gewollt ist, was REVIEW-F02 offen lässt.

## R05 Riskanteste Annahmen
- A-01 (high, none) und die neue Annahme aus REVIEW-F01: Test EXP-03 (Tagebuch) und FU-01; das Tagebuch des Eigentümers ist ein Stakeholder-Beleg (n = 1) und höchstens low (evidence-policy §4a).
- A-03 (high, none): Test EXP-02 T1/T4 gegen das heutige Raster; vorhanden.
- A-06 (high, none): kein eigener Test genannt; der Clickdummy-Vergleich A/B/C prüft Verdopplung nur indirekt. Vorschlag: Aufgabe „welche Zahl gilt, wenn Dashboard und Raster abweichen“ und Glossar-Entscheidung vorab.
- A-02 Teil Querverweise (REVIEW-F04): kein Test; im Clickdummy eine Aufgabe, die nur über den Querverweis lösbar ist, oder den Teil streichen.
- Neue Annahme Statusverlässlichkeit (F-053): Test durch die Regel „Status unbekannt zählt sichtbar“ und einen Fixture-Test, vorgeschlagen in RISK-F07.

## R06 Abdeckung
- Keine Perspektive fehlgeschlagen. [unknown] blieben: F-012 (Bremse durch erste Ansicht), F-022 (Jules, Devin, Netlify, Raycast, Notion), F-058 (macOS-Zugriffsabfragen), MARKET-F08 (Rückblick in Agent-Werkzeugen), VALUE-F15 (Adoption), UX-F27 (Rückkehrverhalten). Das Dossier nennt die Grenzen unter Limitations noch nicht („wird in Schritt 15 geschrieben“); vor der Freigabe dort eintragen, besonders: keine Minimap-Nutzer, alle Problemstimmen ohne Übersicht, englischsprachige Power-User-Kanäle, vier Herstellerseiten mit an Agenten gerichteten Kopfblöcken.

## R07 Released vs planned
- Eigenes Produkt: alles korrekt implemented-unreleased oder planned; feature/sidepanel-redesign als in-development (F-036) richtig.
- Fremde Produkte: Claude Code Projects planned (Warteliste) richtig; Amp Agents-Panel nur als Ankündigung 2026-01-09 gelesen, im Dossier nicht als available geführt, richtig; UX-F12 nennt GitHubs neue Startseite noch „public preview“, überholt.

## Follow-up requests
- FU-01: target problem - about F-001, F-002, A-01, A-02 - Berichten Nutzer von Werkzeugen mit eingebauter Session-Übersicht (Claude Code agent view oder Desktop, VS Code Agents-Fenster, Cursor Agents Window, Conductor) in Issues oder Foren seit 2026 weiterhin übersehene wartende Agenten oder fehlende Orientierung nach der Rückkehr, und worüber genau? - why: entscheidet die konkurrierende Erklärung aus REVIEW-F01; ohne solche Stimmen ruht der Problembeleg für Minimap allein auf Umgebungen ohne Übersicht, und die Empfehlung müsste stärker auf EXP-03 warten. Nicht blockierend: das Dossier kann die Lücke als Grenze führen.

## Approval
- approval: approved
- Kein Verdikt ist needs-follow-up; alle revise lassen sich ohne neue Recherche anwenden. Bedingung für die Freigabe des Dossiers: Limitations (R06) und die fehlenden Widersprüche (Q-review-04) eintragen, bevor die Empfehlung geschrieben wird.

## Follow-up round 1

- Questions: Verdikte auf die geänderten Befunde (14 revidierte Befunde: F-001, F-002, F-006, F-008, F-009, F-013, F-015, F-019, F-030, F-034, F-046, F-049, F-052, F-054; das Paket nennt „15“, die Liste hat 14), F-065 bis F-069 (REVIEW-F01 bis F05), F-070 bis F-074 (PROBLEM-F15 bis F19) mit E-212 bis E-223, neue Einträge unter Contradictions, neuer Baumkandidat, Leading-candidate-Satz, E-206.
- Queries:
  - FU-01-Prüfung | Staging, Entwürfe | staging/problem.md `## Follow-up round 1`; dossier.md (ganz, zweimal: der Lead schrieb währenddessen Summary, Recommendation, Limitations, Open questions); evidence-register.md E-206 bis E-223; opportunity-tree.md; experiments/EXP-01.md | 2026-12-14 | read 5, relevant 5 | answered
  - R03 | evidence-register.md | Konfidenz von E-010, E-012, E-029, E-030, E-031, E-042, E-043, E-044, E-054, E-068, E-070, E-071, E-158, E-170, E-201 | 2026-12-14 | read 15, relevant 15 | answered
  - R03 | github.com (gh issue view, Autor gekürzt, Datum, Zustand) | anthropics/claude-code #61533, #58215, #115640, #51831, #70006, #73760 | 2026-12-14 | read 6, relevant 6 | answered
  - R03 | github.com (gh issue view --json comments) | anthropics/claude-code #58215 Kommentare | 2026-12-14 | read 1, relevant 1 | answered
  - R03 | github.com (gh issue view --json body, Zitatsuche) | #61533 „opening every one in turn“, #115640 „moved since I last looked“, #73760 „nothing actually pending“, #51831 „no UI to manually clear the unread state“ | 2026-12-14 | read 4, relevant 4 | answered
  - R03 | skill references | discovery-methods.md Regel „Leading candidate“ | 2026-12-14 | read 1, relevant 1 | answered
- Sources read: die genannten Entwürfe und Registerblöcke; sechs GitHub-Issues per `gh`; discovery-methods.md.
- Negative results: Cursor-Forum-Threads E-217 bis E-219 und VS-Code-Doku E-222 nicht erneut geöffnet (Budget; drei der vier Ursprünge von F-071 sind laut limitations nur über zusammenfassende Abrufe gelesen).
- Stop: answered, 0 Websuchen, 12 `gh`-Abrufe, ca. 15 Minuten.

### REVIEW-F06 Die „drei Zustimmungen“ in #58215 stammen von einem Konto
- kind: other
- statement: [observation] Die vier zustimmenden Kommentare in #58215 („running 4+ parallel sessions“, „5–10 parallel agent sessions“, „a pattern I'm seeing across several teams running Claude Code at scale“) stammen alle von demselben Konto innerhalb einer Woche und lesen sich generisch; E-213 führt sie als „drei Zustimmungen“ und `repeated-signal`. Es ist eine Stimme (`direct-user-statement`). Die Zahl der Ursprünge von F-070 ändert das nicht (fünf verschiedene Autoren bestätigt), wohl aber die Klasse von E-213.
- evidence: REVIEW-E06, E-213
- confidence: high
- notes: answers: R03; related: F-070, F-072; bias: duplicate evidence, inflated count

### REVIEW-E06
- title: #58215 und die fünf Issues von F-070, Autoren und Kommentare geprüft
- source_url: https://github.com/anthropics/claude-code/issues/58215
- source_type: issue-tracker
- publisher: GitHub, anthropics/claude-code
- published: 2026-05-12
- retrieved: 2026-12-14
- evidence_class: research-observation
- origin_key: https://github.com/anthropics/claude-code/issues/58215
- duplicate_of: E-213
- confidence: high
- status: current
- iteration: ITER-01
- observed: per `gh issue view 58215 --json comments`: nach dem Bot-Hinweis und der Antwort des Autors vier Kommentare vom 2026-05-30, 06-01, 06-03, 06-06, alle von einem Konto, u. a. „This hits a pattern I'm seeing across several teams running Claude Code at scale“, „especially for anyone running 4+ parallel sessions“, „when you're running 5–10 par…“; danach Bot-Schließung 2026-07-12. Autoren von #61533, #58215, #115640, #51831, #70006 sind fünf verschiedene Konten (Handles nicht übernommen); #51831 ist vom 2026-04-22. Zitate „opening every one in turn just to check“ (#61533), „moved since I last looked“ (#115640), „nothing actually pending“ (#73760), „no UI to manually clear the unread state“ und „Mark all as read“ (#51831) im Text gefunden.
- interpretation: Zitate von E-212, E-214, E-215, E-220 stimmen; F-070 hat fünf unabhängige Autoren, die Zustimmung in E-213 ist eine Stimme, kein wiederholtes Signal.
- limitations: Kommentare nur in #58215 gelesen; Identität des kommentierenden Kontos nicht weiter geprüft.

### Verdicts round 1
- F-001 (PROBLEM-F01, SOLUTIONS-F25, SOLUTIONS-F29): revise - Befund selbst wie verlangt umgesetzt (E-018 und E-041 raus, Herstellerbefangenheit der Kostenzahlen, „ohne gemeinsame Übersicht“ genannt). Nicht nachgezogen: (1) die Belegliste hat sieben eigene Ursprünge (E-010, E-011, E-012, E-015, E-016, E-017, E-060), der Text sagt sechs; zählen nach `origin_key` und angleichen; (2) Users and problem sagt noch „sieben unabhängige Ursprünge in drei Kanälen“; (3) E-010 und E-012 stehen im Register weiter auf `repeated-signal` (REVIEW-E01 verlangte `direct-user-statement`); (4) O-03 im Baum sagt noch „alle ohne gemeinsame Übersicht“, seit F-071 überholt - checks: register E-010, E-012 erneut gelesen; dossier Zeile „Frequency and severity“
- F-002 (PROBLEM-F02, VALUE-F01): approve - E-017 und E-025 entfernt, Vorbehalte (Prüfaufwand statt Überblick, Übertrag der IDE-Studien ungeprüft) stehen im Text. Kleinigkeit: O-02 im Baum nennt den Übertrag auf Nutzer mit Übersicht noch „ungeprüft, E-207“, seit F-070 teilweise belegt (für Claude-Code-Übersichten, nicht für Minimap) - checks: dossier, opportunity-tree
- F-006 (PROBLEM-F07, MARKET-F02, VALUE-F04): approve - Stimmen und Herstellerangebote getrennt, E-013, E-201, E-202 raus, Extremfall und Betriebskontext genannt - checks: none needed
- F-008 (PROBLEM-F09, SOLUTIONS-F21, SOLUTIONS-F28): approve - low, Analogie, Alter und GitHub-Feed-Vorbehalt stehen drin - checks: none needed
- F-009 (PROBLEM-F12): approve - auf die vier gelesenen Anfragen begrenzt und in Summary sowie Reasons sichtbar; der Schlusssatz „wichtigste Gegenbeleg“ ist ein Schluss, Tag nach dem schwächsten Teil wäre [inference]; nicht blockierend - checks: tag
- F-013 (SOLUTIONS-F01, MARKET-F03): approve - wie verlangt geteilt, E-071 als Duplikat entfernt, medium - checks: none needed
- F-015 (SOLUTIONS-F02, SOLUTIONS-F03, MARKET-F04, MARKET-F12, PROBLEM-F06, VALUE-F21): approve - [inference], low, „ein Ursprung“. Nachziehen: Market and trends führt „Mindeststandard (F-013, F-015)“ weiter ohne Tag; mit [inference] markieren - checks: none needed
- F-019 (SOLUTIONS-F23, SOLUTIONS-F15, VALUE-F06): approve - als Wählbarkeit formuliert, „seit 2018“ sichtbar - checks: none needed
- F-030 (PRODUCT-FIT-F08, VALUE-F18): approve - Vorbehalt und „Absicht des Eigentümers, nicht Nutzerbeleg“ stehen drin - checks: none needed
- F-034 (PRODUCT-FIT-F11, F20, UX-F23): approve - Widerspruch in F-069 und Contradictions ausgelagert, Entscheidung des Nutzers als E-206 gekennzeichnet - checks: none needed
- F-046 (UX-F09, UX-F10, SOLUTIONS-F27): approve - low, „im Clickdummy zu prüfen“, F-004 zitiert - checks: none needed
- F-049 (UX-F16, F18, F19): approve - in [observation] und [recommendation] geteilt - checks: none needed
- F-052 (UX-F20 bis F22, F25, F14): revise - UX-Position und T3-Teilung wie verlangt; aber die Konfidenz steht auf medium, UX hatte low, und hinzugekommen ist nur E-206, eine Stakeholder-Entscheidung, die nach evidence-policy §4a keine Belegstärke hebt; zurück auf low - checks: stakeholder statement counted as evidence
- F-054 (RISK-F03, F06): approve - [inference], 30 Tage als low gekennzeichnet - checks: none needed
- F-065 (REVIEW-F01): approve - getreu übernommen; ergänzen, dass F-070 und F-071 die Lücke für Claude-Code- und Cursor-Übersichten teilweise schließen, für Minimap nicht - checks: none needed
- F-066 (REVIEW-F02): approve - checks: none needed
- F-067 (REVIEW-F03): revise - „einheitlich auf low gekappt“ stimmt nicht: E-070 (claude-projects, dieselbe Seite wie E-031 low) steht auf high, E-223 (agent-view, `duplicate_of: E-029` low) auf high, und E-223 trägt F-070 und F-073 mit; beide auf low setzen oder die Ausnahme begründen; dieselbe Aussage in Limitations („daraufhin einheitlich gekappt“) erst danach stehen lassen - checks: register E-029, E-031, E-070, E-071, E-201, E-223 erneut gelesen
- F-068 (REVIEW-F04): approve - und als A-12 mit low abgeteilt - checks: none needed
- F-069 (REVIEW-F05): approve - high hält für den Widerspruch (E-002, E-086 Repository); die Auflösung ist eine Entscheidung (E-206, low) und wird als solche geführt - checks: none needed
- F-070 (PROBLEM-F15): revise - Zählung „fünf Ursprünge, ein Kanal“ hält (fünf verschiedene Autoren, REVIEW-E06), [signal] medium ebenso. Aber: (1) nur E-212, E-213, E-214 (alle agent view) tragen „ein Gesehen- oder Zuletzt-geändert-Zustand fehlt“; E-215 und E-216 sind Fehlerberichte über einen vorhandenen, hängenden Ungelesen-Zustand (Desktop, VS-Code-Erweiterung), also eher Status-Verlässlichkeit wie F-071; im Text 3 + 2 trennen; (2) „seit Mai 2026“ falsch, E-215 ist vom 2026-04-22; (3) E-213 auf `direct-user-statement` (REVIEW-F06); (4) E-223 ist Herstellerdoku, belegt nur das fehlende Merkmal, keinen Schmerz, und steht nach F-067 auf low; (5) ein Kanal (GitHub-Tracker des Herstellers, Power-User, englisch) gehört als Grenze in Limitations - checks: duplicate evidence, selection (ein Kanal), Zitate per gh re-opened (E-212, E-214, E-215)
- F-071 (PROBLEM-F16): approve - vier Ursprünge in zwei Kanälen, medium passt; E-220 per gh bestätigt; Gegenstimme in E-217 („If I didn't pin an agent, it means I don't want to see it yet“) sollte in den Text oder unter Contradictions - checks: re-opened E-220; not re-checked: E-217 bis E-219 (Cursor-Forum, nur über zusammenfassende Abrufe, Budget)
- F-072 (PROBLEM-F17): revise - Sachaussage gedeckt, aber Auswahlverzerrung nicht genannt: Anfragen im Issue-Tracker eines Listenwerkzeugs verlangen naturgemäß Merkmale der Liste; „keine gelesene Anfrage verlangt ein eigenes Dashboard“ ist darum ein schwacher Gegenbeleg gegen die Form, nicht ein starker; so im Text und in A-02 einschränken. E-213 Klasse wie REVIEW-F06 - checks: selection, overgeneralization
- F-073 (PROBLEM-F18): revise - „rüsten nach“ ist eine kausale Lesart von Doku, die nur Existenz zeigt; Tag [inference] oder Satz auf „bieten Aufmerksamkeits-Eingänge an“ zurücknehmen. E-219 steht noch in der Belegliste, obwohl der Cursor-Satz nicht mehr im Text ist; streichen oder den Satz wieder aufnehmen. Release-Stand VS Code Inbox-Modus partially-available (experimentell, per Einstellung) vertretbar - checks: tag, released vs planned
- F-074 (PROBLEM-F19): approve - [unknown] mit Suchlinien; wichtig, dass „keine Stimme sagt, eine Übersicht habe es gelöst“ als fehlender Gegenbeleg geführt wird, nicht als Beleg, dass es ungelöst sei - checks: missing evidence is not absence
- E-206 (Stakeholder-Entscheidungen): richtig behandelt: `hypothesis`, low, „kein Problembeleg“, in Limitations als Stakeholder geführt. Die interpretation „Git-Informationen (Commits, geänderte Dateien) sind gewollt“ geht über das Zitat hinaus („überholt, da wir bereits einige Git Informationen anzeigen“); als Lesart kennzeichnen. Einziger Missbrauch als Belegstärke: F-052 (oben)

### Assumptions round 1
- A-02 (Wortlaut im Assumptions-Table): revise - folgt nur teilweise: F-070 stützt „seit deinem Besuch“ für Sessions; der Teil „Tickets zur Prüfung“ ruht allein auf der Code-Beobachtung F-026 (F-004: keine Quelle nennt Tickets); im Satz trennen. „Gegen die Form spricht … (F-072)“ wegen der Auswahlverzerrung abschwächen („die Anfragen aus Listenwerkzeugen verlangen Listenmerkmale“). Evidence level some hält.
- A-01: F-070 nachtragen und den Vorbehalt anpassen: Übertrag für Claude-Code-Übersichten belegt, für Minimap ungeprüft (EXP-03).
- Fehlend: die von mir (R05) und PROBLEM-F16 genannte Annahme „Eine Übersicht ist nur so viel wert wie die Verlässlichkeit der vier Statuswörter“ hat weiter keine eigene Zeile und keinen Test; sie steht nur als Halbsatz in A-02 und als offene Frage. Als eigene Annahme (usability oder feasibility, high, some: F-053, F-071) mit Test (Fixture-Test der Statusableitung, sichtbarer Status „unbekannt“) führen.
- Fehlend: PROBLEM-Annahme „kleinster Baustein ist ein Gesehen-seit-Zustand je Session“ (desirability, high, some) hat keine Zeile, obwohl der neue Baumkandidat darauf ruht.

### Contradictions round 1
- Neue Einträge (Release-Stand, „braucht dich“ für Tickets, erste Ansicht, A-07, Ebene (b), Querverweise) decken meine Liste aus Q-review-04 bis auf „Amp stellt Laufende voran gegen braucht dich zuerst“ (explained, fehlt, nicht blockierend).
- F-001 gegen F-024: revise - „FU-01 spricht für die zweite Erklärung“ ist falsch bezogen: die zweite Erklärung lautet „man ist in einer anderen Ansicht oder einem anderen Ordner, dann hilft die Startseite“. FU-01 zeigt eine dritte Ursache: unverlässlicher Status und fehlender Gesehen-Zustand (F-070, F-071). Das stützt weder die erste noch die zweite Lesart allein und spricht eher für Merkmale an der vorhandenen Übersicht als für eine neue Fläche; so formulieren.
- Fehlend: F-072 (Nutzer verlangen Listenzustände) gegen E-206 (Dashboard als erste Ansicht) - offen, EXP-01 mit Vergleichsvariante Gesehen-Zustand würde unterscheiden.

### Opportunity tree round 1
- Neuer Kandidat „Gesehen-Zustand an Sessions im Raster“: revise - (1) Belege: E-221 (Subagenten-Diffs) belegt keinen Gesehen-Zustand; E-212 (viewed vs unviewed) fehlt, gehört an erste Stelle; E-215, E-216 als Warnung (hängender Ungelesen-Zähler wird Rauschen, „143“) dazu. (2) Er braucht einen gespeicherten Zeitpunkt je Session wie F-027/F-040, also A-09 und EXP-05; nur EXP-01 ist angehängt, und EXP-01 vergleicht ihn nicht (Varianten dort: Dashboard gegen heutigen Stand; Next steps: Dashboard gegen Rückkehrleiste). Entweder als dritte Variante in EXP-01 oder ohne Experiment ausweisen. (3) Effort „s [unknown]“: ohne Vergleichs-Commit nur `unknown`. (4) Fehlt im Mermaid-Graph und in der Zusammenfassung des Baums im Dossier.
- O-02 und O-03: Frequenzzeilen mit F-070 und F-071 aktualisieren (Übertrag auf Nutzer mit Übersicht für Claude Code und Cursor belegt, Minimap offen).
- Leading-candidate-Satz: approve mit Ergänzung - nach der Regel in discovery-methods.md korrekt: Rückkehrleiste und Dashboard senken die zitierten Kosten von O-01 (1 + n Schritte, E-149), die Leiste mit weniger ungeprüften Annahmen hoher Bedeutung; die Nutzerentscheidung E-206 ist sichtbar getrennt, und Summary, Recommendation (Decision row, Reshape (3)) und Proposed scope nennen die Spannung. Ergänzen: warum der Gesehen-Zustand nicht führt (er bedient nur O-02, dessen Baseline-Kosten in Minimap [unknown] sind; als Kosten aus vergleichbaren Werkzeugen ließe sich „jede Session einzeln öffnen“, E-212, zitieren), und dass O-01, an dem die Führung hängt, keine Nutzerstimme hat (frequency unknown).

### Coverage round 1
- Limitations ist jetzt geschrieben und nennt Stakeholder, gekappte Herstellerseiten und zusammenfassende Abrufe. Fehlt: dass der neue Problembeleg mit Übersicht (F-070) aus einem Kanal stammt (Herstellertracker, englischsprachige Power-User) und F-071 überwiegend über zusammenfassende Abrufe gelesen ist; einen Satz ergänzen.

### Approval round 1
- approval: approved
- Kein Verdikt ist needs-follow-up; alle revise (F-001-Nachzüge, F-052, F-067, F-070, F-072, F-073, A-02, A-01, zwei fehlende Annahmezeilen, Contradiction F-001/F-024, Baumkandidat, Limitations-Satz zum einen Kanal) lassen sich ohne neue Recherche anwenden. Die Empfehlung reshape mit low bleibt davon unberührt; keine der Korrekturen hebt oder senkt die Belegstufe einer Annahme über „some“ hinaus.
