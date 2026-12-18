---
id: projekt-dashboard-evidence
type: evidence-register
title: "Evidence register: Projekt-Dashboard als Startseite"
status: current
iteration: ITER-01
---

# Evidence register: Projekt-Dashboard als Startseite

### E-001
- title: PRODUCT.md, Produktzweck und Prinzipien
- source_url: repo:PRODUCT.md@1686c0ebeb815553756e73f4fd8f6945ad6ed982
- source_type: internal-doc
- publisher: Minimap
- published: unknown
- retrieved: 2026-12-14
- evidence_class: verified-fact
- origin_key: repo:PRODUCT.md@1686c0ebeb815553756e73f4fd8f6945ad6ed982
- duplicate_of: none
- confidence: high
- status: current
- iteration: ITER-01
- observed: "Success means a developer sees at once what needs them, whether a session or a ticket, picks up exactly there" und Prinzip 2 "What needs you comes first. Every view answers \"where am I needed?\" before anything else." sowie "No known users besides the owner, no testimonials, no customers, no metrics."
- interpretation: Das Ziel des Dashboards (sehen, was dich braucht) ist erklärtes Produktziel; Nutzerevidenz außer dem Eigentümer gibt es nicht.
- limitations: Absichtserklärung des Produkts, kein Beleg für ein Nutzerproblem.

### E-002
- title: Ticket app-rahmen/20, Startseite überarbeitet
- source_url: repo:.scratch/app-rahmen/issues/20-startseite-ueberarbeitet.md@1686c0ebeb815553756e73f4fd8f6945ad6ed982
- source_type: issue-tracker
- publisher: Minimap
- published: 2026-12-07
- retrieved: 2026-12-14
- evidence_class: verified-fact
- origin_key: repo:.scratch/app-rahmen/issues/20-startseite-ueberarbeitet.md@1686c0ebeb815553756e73f4fd8f6945ad6ed982
- duplicate_of: none
- confidence: high
- status: current
- iteration: ITER-01
- observed: "Offen: Workflow-Tickets, die auf dich warten, zeigt die Startseite nicht; dafür fehlen dem Fenster der Startseite die Daten (es kennt nur die Übersicht der Sessions je Ordner). Die Übersicht kennt nur den dringendsten Status, nicht wie viele Sessions dich brauchen." und "Die Reihenfolge bleibt „zuletzt geöffnet“, damit Karten nicht springen; Ordner, die dich brauchen, sind nur hervorgehoben."
- interpretation: Die App-Startseite zeigt heute je Ordner nur „braucht dich“; Tickets und Zähler fehlen aus technischen Gründen; eine Entscheidung gegen springende Karten liegt vor.
- limitations: Status ready-for-human, im Fenster noch nicht geprüft.

### E-003
- title: Seitenleiste mit Ansichten Workspace, Alle Sessions, Features, Inbox
- source_url: repo:src/renderer/src/components/frame/SidebarViews.vue@1686c0ebeb815553756e73f4fd8f6945ad6ed982
- source_type: source-code
- publisher: Minimap
- published: unknown
- retrieved: 2026-12-14
- evidence_class: verified-fact
- origin_key: repo:src/renderer/src/components/frame/SidebarViews.vue@1686c0ebeb815553756e73f4fd8f6945ad6ed982
- duplicate_of: none
- confidence: high
- status: current
- iteration: ITER-01
- observed: Navigation `t.sidebar.nav` mit Zeilen Workspace (Zahl der Felder), Alle Sessions, Features (mit `t.workflow.needsYou.featuresButton(needsYou)`) und Inbox; aktive Ansicht aus `mainView.page` bzw. `mainView.view.kind`.
- interpretation: Das Umgebungsfenster hat bereits eine Navigation über die Hauptansichten, ein Dashboard wäre ein weiterer Eintrag oder ersetzt die Standardansicht.
- limitations: Nur Code gelesen, nicht im Fenster gesehen.

### E-004
- title: Seiten des Hauptbereichs und Standardansicht
- source_url: repo:src/renderer/src/frame/pages.ts@1686c0ebeb815553756e73f4fd8f6945ad6ed982
- source_type: source-code
- publisher: Minimap
- published: unknown
- retrieved: 2026-12-14
- evidence_class: verified-fact
- origin_key: repo:src/renderer/src/frame/pages.ts@1686c0ebeb815553756e73f4fd8f6945ad6ed982
- duplicate_of: none
- confidence: high
- status: current
- iteration: ITER-01
- observed: "const simplePages = ['archive', 'ended', 'inbox'] as const" und "export type PageKind = SimplePage | 'features' | 'board'"; Rezept für neue Seiten in docs/howto/ansicht-im-hauptbereich.md.
- interpretation: Eine Dashboard-Seite passt in das bestehende Seitenregister; es gibt ein Rezept dafür.
- limitations: Sagt nichts über Datenquellen eines Dashboards.

### E-005
- title: User Flows, Raster ist Standard im Umgebungsfenster
- source_url: repo:docs/user-flows.md@1686c0ebeb815553756e73f4fd8f6945ad6ed982
- source_type: internal-doc
- publisher: Minimap
- published: unknown
- retrieved: 2026-12-14
- evidence_class: verified-fact
- origin_key: repo:docs/user-flows.md@1686c0ebeb815553756e73f4fd8f6945ad6ed982
- duplicate_of: none
- confidence: medium
- status: current
- iteration: ITER-01
- observed: "| Raster | Standard im Umgebungsfenster, **← Raster** | Etwas anderes öffnen |"
- interpretation: Heute landet man nach dem Öffnen eines Ordners im Raster der Sessions.
- limitations: Die Sitemap nennt Workspace, Inbox und Features noch nicht; sie ist teils älter als der Code.

### E-006
- title: Agent Inbox V2, Rückkehrübersicht (Q129) und Erstöffnung (Q40)
- source_url: repo:.scratch/agent-inbox/specs/agent-inbox-v2.md@1686c0ebeb815553756e73f4fd8f6945ad6ed982
- source_type: internal-doc
- publisher: Minimap
- published: unknown
- retrieved: 2026-12-14
- evidence_class: verified-fact
- origin_key: repo:.scratch/agent-inbox/specs/agent-inbox-v2.md@1686c0ebeb815553756e73f4fd8f6945ad6ed982
- duplicate_of: none
- confidence: high
- status: current
- iteration: ITER-01
- observed: "**Q129** Schließbare lokale Rückkehrübersicht mit verlinkten Zählern, deterministisch ohne KI." und "**Q40** Erstöffnung zeigt bei Handlungsbedarf „Braucht dich“, sonst „Alle“."
- interpretation: Für die Inbox ist eine Rückkehrübersicht schon entschieden und als agent-inbox/46 in Prüfung; das Dashboard überschneidet sich damit.
- limitations: Gilt nur für Unterhaltungen der Inbox.

### E-007
- title: Kosten und Analytics, Bereich ohne gebaute Tickets
- source_url: repo:.scratch/kosten/spec.md@1686c0ebeb815553756e73f4fd8f6945ad6ed982
- source_type: internal-doc
- publisher: Minimap
- published: unknown
- retrieved: 2026-12-14
- evidence_class: verified-fact
- origin_key: repo:.scratch/kosten/spec.md@1686c0ebeb815553756e73f4fd8f6945ad6ed982
- duplicate_of: none
- confidence: high
- status: current
- iteration: ITER-01
- observed: Spec „Tokens und geschätzte Kosten aus den Sessions eines Ordners“; alle 10 Tickets unter .scratch/kosten/issues/ haben `**Status:** needs-triage`. PRODUCT.md nennt „no cost or token display“ unter „Not in version 1“.
- interpretation: Kosten wären ein möglicher Dashboard-Inhalt, sind aber nur geplant.
- limitations: Status gezählt per grep über die Ticketdateien.

### E-008
- title: ADR 0017, Git-Status in der Statusleiste
- source_url: repo:docs/adr/0017-git-status-in-der-statusleiste.md@1686c0ebeb815553756e73f4fd8f6945ad6ed982
- source_type: internal-doc
- publisher: Minimap
- published: unknown
- retrieved: 2026-12-14
- evidence_class: verified-fact
- origin_key: repo:docs/adr/0017-git-status-in-der-statusleiste.md@1686c0ebeb815553756e73f4fd8f6945ad6ed982
- duplicate_of: none
- confidence: high
- status: current
- iteration: ITER-01
- observed: PRODUCT.md: "Minimap runs `git` only to create, inspect and clean up worktrees and to read the state of the checkout, see docs/adr/0016-git-nur-fuer-worktrees.md and docs/adr/0017-git-status-in-der-statusleiste.md"
- interpretation: Ein Dashboard darf Git-Zustand lesen, aber keinen Git-Verlauf als neue Git-Oberfläche anbieten, ohne die ADRs zu berühren.
- limitations: Ob „letzte Commits“ unter „read the state of the checkout“ fällt, ist offen.

### E-009
- title: Antworten des Nutzers zu Ort, Modus und Bereich
- source_url: doc:session-2026-12-14-rueckfragen
- source_type: internal-doc
- publisher: Minimap (Produktverantwortlicher)
- published: 2026-12-14
- retrieved: 2026-12-14
- evidence_class: hypothesis
- origin_key: doc:session-2026-12-14-rueckfragen
- duplicate_of: none
- confidence: low
- status: current
- iteration: ITER-01
- observed: "Beides" (Projekt-Dashboard im Umgebungsfenster plus projektübergreifende Startseite); Modus "deep"; "Neuer Bereich projekt-dashboard".
- interpretation: Stakeholder-Aussage: beide Ebenen sind gewünscht. Kein Problembeleg.
- limitations: Eine Person, der Produktverantwortliche selbst.

### E-010
- title: Notification when Claude Code is waiting for user input (#36885)
- source_url: https://github.com/anthropics/claude-code/issues/36885
- source_type: issue-tracker
- publisher: GitHub, anthropics/claude-code
- published: 2026-03-21
- retrieved: 2026-12-14
- evidence_class: repeated-signal
- origin_key: https://github.com/anthropics/claude-code/issues/36885
- duplicate_of: none
- confidence: high
- status: current
- iteration: ITER-01
- observed: "When running multiple Claude Code sessions simultaneously (e.g., across different projects or tasks), there's no way to know which session is blocked waiting for user input ... You have to manually check each tab/window." und "The bottleneck increasingly isn't Claude's speed — it's the human noticing that Claude is waiting." Use Case: "Running 3-4 Claude Code sessions across different projects". 5 Daumen hoch; geschlossen als NOT_PLANNED (Stale-Bot), Stand 2026-12-14 per `gh issue view`. Workaround im Text: preToolUse-Hook mit `say`, "But this fires on every tool use".
- interpretation: Belegt wartende Sessions als Engpass und Arbeit über mehrere Projekte.
- limitations: Text per gh gegengeprüft; Kommentarzitate nur über Zusammenfassung gelesen, nicht wörtlich gesichert. Bot nennt drei mögliche Duplikate (#21238, #13024, #10168), nicht gelesen und nicht gezählt. Publikum: Claude-Code-Power-User auf GitHub.

### E-011
- title: Notification palette for multi-tab attention management (#38143)
- source_url: https://github.com/anthropics/claude-code/issues/38143
- source_type: issue-tracker
- publisher: GitHub, anthropics/claude-code
- published: 2026-03-24
- retrieved: 2026-12-14
- evidence_class: direct-user-statement
- origin_key: https://github.com/anthropics/claude-code/issues/38143
- duplicate_of: none
- confidence: medium
- status: current
- iteration: ITER-01
- observed: "When running Claude Code across multiple tabs/sessions, there's no way to know which sessions need your attention without manually checking each one." und "Power users running multiple parallel Claude Code sessions (e.g. one per feature branch) currently have no ambient awareness of which sessions are idle vs. waiting." Typen: "AI response ready", "Terminal awaiting input", "Tool approval pending", "Error / hook failure". Keine Reaktionen; am selben Tag als COMPLETED geschlossen.
- interpretation: Zweite unabhängige Stimme für das Live-Aufmerksamkeitsproblem; nennt die Arten von Zuständen, die zählen.
- limitations: Keine Reaktionen, keine Diskussion; Schließgrund unklar (wohl vom Autor selbst).

### E-012
- title: Feature request: Central dashboard to monitor multiple Claude Code instances across projects (#26394)
- source_url: https://github.com/anthropics/claude-code/issues/26394
- source_type: issue-tracker
- publisher: GitHub, anthropics/claude-code
- published: 2026-02-17
- retrieved: 2026-12-14
- evidence_class: repeated-signal
- origin_key: https://github.com/anthropics/claude-code/issues/26394
- duplicate_of: none
- confidence: high
- status: current
- iteration: ITER-01
- observed: "When working across multiple unrelated repositories in parallel, each with its own Claude Code instance running tasks, there's no way to monitor all instances from one central place. The current workflow requires switching between IDE windows or terminal sessions to check on each instance individually." Use Case "Developer has 5+ Claude Code instances running across different repos simultaneously". Workarounds im Text: tmux ("limited visibility into session state"), Desktop-App-Seitenleiste ("only scoped to a single project at a time"). Wunsch u. a. "Surface notifications — when an instance needs input, completes a task, or encounters an error". 6 Daumen hoch; geschlossen NOT_PLANNED (Stale-Bot) am 2026-04-14.
- interpretation: Stärkster Beleg für projektübergreifende gleichzeitige Arbeit und den Wunsch nach zentraler Übersicht.
- limitations: Text per gh gegengeprüft; Kommentare (u. a. tmux-Eigenbau, `watch`-Befehl über `~/.claude/projects/`, "Strong +1 for this feature") nur über Zusammenfassung gelesen. Duplikate #24537, #24811, #20687 nicht gelesen und nicht gezählt.

### E-013
- title: Global session history view across all projects (#49095)
- source_url: https://github.com/anthropics/claude-code/issues/49095
- source_type: issue-tracker
- publisher: GitHub, anthropics/claude-code
- published: 2026-04-16
- retrieved: 2026-12-14
- evidence_class: direct-user-statement
- origin_key: https://github.com/anthropics/claude-code/issues/49095
- duplicate_of: none
- confidence: medium
- status: current
- iteration: ITER-01
- observed: "My own `~/.claude/projects/` contains **72 session files across 14 project folders**, but the picker only ever shows the 1–3 sessions for whichever workspace VS Code currently has open." und "Switching projects to find something loses the context of whatever I was doing". 2 Daumen hoch; geschlossen NOT_PLANNED (Stale-Bot) am 2026-05-26.
- interpretation: Arbeit über viele Projektordner; Bedarf an projektübergreifendem Verlauf.
- limitations: Betrifft Verlauf und Wiederaufnahme, nicht gleichzeitig laufende Agenten; Zahl gilt für eine Person.

### E-014
- title: Main screen shows all conversations across projects by default — should be project-scoped (#68495)
- source_url: https://github.com/anthropics/claude-code/issues/68495
- source_type: issue-tracker
- publisher: GitHub, anthropics/claude-code
- published: 2026-06-15
- retrieved: 2026-12-14
- evidence_class: direct-user-statement
- origin_key: https://github.com/anthropics/claude-code/issues/68495
- duplicate_of: none
- confidence: medium
- status: current
- iteration: ITER-01
- observed: "**Scope leak:** When I launch Claude Code inside a project, the session belongs to that workspace. Surfacing conversations from *other* folders breaks that mental model." und "\"Show everything everywhere\" should be an explicit, opt-in choice — not what you get out of the box." Geschlossen als DUPLICATE (von #46865) am 2026-06-18.
- interpretation: Gegenstimme: projektübergreifende Liste nicht als Standard, sondern als gewählte Ansicht.
- limitations: "This was filed on behalf of a user" (möglicherweise von einem Agenten verfasst); keine Reaktionen sichtbar; das Original #46865 nicht gelesen. Betrifft Gesprächsverlauf, nicht Status laufender Agenten.

### E-015
- title: Running 3-4 Claude Code / Codex sessions at once: what breaks first for you?
- source_url: https://www.producthunt.com/p/vibecoding/running-3-4-claude-code-codex-sessions-at-once-what-breaks-first-for-you
- source_type: community-discussion
- publisher: Product Hunt (Forum vibecoding)
- published: unknown
- retrieved: 2026-12-14
- evidence_class: direct-user-statement
- origin_key: https://producthunt.com/p/vibecoding/running-3-4-claude-code-codex-sessions-at-once-what-breaks-first-for-you
- duplicate_of: none
- confidence: low
- status: current
- iteration: ITER-01
- observed: Ausgangsbeitrag: "my biggest time sink isn't the coding. It's losing track of which terminal is blocked on a permission prompt" und "I still miss prompts for 10+ minutes sometimes." Eine Antwort: "the first thing that breaks isn't attention, it's the git tree." Eine weitere: "Keeping each session in a separate worktree and using tmux makes a big difference when juggling multiple agents".
- interpretation: Live-Aufmerksamkeit als Hauptkosten; zugleich Gegenstimme, dass zuerst der gemeinsame Git-Stand bricht.
- limitations: Autor baut nach eigener Angabe ein macOS-Werkzeug in diesem Feld (PMDesk), Antwortende nennen eigene Produkte; Datum nur "2mo ago"; Zitate über Zusammenfassung des Abrufs, nicht wörtlich gesichert.

### E-016
- title: How many coding agents do you run in parallel - and what breaks first?
- source_url: https://www.producthunt.com/p/wrangler/how-many-coding-agents-do-you-run-in-parallel-and-what-breaks-first
- source_type: community-discussion
- publisher: Product Hunt (Forum Wrangler)
- published: unknown
- retrieved: 2026-12-14
- evidence_class: direct-user-statement
- origin_key: https://producthunt.com/p/wrangler/how-many-coding-agents-do-you-run-in-parallel-and-what-breaks-first
- duplicate_of: none
- confidence: low
- status: current
- iteration: ITER-01
- observed: "running five Claude Code / Codex sessions in parallel", "the thing that broke first wasn't the code - it was me", "eleven tabs, an agent silently waiting 40 minutes for an approval", "no honest answer to \"is this feature actually done?\"". Keine Antworten.
- interpretation: Wartende Agenten und unklarer Fertig-Stand als Kosten.
- limitations: Beitrag des Herstellers von Wrangler vor dessen Start; keine Antworten; Datum nur "4mo ago"; Zitate über Zusammenfassung des Abrufs.

### E-017
- title: Multi-instance Claude Code status indicator for tmux (+ persistent macOS alerts & jump-to switcher)
- source_url: https://www.joshmorony.com/workflows/handoff-claude-code-tmux-status-indicator.md
- source_type: community-discussion
- publisher: joshmorony.com
- published: unknown
- retrieved: 2026-12-14
- evidence_class: direct-user-statement
- origin_key: https://joshmorony.com/workflows/handoff-claude-code-tmux-status-indicator.md
- duplicate_of: none
- confidence: medium
- status: current
- iteration: ITER-01
- observed: "Which are actively working? Which are blocked waiting for you to approve a command?" und "an agent that finished while you were in a browser can idle for a long time before you notice." Aufbau: acht Module, sieben Shell-Skripte in `~/.claude/hooks/`, Hooks für sechs Lebenszyklus-Ereignisse in `~/.claude/settings.json`, tmux-Konfiguration, 15 aufgeführte Fallstricke; Statuserkennung hängt an einem TUI-Text von Claude.
- interpretation: Workaround mit hohem Aufwand; zeigt als Bedürfnisse "blockiert", "arbeitet" und "fertig, noch nicht angesehen".
- limitations: Einzelner Entwickler-Blog ohne Datum; Zitate über Zusammenfassung des Abrufs.

### E-018
- title: Agent view in Claude Code (Claude-Blog)
- source_url: https://claude.com/blog/agent-view-in-claude-code
- source_type: first-party-docs
- publisher: Anthropic
- published: 2026-05-11
- retrieved: 2026-12-14
- evidence_class: verified-fact
- origin_key: https://claude.com/blog/agent-view-in-claude-code
- duplicate_of: none
- confidence: medium
- status: current
- iteration: ITER-01
- observed: "you've probably had to manage multiple terminal tabs, a tmux grid, and an overloaded mental ledger"; Ziel "jump in only when Claude needs you"; Übersicht "which agents are waiting on you, which are still working, and which are done". Status laut Beitrag: Research Preview, "available today", opt-in über `claude agents`.
- interpretation: Der Hersteller bestätigt das Live-Aufmerksamkeitsproblem und liefert eine eigene Übersicht.
- limitations: Herstellertext (Marketing) für die eigene Funktion; Umfang nicht selbst geprüft; Zitate über Zusammenfassung des Abrufs.

### E-019
- title: Embracing the parallel coding agent lifestyle
- source_url: https://simonwillison.net/2025/Oct/5/parallel-coding-agents/
- source_type: community-discussion
- publisher: Simon Willison's Weblog
- published: 2025-10-05
- retrieved: 2026-12-14
- evidence_class: direct-user-statement
- origin_key: https://simonwillison.net/2025/oct/5/parallel-coding-agents
- duplicate_of: none
- confidence: medium
- status: current
- iteration: ITER-01
- observed: "the natural bottleneck on all of this is how fast I can review the results", "I can only focus on reviewing and landing one significant change at a time", "frequently have multiple terminal windows open running different coding agents in different directories".
- interpretation: Mehrere Verzeichnisse gleichzeitig; Review als Grenze der Parallelität.
- limitations: Älter als research.time_window_days (365), aber keine schnelllebige Fähigkeitsaussage; beschreibt kein Rückkehr- oder Statusproblem; Zitate über Zusammenfassung des Abrufs.

### E-020
- title: The Orchestration Tax
- source_url: https://addyosmani.com/blog/orchestration-tax/
- source_type: community-discussion
- publisher: addyosmani.com
- published: 2026-05-24
- retrieved: 2026-12-14
- evidence_class: direct-user-statement
- origin_key: https://addyosmani.com/blog/orchestration-tax
- duplicate_of: none
- confidence: medium
- status: current
- iteration: ITER-01
- observed: "Everytime you check on an agent you been away from you pay a context switch cost.", "You flush your brain and reload a different context from cold.", "Reviewing 4 agents at the same time in one sitting is much cheaper than checking one", sinnvolle Agentenzahl "low single digit".
- interpretation: Rückkehr zu einem Agenten kostet Kontext-Neuladen; gebündeltes Prüfen ist günstiger als einzelnes Nachsehen.
- limitations: Meinungsbeitrag ohne Messung; Zahlen sind Illustrationen des Autors; Zitate über Zusammenfassung des Abrufs.

### E-021
- title: What actually breaks when you run 5 Claude Code agents in parallel
- source_url: https://dev.to/stravukarl/what-actually-breaks-when-you-run-5-claude-code-agents-in-parallel-1lbd
- source_type: community-discussion
- publisher: DEV Community
- published: unknown
- retrieved: 2026-12-14
- evidence_class: direct-user-statement
- origin_key: https://dev.to/stravukarl/what-actually-breaks-when-you-run-5-claude-code-agents-in-parallel-1lbd
- duplicate_of: none
- confidence: low
- status: current
- iteration: ITER-01
- observed: "Finding the pinging session is better, not solved." und "Cross-session diff review is still brutal."
- interpretation: Auffinden wartender Sessions und Review über Sessions hinweg bleiben Schmerzpunkte.
- limitations: Autor ist Mitgründer von Nimbalyst (Desktop-Workspace für Claude-Code-Sessions) und bewirbt es; Datum "Apr 20" ohne Jahr; Zitate über Zusammenfassung des Abrufs.

### E-022
- title: I built a 35-agent AI coding swarm that runs overnight
- source_url: https://dev.to/mdostal/i-built-a-35-agent-ai-coding-swarm-that-runs-overnight-440
- source_type: community-discussion
- publisher: DEV Community
- published: unknown
- retrieved: 2026-12-14
- evidence_class: direct-user-statement
- origin_key: https://dev.to/mdostal/i-built-a-35-agent-ai-coding-swarm-that-runs-overnight-440
- duplicate_of: none
- confidence: medium
- status: current
- iteration: ITER-01
- observed: "35 concurrent AI coding sessions across 6 repositories"; "By morning, I have a stack of PRs to review."; eigenes Dashboard: "A React dashboard with 6 tabs that gives me visibility into what the swarm is doing", Prometheus mit 43 Metriken, Tickets in Linear wandern automatisch nach In Review.
- interpretation: Mehrere Repos gleichzeitig, morgendliche Rückkehr mit Review-Stapel, selbst gebaute Übersicht.
- limitations: Extremfall (Schwarm, zwei Rechner), nicht typisch; Datum "Mar 20" ohne gesichertes Jahr; Zitate über Zusammenfassung des Abrufs.

### E-023
- title: I woke up to 14 PRs I didn't write
- source_url: https://dev.to/adioof/i-woke-up-to-14-prs-i-didnt-write-46bl
- source_type: community-discussion
- publisher: DEV Community
- published: unknown
- retrieved: 2026-12-14
- evidence_class: direct-user-statement
- origin_key: https://dev.to/adioof/i-woke-up-to-14-prs-i-didnt-write-46bl
- duplicate_of: none
- confidence: medium
- status: current
- iteration: ITER-01
- observed: "I spent an hour and a half reviewing 6 hours of my agent's work."; "PR descriptions tell you _what_ happened — not _why_."; Review als "archaeology" und "reverse-engineering intent from output".
- interpretation: Rückkehr nach Nachtlauf: Kosten liegen im Verstehen der Absicht, nicht im Finden der Änderungen.
- limitations: Einzelner Erfahrungsbericht; Datum "March 13" ohne Jahr; Zitate über Zusammenfassung des Abrufs.

### E-024
- title: Unattended overnight agentic builds (Technology Radar Vol. 35)
- source_url: https://www.thoughtworks.com/radar/techniques/unattended-overnight-agentic-builds
- source_type: market-analysis
- publisher: Thoughtworks
- published: 2026-11-04
- retrieved: 2026-12-14
- evidence_class: research-observation
- origin_key: https://thoughtworks.com/radar/techniques/unattended-overnight-agentic-builds
- duplicate_of: none
- confidence: medium
- status: current
- iteration: ITER-01
- observed: Ring "Trial"; Praxis: Aufgabe abends an Agenten geben und "reviewing what it produced the next morning"; Risiko: "A night's work can be too large a batch to review effectively line by line."
- interpretation: Rückkehr nach unbeaufsichtigter Arbeit ist etablierte Praxis; Engpass ist die Prüfmenge.
- limitations: Einschätzung eines Beratungsunternehmens, keine Nutzerstimme, keine Zahlen; Zitate über Zusammenfassung des Abrufs.

### E-025
- title: Sessions pile up: triaging Claude Code across repos (textsessions)
- source_url: https://paperworlds.github.io/blog/textsessions.html
- source_type: community-discussion
- publisher: Paperworlds
- published: 2026-04-27
- retrieved: 2026-12-14
- evidence_class: direct-user-statement
- origin_key: https://paperworlds.github.io/blog/textsessions.html
- duplicate_of: none
- confidence: low
- status: current
- iteration: ITER-01
- observed: "Within a week, dozens of `.jsonl` files have accumulated"; Tätigkeit: "It's triage: rapid scanning, quick judgment, occasional rescue."; eine frühere Lösung in einem anderen Repo "couldn't find it".
- interpretation: Sitzungen über Repos häufen sich; Wiederfinden ist Sichtungsarbeit wie bei einem Posteingang.
- limitations: Beitrag bewirbt das eigene Werkzeug textsessions; Zitate über Zusammenfassung des Abrufs.

### E-026
- title: Where did the center screen recent projects list go (Cursor-Forum)
- source_url: https://forum.cursor.com/t/where-did-the-center-screen-recent-projects-list-go/158201
- source_type: community-discussion
- publisher: Cursor Community Forum
- published: 2026-04-16
- retrieved: 2026-12-14
- evidence_class: repeated-signal
- origin_key: https://forum.cursor.com/t/where-did-the-center-screen-recent-projects-list-go/158201
- duplicate_of: none
- confidence: medium
- status: current
- iteration: ITER-01
- observed: Rund 34 Antworten. Ein Nutzer: "Makes me loose multiple seconds every time I open a new project", Nutzung der Recent-Liste "multiple time a day"; ein weiterer: "extremely frustrating"; ein weiterer: "really love your start window". Mitarbeiter bestätigen einen Fehler (Trusted-Types-Einschränkung).
- interpretation: Die Startseite als Starter zu den zuletzt genutzten Projekten wird stark genutzt und vermisst.
- limitations: Analogie (Editor, kein Agenten-Werkzeug); Ursache war ein Fehler, keine Designentscheidung; Zitate über Zusammenfassung des Abrufs.

### E-027
- title: Stop trying to be Twitter!!!! (GitHub Community Discussion #55023)
- source_url: https://github.com/orgs/community/discussions/55023
- source_type: community-discussion
- publisher: GitHub Community
- published: 2023-05-10
- retrieved: 2026-12-14
- evidence_class: direct-user-statement
- origin_key: https://github.com/orgs/community/discussions/55023
- duplicate_of: none
- confidence: low
- status: current
- iteration: ITER-01
- observed: "If i wanted a page full of to me useless stuff i would like this change... but i dont!!" und "Let us turn off/dissable/remove this useles \"For you\""; eine Antwort wünscht eigene PRs und Repos "without loading multiple pages". 4 Reaktionen, 19 Stimmen, 3 Antworten.
- interpretation: Startseiten mit fremden, algorithmischen Inhalten werden abgelehnt; gewünscht ist schneller Zugang zur eigenen Arbeit.
- limitations: Älter als research.time_window_days; betrifft einen algorithmischen Feed, nicht ein Projekt-Dashboard; schwache Analogie.

### E-028
- title: Repository-Durchsicht nach Nutzerrückmeldungen zur Rückkehr
- source_url: repo:.scratch@1686c0ebeb815553756e73f4fd8f6945ad6ed982
- source_type: internal-doc
- publisher: Minimap
- published: 2026-12-14
- retrieved: 2026-12-14
- evidence_class: research-observation
- origin_key: repo:.scratch@1686c0ebeb815553756e73f4fd8f6945ad6ed982
- duplicate_of: none
- confidence: high
- status: current
- iteration: ITER-01
- observed: Geprüft am 2026-12-14 auf Commit 1686c0eb: Liste der Ordner `.scratch/*/research` (agent-inbox, app-rahmen, codebase-quality, design-studio, projekt-dashboard, sessions, technik, terminal, worktree-management); grep nach "rückkehr", "zurückkomm", "wiedereinstieg" über `.scratch`, `docs`, `PRODUCT.md`, `GLOSSARY.md`; gelesen `.scratch/agent-inbox/research/agent-inbox/research-report.md`, `.scratch/sessions/issues/28-start-ansicht-aus-einem-guss.md`, `.scratch/app-rahmen/research/gespeicherte-anordnungen/multiplexer-research.md`. Treffer sind Spezifikationen und Recherchen, keine Rückmeldungen von Nutzern außer dem Eigentümer.
- interpretation: Stützt E-001: Problemevidenz für Minimap selbst fehlt.
- limitations: Nur Textsuche mit drei Begriffen und Stichproben gelesen; Rückmeldungen außerhalb des Repositorys (z. B. GitHub-Issues des Minimap-Repos) nicht geprüft.

### E-029
- title: Claude Code docs: Agent view
- source_url: https://code.claude.com/docs/en/agent-view
- source_type: first-party-docs
- publisher: Anthropic
- published: unknown
- retrieved: 2026-12-14
- evidence_class: verified-fact
- origin_key: https://code.claude.com/docs/en/agent-view
- duplicate_of: none
- confidence: low
- status: current
- iteration: ITER-01
- observed: "Agent view is in research preview. The interface and keyboard shortcuts may change as the feature evolves." / "Agent view groups sessions so the ones that need input are at the top, with `Ready for review` and `Needs input` above `Working` and `Completed`." / list shows "every background session you've started, across all your projects"; `claude agents --cwd` narrows; `Ctrl+S` groups by directory; `Space` opens a peek panel with "the session's most recent output, or the question it's waiting on, rather than the full transcript"; completed sessions fold into "… N more".
- interpretation: Referenzlösung für eine projektübergreifende, nach Zustand gruppierte Agenten-Übersicht mit Peek.
- limitations: Seite trägt einen an Agenten gerichteten Kopfblock; nach Regel einheitlich auf low gekappt (Review). Nur die ersten 100k von 142k Zeichen gelesen; research preview; Terminal-Oberfläche, keine Desktop-Seite.

### E-030
- title: Claude Code docs: Desktop (sessions, sidebar, archive)
- source_url: https://code.claude.com/docs/en/desktop
- source_type: first-party-docs
- publisher: Anthropic
- published: unknown
- retrieved: 2026-12-14
- evidence_class: verified-fact
- origin_key: https://code.claude.com/docs/en/desktop
- duplicate_of: none
- confidence: low
- status: current
- iteration: ITER-01
- observed: "hover over a heading in the session list to show the **Group and sort** icon"; "To have sessions archive themselves when their pull request merges or closes, turn on **Auto-archive after PR merge or close** … Cloud sessions and sessions that are still running don't archive themselves."; Split view and New window options.
- interpretation: Desktop-Seitenleiste als Sitzungsliste mit Aufräum-Automatik; kein eigenes Dashboard im gelesenen Teil.
- limitations: Seite trägt einen an Agenten gerichteten Kopfblock; nach Regel einheitlich auf low gekappt (Review). Nur 100k von 274k Zeichen gelesen; Gruppierungsoptionen nicht genannt.

### E-031
- title: Claude Code docs: Let Claude coordinate ongoing work with Projects (Overview pane)
- source_url: https://code.claude.com/docs/en/claude-projects
- source_type: first-party-docs
- publisher: Anthropic
- published: unknown
- retrieved: 2026-12-14
- evidence_class: verified-fact
- origin_key: https://code.claude.com/docs/en/claude-projects
- duplicate_of: none
- confidence: low
- status: current
- iteration: ITER-01
- observed: "Projects are in public beta on Pro, Max, Ultra, Team, and Enterprise plans." / "Pro, Max, and Ultra: Projects are rolling out gradually. If you don't see the Projects item, join the waitlist." / "The Overview pane beside the conversation tracks the project's threads. It's already open the first time you open a new project." / "While the pane is closed, the button shows a dot when a thread is waiting on you." / Groups: Ready for review, Waiting on you, Working, Landing, Idle, Resolved ("automatically after a week with no activity").
- interpretation: Geplantes Rückkehr-Pane mit Zustandsgruppen; zeigt, wohin ein Hersteller die Rückkehrorientierung legt.
- limitations: Public beta mit Warteliste, daher planned; Seite enthält einen an Agenten gerichteten Anweisungsblock, daher auf low gekappt; Cloud-Threads, nicht lokale Sessions.

### E-032
- title: Cursor 3.0 changelog
- source_url: https://cursor.com/changelog/04-02-26
- source_type: release-notes
- publisher: Cursor (Anysphere)
- published: 2026-04-02
- retrieved: 2026-12-14
- evidence_class: verified-fact
- origin_key: https://cursor.com/changelog/04-02-26
- duplicate_of: none
- confidence: high
- status: current
- iteration: ITER-01
- observed: "run many agents in parallel across repos and environments: locally, in worktrees, in the cloud, and on remote SSH." / "You can switch back to the IDE anytime, or have both open simultaneously."
- interpretation: Agentenfenster über mehrere Repos als eigener Arbeitsbereich neben dem IDE.
- limitations: Sagt nichts zu Seitenleiste, Status oder Reihenfolge.

### E-033
- title: Cursor forum: Please stop pushing the Agent Window so aggressively in IDE
- source_url: https://forum.cursor.com/t/please-stop-pushing-the-agent-window-so-aggressively-in-ide/160204
- source_type: community-discussion
- publisher: Cursor community forum
- published: 2026-05-10
- retrieved: 2026-12-14
- evidence_class: direct-user-statement
- origin_key: https://forum.cursor.com/t/please-stop-pushing-the-agent-window-so-aggressively-in-ide/160204
- duplicate_of: none
- confidence: medium
- status: current
- iteration: ITER-01
- observed: Original post: "Please stop pushing the Agent Window this aggressively." / "You've already sent multiple emails and shown several dialogs in the IDE." Staff, 2026-05-11: "There is some user testing that is going on that varies across versions and users, so users may see different behaviors with regard to the default view that appears when they open Cursor." Commenters report Cursor opening to the Agents view by default.
- interpretation: Eine vorgegebene agentenzentrierte Startansicht stößt bei IDE-Nutzern auf Widerstand.
- limitations: Forum-Stimmen, Zahl der Betroffenen unbekannt; über die .md-Variante der URL gelesen.

### E-034
- title: VS Code docs: Manage agent sessions
- source_url: https://code.visualstudio.com/docs/agents/run/sessions/manage-sessions
- source_type: first-party-docs
- publisher: Microsoft
- published: unknown
- retrieved: 2026-12-14
- evidence_class: verified-fact
- origin_key: https://code.visualstudio.com/docs/agents/run/sessions/manage-sessions
- duplicate_of: none
- confidence: high
- status: current
- iteration: ITER-01
- observed: Chat view: "shows sessions for the current workspace, grouped by time". Agents window: "shows sessions across workspaces"; "Sessions are grouped by workspace by default." "Unpinned sessions move to **Acknowledged** until new activity or a new notification." "Workspaces in the Agents window" labeled experimental; title-bar status indicator Experimental.
- interpretation: Zwei Ebenen (Workspace, über Workspaces) und ein deterministischer Gesehen-Zustand.
- limitations: Mehrere Teile als preview oder experimental markiert; keine Dateiänderungszahlen je Session beschrieben.

### E-035
- title: GitHub docs: Manage and track agents
- source_url: https://docs.github.com/en/copilot/how-tos/copilot-on-github/use-copilot-agents/manage-and-track-agents
- source_type: first-party-docs
- publisher: GitHub
- published: unknown
- retrieved: 2026-12-14
- evidence_class: verified-fact
- origin_key: https://docs.github.com/en/copilot/how-tos/copilot-on-github/use-copilot-agents/manage-and-track-agents
- duplicate_of: none
- confidence: high
- status: current
- iteration: ITER-01
- observed: Most recent sessions appear under "Pick up where you left off"; "View all" for the rest; cloud agent sessions appear in the "All sessions" view of a repository's "Agents" tab; archiving removes sessions from the list; sessions can be archived but not deleted.
- interpretation: Persönliche Liste über alle Repos plus Repo-Ebene.
- limitations: Keine Statuswörter oder Sortierung beschrieben.

### E-036
- title: Warp docs: Managing agents
- source_url: https://docs.warp.dev/agents/using-agents/managing-agents
- source_type: first-party-docs
- publisher: Warp
- published: unknown
- retrieved: 2026-12-14
- evidence_class: verified-fact
- origin_key: https://docs.warp.dev/agents/using-agents/managing-agents
- duplicate_of: none
- confidence: high
- status: current
- iteration: ITER-01
- observed: Statuses "Working," "Blocked," "Canceled," "Failed / Errored," "Success"; "The list is scannable: you can understand “what happened” without opening anything."; "filter by source, day, creator, or status".
- interpretation: Status als Wort und Lesbarkeit ohne Öffnen als Ziel.
- limitations: Sortierung und Projektbezug nicht beschrieben.

### E-037
- title: Conductor docs: Workflow
- source_url: https://www.conductor.build/docs/workflow
- source_type: first-party-docs
- publisher: Conductor
- published: unknown
- retrieved: 2026-12-14
- evidence_class: verified-fact
- origin_key: https://conductor.build/docs/workflow
- duplicate_of: none
- confidence: medium
- status: current
- iteration: ITER-01
- observed: "Archive finished workspaces so your sidebar stays focused." / "Each workspace can run its own app process and reach review on its own schedule." / Checks tab shows git status, CI, deployments, comments, and todos for a workspace.
- interpretation: Aufräumen als Rauschschutz; Änderungs- und Prüfdaten je Arbeitsstrang.
- limitations: Keine Beschreibung einer Übersicht über Workspaces oder Repositories hinweg.

### E-038
- title: Amp docs: Threads
- source_url: https://ampcode.com/docs/threads
- source_type: first-party-docs
- publisher: Amp
- published: unknown
- retrieved: 2026-12-14
- evidence_class: verified-fact
- origin_key: https://ampcode.com/docs/threads
- duplicate_of: none
- confidence: high
- status: current
- iteration: ITER-01
- observed: "the threads you worked on in the last 72 hours (24 hours when you touched many), plus pinned ones, grouped by [project]"; "Running threads lead each group."; then "Waiting", "Snoozed", "Inactive", "Archived"; "Snooze hides the thread and mutes its notifications."; "While a snoozed thread waits for you to approve a tool or answer a question, it shows in the sidebar."; "Activity at ampcode.com/feed shows every thread you can see".
- interpretation: Zeitfenster, Projektgruppen und Zustandsordnung als Rauschbremse.
- limitations: Seite undatiert.

### E-039
- title: Amp news: Agents Panel
- source_url: https://ampcode.com/news/agents-panel
- source_type: release-notes
- publisher: Amp
- published: 2026-01-09
- retrieved: 2026-12-14
- evidence_class: verified-fact
- origin_key: https://ampcode.com/news/agents-panel
- duplicate_of: none
- confidence: medium
- status: current
- iteration: ITER-01
- observed: "The Amp editor extension now has a new panel to view and manage all active agent threads." Navigation with j/k, `Space` expands to last message or tool result, `Enter` opens.
- interpretation: Peek-Muster auch bei Amp.
- limitations: Ankündigung; ob noch aktuell, nicht geprüft.

### E-040
- title: ChatGPT/Codex changelog (Codex app 26.1209)
- source_url: https://learn.chatgpt.com/docs/changelog
- source_type: release-notes
- publisher: OpenAI
- published: 2026-12-10
- retrieved: 2026-12-14
- evidence_class: verified-fact
- origin_key: https://learn.chatgpt.com/docs/changelog
- duplicate_of: none
- confidence: medium
- status: current
- iteration: ITER-01
- observed: Codex app 26.1209 (2026-12-10): "Choose Collapse all projects from the Projects menu in the sidebar to hide the chats under each project" / "In Code Review, open Sidebar display options and turn on Recents to revisit pull requests you've opened."
- interpretation: Seitenleiste mit Projekten als Gruppen für Chats.
- limitations: Nur 100k von 219k Zeichen gelesen; Statusdarstellung nicht gefunden.

### E-041
- title: OpenAI community: Mark thread completed in Codex App
- source_url: https://community.openai.com/t/mark-thread-completed-in-codex-app/1384026
- source_type: community-discussion
- publisher: OpenAI developer community
- published: 2026-06-18
- retrieved: 2026-12-14
- evidence_class: direct-user-statement
- origin_key: https://community.openai.com/t/mark-thread-completed-in-codex-app/1384026
- duplicate_of: none
- confidence: medium
- status: current
- iteration: ITER-01
- observed: "A simple right click menu option to "Mark as completed" would help users organize"; the user suggests replacing the blue unread dot with a checkmark and reports reopening threads to check whether they are done. Staff: "I can't share a timeline right now, but I'll pass this feedback along internally."
- interpretation: Ungelesen allein beantwortet „fertig?" nicht; Bedarf an einem Erledigt-Zustand.
- limitations: Eine Stimme.

### E-042
- title: Linear docs: Inbox
- source_url: https://linear.app/docs/inbox
- source_type: first-party-docs
- publisher: Linear
- published: unknown
- retrieved: 2026-12-14
- evidence_class: verified-fact
- origin_key: https://linear.app/docs/inbox
- duplicate_of: none
- confidence: low
- status: current
- iteration: ITER-01
- observed: "The **Priority** tab separates notifications that need your attention from other updates." Priority is the default view; "Snoozing hides a notification from your Inbox until the selected time."; display options can show unread first; "You cannot choose which notifications go to your Inbox."; at most 2,000 open notifications.
- interpretation: Rauschtrennung durch Prioritätstab, Snooze und Obergrenze.
- limitations: Seite trägt einen an Agenten gerichteten Kopfblock; nach Regel einheitlich auf low gekappt (Review). Auswahlkriterien für Priority nicht beschrieben.

### E-043
- title: Linear changelog: Priority inbox
- source_url: https://linear.app/changelog/2026-09-03-priority-inbox
- source_type: release-notes
- publisher: Linear
- published: 2026-09-03
- retrieved: 2026-12-14
- evidence_class: verified-fact
- origin_key: https://linear.app/changelog/2026-09-03-priority-inbox
- duplicate_of: none
- confidence: low
- status: current
- iteration: ITER-01
- observed: Priority "separates what needs your attention from what can wait"; "a review blocking a release never gets buried"; "Linear selects what appears in Priority by default", customizable "by choosing notification sources or creating a filter".
- interpretation: Hersteller wählt sinnvolle Vorgabe, Nutzer kann nachsteuern.
- limitations: Seite enthält eine an KI-Agenten gerichtete Aufforderung, einen MCP-Server zu verbinden (nicht befolgt), daher low.

### E-044
- title: Linear docs: Account preferences (default home view)
- source_url: https://linear.app/docs/account-preferences
- source_type: first-party-docs
- publisher: Linear
- published: unknown
- retrieved: 2026-12-14
- evidence_class: verified-fact
- origin_key: https://linear.app/docs/account-preferences
- duplicate_of: none
- confidence: high
- status: current
- iteration: ITER-01
- observed: "This setting lets you set the default view that opens whenever you close or log out of Linear and re-open/re-login." / "To change your default home view, open the dropdown menu to select from any of the default view options."
- interpretation: Startansicht als Nutzerentscheidung.
- limitations: Vorgabewert und Optionen nicht genannt; die eigene Docs-Seite dazu lieferte 404.

### E-045
- title: Atlassian support: What is the "For you" page in Jira?
- source_url: https://support.atlassian.com/jira-software-cloud/docs/what-is-the-for-you-page/
- source_type: first-party-docs
- publisher: Atlassian
- published: unknown
- retrieved: 2026-12-14
- evidence_class: verified-fact
- origin_key: https://support.atlassian.com/jira-software-cloud/docs/what-is-the-for-you-page
- duplicate_of: none
- confidence: high
- status: current
- iteration: ITER-01
- observed: "highlights work items that need your attention, conversations you should respond to"; Recommended sections "Review work due soon," "Reply to mentions," "Reply to comments," "Approve waiting work," "Review pull request"; "Review your agent activity" card, agent sessions "ordered by urgency and recency", up to three; tabs Assigned to me, Starred, Worked on, Viewed.
- interpretation: Startseite trennt Handeln (Recommended) von Zurückfinden (Worked on, Viewed); Agenten sind ein Modul.
- limitations: Ob „For you" Standard-Landeseite ist, sagt der Artikel nicht.

### E-046
- title: Atlassian JRACLOUD-69635: Ability to set a JIRA Agile board as home page
- source_url: https://jira.atlassian.com/browse/JRACLOUD-69635
- source_type: issue-tracker
- publisher: Atlassian public issue tracker
- published: 2018-06-11
- retrieved: 2026-12-14
- evidence_class: repeated-signal
- origin_key: https://jira.atlassian.com/browse/JRACLOUD-69635
- duplicate_of: none
- confidence: medium
- status: current
- iteration: ITER-01
- observed: "Users don't have the option to set Boards or personal Dashboard as their default homepage instead of the current dashboard." Status Gathering Interest, 671 votes.
- interpretation: Viele Nutzer wollen die erste Ansicht selbst wählen.
- limitations: Älter als 365 Tage, Status 2026-12-14 noch offen; Stimmen zählen eine Plattform.

### E-047
- title: GitHub changelog: Home dashboard update in public preview
- source_url: https://github.blog/changelog/2025-10-28-home-dashboard-update-in-public-preview
- source_type: release-notes
- publisher: GitHub
- published: 2025-10-28
- retrieved: 2026-12-14
- evidence_class: verified-fact
- origin_key: https://github.blog/changelog/2025-10-28-home-dashboard-update-in-public-preview
- duplicate_of: none
- confidence: high
- status: current
- iteration: ITER-01
- observed: "designed to enable users to see, understand, and take action on their most important work in a single view"; "short, customizable lists of recent agent tasks, pull requests, and issues"; feed moved to github.com/feed with a Feed tab.
- interpretation: Agenten-Modul zuerst, Feed ausgelagert.
- limitations: Vorschau-Stand 2025; über blog.github.com weitergeleitet gelesen.

### E-048
- title: GitHub changelog: New dashboard experience now the default
- source_url: https://github.blog/changelog/2026-10-01-new-dashboard-experience-now-the-default
- source_type: release-notes
- publisher: GitHub
- published: 2026-10-01
- retrieved: 2026-12-14
- evidence_class: verified-fact
- origin_key: https://github.blog/changelog/2026-10-01-new-dashboard-experience-now-the-default
- duplicate_of: none
- confidence: high
- status: current
- iteration: ITER-01
- observed: "View your active agent sessions, issues, and pull requests in one place"; "Use filters to choose what appears in each section, with up to 12 items in each list"; "Catch up on updates in the separate Feed tab"; switch back "by clicking the dropdown next to "Preview."".
- interpretation: Dashboard als Standard mit Obergrenze je Liste, getrenntem Feed und Rückweg.
- limitations: Reihenfolge der Module im Standard nicht ausdrücklich genannt.

### E-049
- title: GitHub changelog: Recent changes to the home dashboard disabled
- source_url: https://github.blog/changelog/2025-09-24-recent-changes-to-the-home-dashboard-disabled/
- source_type: release-notes
- publisher: GitHub
- published: 2025-09-24
- retrieved: 2026-12-14
- evidence_class: verified-fact
- origin_key: https://github.blog/changelog/2025-09-24-recent-changes-to-the-home-dashboard-disabled
- duplicate_of: none
- confidence: high
- status: current
- iteration: ITER-01
- observed: "That test is over and we have returned the dashboard to its original state, focused on the feed." / "All users will see the feed on their home dashboard."
- interpretation: Rücknahme eines Dashboard-Tests; Gründe nicht genannt.
- limitations: Keine Begründung; Testinhalt nur grob beschrieben.

### E-050
- title: GitHub changelog: Updates to your GitHub feed (2023-09-06, update 2023-09-12)
- source_url: https://github.blog/changelog/2023-09-06-updates-to-your-github-feed/
- source_type: release-notes
- publisher: GitHub
- published: 2023-09-06
- retrieved: 2026-12-14
- evidence_class: verified-fact
- origin_key: https://github.blog/changelog/2023-09-06-updates-to-your-github-feed
- duplicate_of: none
- confidence: high
- status: current
- iteration: ITER-01
- observed: "The content from the “Following” feed has been combined with the “For you” Feed"; 2023-09-12: "we removed the functionality for “push events for repositories a user is subscribed to”" / "We do not plan to re-include “push events for repositories a user is subscribed to”".
- interpretation: Historisches Beispiel für einen umstrittenen Umbau des Startseiten-Feeds.
- limitations: Älter als 365 Tage; historisches Ereignis, kein aktueller Fähigkeitsstand.

### E-051
- title: GitHub community discussion #65343 on the feed change
- source_url: https://github.com/orgs/community/discussions/65343
- source_type: community-discussion
- publisher: GitHub Community
- published: 2023-08-29
- retrieved: 2026-12-14
- evidence_class: repeated-signal
- origin_key: https://github.com/orgs/community/discussions/65343
- duplicate_of: none
- confidence: medium
- status: current
- iteration: ITER-01
- observed: About 802 thumbs-down and 197 confused reactions against 13 thumbs-up on the announcement; about 294 comments and 417 replies; staff answer 2023-09-12: "We understand that many of you are upset with the recent changes to your feed."
- interpretation: Starke Ablehnung des Umbaus.
- limitations: Reaktionszahlen gerundet aus der Zusammenfassung des Abrufs; älter als 365 Tage.

### E-052
- title: VS Code docs: Personalize VS Code (welcome page)
- source_url: https://code.visualstudio.com/docs/getstarted/personalize-vscode
- source_type: first-party-docs
- publisher: Microsoft
- published: unknown
- retrieved: 2026-12-14
- evidence_class: verified-fact
- origin_key: https://code.visualstudio.com/docs/getstarted/personalize-vscode
- duplicate_of: none
- confidence: high
- status: current
- iteration: ITER-01
- observed: "By default, VS Code shows a welcome page when you start it." The welcome page "provides quick access to common tasks such as opening recent projects"; startup editor configurable via `workbench.startupEditor`.
- interpretation: Startseite mit zuletzt geöffneten Projekten, abschaltbar.
- limitations: Werte von `workbench.startupEditor` auf der Seite nicht aufgeführt.

### E-053
- title: IntelliJ IDEA 2026.2 help: Open, close, and move projects
- source_url: https://www.jetbrains.com/help/idea/open-close-and-move-projects.html
- source_type: first-party-docs
- publisher: JetBrains
- published: unknown
- retrieved: 2026-12-14
- evidence_class: verified-fact
- origin_key: https://jetbrains.com/help/idea/open-close-and-move-projects.html
- duplicate_of: none
- confidence: high
- status: current
- iteration: ITER-01
- observed: "Groups make navigation simpler and help you logically organize your recent projects." Group menu can open all its projects; custom SVG icons; search bar; "they all will be reopened the next time you launch IntelliJ IDEA"; "Reopen projects on startup" checkbox.
- interpretation: Startbildschirm als Projektliste mit Gruppen; Standard ist „weiter, wo du warst".
- limitations: Kein Status je Projekt beschrieben.

### E-054
- title: Vercel docs: Projects overview
- source_url: https://vercel.com/docs/projects
- source_type: first-party-docs
- publisher: Vercel
- published: 2026-09-17
- retrieved: 2026-12-14
- evidence_class: verified-fact
- origin_key: https://vercel.com/docs/projects
- duplicate_of: none
- confidence: low
- status: current
- iteration: ITER-01
- observed: "You can view all projects in your team's Vercel dashboard. Selecting a project opens its project dashboard, where you can inspect deployments and configure its settings." / "Project dashboards include runtime logs, Observability, Web Analytics, Speed Insights, deployment diagnostics, and usage data."
- interpretation: Zwei Ebenen: Team-Übersicht und Projekt-Dashboard.
- limitations: Abgerufen über /docs/projects/project-dashboard (ausgeliefert als /docs/projects); Seite enthält an Agenten gerichtete Anweisungen (npx-Befehle, Feedback-Verfahren), nicht befolgt, daher low; Inhalt der Projektkarten in der Team-Liste nicht beschrieben.

### E-055
- title: Slack help: Guide to AI features in Slack (Recaps)
- source_url: https://slack.com/help/articles/25076892548883
- source_type: first-party-docs
- publisher: Slack
- published: unknown
- retrieved: 2026-12-14
- evidence_class: verified-fact
- origin_key: https://slack.com/help/articles/25076892548883
- duplicate_of: none
- confidence: high
- status: current
- iteration: ITER-01
- observed: recap is "a customized summary of your unread channels"; "You'll get a new recap every morning"; "If you're away for a longer period of time, your recap will cover however many days you were gone."; "You can add or remove conversations in your recap anytime"; sources reviewable via "More details"; listed for Business+ and Enterprise+.
- interpretation: KI-Rückkehrzusammenfassung mit Nutzerumfang und Quellen.
- limitations: KI-gestützt, kostenpflichtige Pläne; als Gegenpol zu Minimaps Verzicht auf Modellaufrufe zu lesen.

### E-056
- title: GitLab issue #34908: Identify issues with new activity since you last visited
- source_url: https://gitlab.com/gitlab-org/gitlab/-/issues/34908
- source_type: issue-tracker
- publisher: GitLab public issue tracker
- published: unknown
- retrieved: 2026-12-14
- evidence_class: direct-user-statement
- origin_key: https://gitlab.com/gitlab-org/gitlab/-/issues/34908
- duplicate_of: none
- confidence: low
- status: current
- iteration: ITER-01
- observed: "it would be nice to stay informed on issues that have new activity since you last visited them." / "Show an identifier on issues in your issues list with new activity since you last visited"
- interpretation: Wunsch nach einer „neu seit letztem Besuch"-Marke in einer Entwickler-Liste.
- limitations: Status, Datum und Stimmen nicht sichtbar.

### E-057
- title: Discourse meta: Show updated topics above this line in the topic list
- source_url: https://meta.discourse.org/t/show-updated-topics-above-this-line-in-the-topic-list/48641
- source_type: community-discussion
- publisher: Discourse meta forum
- published: 2016-08-15
- retrieved: 2026-12-14
- evidence_class: verified-fact
- origin_key: https://meta.discourse.org/t/show-updated-topics-above-this-line-in-the-topic-list/48641
- duplicate_of: none
- confidence: medium
- status: current
- iteration: ITER-01
- observed: Product team, 2016-08-19: "Where you see the simple dim red line in topic lists, that is when you were last here." The line "shouldn't move until you are gone for an hour."
- interpretation: Deterministische, ruhige Rückkehrmarke ohne Zusammenfassung.
- limitations: Von 2016, außerhalb des Zeitfensters; ob die Linie heute noch im Produkt ist, nicht erneut geprüft.

### E-058
- title: GitHub repository asheshgoplani/agent-deck
- source_url: https://github.com/asheshgoplani/agent-deck
- source_type: source-code
- publisher: GitHub (open-source project)
- published: unknown
- retrieved: 2026-12-14
- evidence_class: verified-fact
- origin_key: https://github.com/asheshgoplani/agent-deck
- duplicate_of: none
- confidence: medium
- status: current
- iteration: ITER-01
- observed: MIT, about 1.4k stars, 4,939 commits; "each in its own session with its own live status: running, waiting for you, idle or error."; status from harness hooks where available, otherwise from the screen; phone layout groups sessions by project.
- interpretation: Open-Source-Baustein für Session-Übersichten mit „wartet auf dich".
- limitations: Release- und Commit-Datum auf der Seite nicht sichtbar.

### E-059
- title: GitHub repository tholman/pitboss
- source_url: https://github.com/tholman/pitboss
- source_type: source-code
- publisher: GitHub (open-source project)
- published: unknown
- retrieved: 2026-12-14
- evidence_class: verified-fact
- origin_key: https://github.com/tholman/pitboss
- duplicate_of: none
- confidence: low
- status: current
- iteration: ITER-01
- observed: "A tmux dashboard for managing multiple Claude Code sessions." / "Pitboss groups panes by project." States Busy, Thinking, Waiting (stays until you act), Done/error; other signals expire after 120 seconds; reads Claude Code hook events. MIT, 0 stars, 3 commits.
- interpretation: Kleines Beispiel für Projekt-Gruppierung und „Waiting bleibt bis zur Aktion".
- limitations: Keine Verbreitung; hängt von Claude-Code-Hooks ab.

### E-060
- title: dev.to post: I kept losing track of my Claude Code tabs, so I fixed it
- source_url: https://dev.to/jaspersui/i-kept-losing-track-of-my-claude-code-tabs-so-i-fixed-it-3mc7
- source_type: community-discussion
- publisher: DEV Community
- published: unknown
- retrieved: 2026-12-14
- evidence_class: direct-user-statement
- origin_key: https://dev.to/jaspersui/i-kept-losing-track-of-my-claude-code-tabs-so-i-fixed-it-3mc7
- duplicate_of: none
- confidence: low
- status: current
- iteration: ITER-01
- observed: "Here's the thing nobody warns you about: when one session finishes, you have no idea which tab it is." / "So you click through them. One by one."
- interpretation: Manueller Workaround: Sessions einzeln absuchen.
- limitations: Eine Stimme; Jahr nicht sichtbar (nur „Mar 7"); Beitrag stellt zugleich ein eigenes Werkzeug vor.

### E-061
- title: Research observation: pages checked for a combined return summary, for a removed home page and for cross-artefact project pages
- source_url: https://code.claude.com/docs/en/agent-view
- source_type: product-inspection
- publisher: unknown
- published: unknown
- retrieved: 2026-12-14
- evidence_class: research-observation
- origin_key: research-observation:solutions:ITER-01:combined-overview
- duplicate_of: none
- confidence: medium
- status: current
- iteration: ITER-01
- observed: Checked on 2026-12-14 (documentation as served that day, no product installed): code.claude.com agent-view (first 100k of 142k characters), desktop (first 100k of 274k), claude-projects (full); learn.chatgpt.com docs/features, docs/app (full) and docs/changelog (first 100k of 219k); cursor.com changelog 3.0; code.visualstudio.com manage-sessions and personalize-vscode; docs.github.com manage-and-track-agents; docs.warp.dev managing-agents; conductor.build docs/workflow; ampcode.com docs/threads and news/agents-panel; linear.app docs/inbox, account-preferences, changelog priority-inbox; support.atlassian.com For you; jetbrains.com IntelliJ IDEA 2026.2 help; vercel.com docs/projects; slack.com help 25076892548883; GitHub changelogs 2023-09-06, 2025-09-24, 2025-10-28, 2026-10-01. None of these describes (a) a deterministic "since last visit" summary that combines agent sessions, tickets and git, (b) one project page that shows tickets, commits and worktrees together with sessions, or (c) a tool that removed its home page entirely.
- interpretation: Basis für die Abwesenheitsaussagen in Befund solutions 20, Befund solutions 22 und Befund solutions 26.
- limitations: Drei Seiten nur teilweise gelesen; keine eigene Inspektion der Produkte; Jules, Devin, Netlify, Zed, Raycast, Notion nicht geprüft; source_url nennt die erste der geprüften Seiten.

### E-062
- title: GitHub community discussion #111010: Dashboard feed should be configurable to show activity only from repositories you work in or opt-in to
- source_url: https://github.com/orgs/community/discussions/111010
- source_type: community-discussion
- publisher: GitHub Community
- published: 2024-03-05
- retrieved: 2026-12-14
- evidence_class: direct-user-statement
- origin_key: https://github.com/orgs/community/discussions/111010
- duplicate_of: none
- confidence: medium
- status: current
- iteration: ITER-01
- observed: "a bunch of noise I really don't care about" / "activity from the hundreds of repositories I had starred"; 16 votes, 2 comments, no staff reply.
- interpretation: Breiter Feed-Umfang wird als Rauschen erlebt; Wunsch nach begrenztem Umfang.
- limitations: Eine Stimme; älter als 365 Tage.

### E-063
- title: Cursor 3.0 Changelog
- source_url: https://cursor.com/changelog/3-0
- source_type: release-notes
- publisher: Cursor
- published: 2026-04-02
- retrieved: 2026-12-14
- evidence_class: verified-fact
- origin_key: https://cursor.com/changelog/3-0
- duplicate_of: none
- confidence: high
- status: current
- iteration: ITER-01
- observed: "run many agents in parallel across repos and environments"; "Agent Tabs allow you to view multiple chats at once, side-by-side or in a grid."; "You can switch back to the IDE anytime, or have both open simultaneously."
- interpretation: Cursor stellt eine agentenzentrierte Oberfläche neben die IDE; capability state available, Stand 2026-04-02.
- limitations: Der Changelog beschreibt keine Statusanzeigen oder Aufmerksamkeitszustände; Hilfeseite leitete auf fremde Domain um (nicht gefolgt).

### E-064
- title: VS Code Blog: Multi-agent development
- source_url: https://code.visualstudio.com/blogs/2026/02/05/multi-agent-development
- source_type: first-party-docs
- publisher: Microsoft (VS Code Team)
- published: 2026-02-05
- retrieved: 2026-12-14
- evidence_class: verified-fact
- origin_key: https://code.visualstudio.com/blogs/2026/02/05/multi-agent-development
- duplicate_of: none
- confidence: medium
- status: current
- iteration: ITER-01
- observed: "The Agent Sessions view gives you one place to see all your agent sessions"; "more agents mean more sessions to keep track of"
- interpretation: Der Anbieter benennt das Problem des Verfolgens vieler Sessions selbst.
- limitations: Anbieter-Blog, Rahmung ist Marketing.

### E-065
- title: VS Code 1.109 Release Notes (January 2026)
- source_url: https://code.visualstudio.com/updates/v1_109
- source_type: release-notes
- publisher: Microsoft (VS Code Team)
- published: 2026-02-04
- retrieved: 2026-12-14
- evidence_class: verified-fact
- origin_key: https://code.visualstudio.com/updates/v1_109
- duplicate_of: none
- confidence: high
- status: current
- iteration: ITER-01
- observed: "The indicator shows different types of status information: in-progress, unread, and sessions that need your attention."; "Multi-select sessions to perform operations in bulk."
- interpretation: Statusanzeige mit Zustand "braucht Aufmerksamkeit" und Ungelesen ist in VS Code available, Stand 1.109.
- limitations: Spätere Versionen (1.110 bis 1.140) nur über Suchtreffer gesehen, nicht gelesen.

### E-066
- title: GitHub: Introducing Agent HQ
- source_url: https://github.blog/news-insights/company-news/welcome-home-agents/
- source_type: release-notes
- publisher: GitHub
- published: 2025-10-28
- retrieved: 2026-12-14
- evidence_class: verified-fact
- origin_key: https://github.blog/news-insights/company-news/welcome-home-agents
- duplicate_of: none
- confidence: medium
- status: current
- iteration: ITER-01
- observed: mission control als "a unified command center that follows you wherever you work"; in VS Code "a single view of all your agents running in VS Code, in the Copilot CLI, or on GitHub"; Drittanbieter-Agenten kommen "Over the coming months".
- interpretation: Frühester Beleg der Kategorie "Mission Control"; Mission Control available, Drittanbieter-Agenten damals planned.
- limitations: Älter als 365 Tage; aktueller Stand über E-065 (gleiche Anbieterfamilie) geprüft, nicht über GitHub selbst. Gelesen über Weiterleitung auf blog.github.com.

### E-067
- title: OpenAI: Introducing the Codex app
- source_url: https://openai.com/index/introducing-the-codex-app/
- source_type: release-notes
- publisher: OpenAI
- published: 2026-02-02
- retrieved: 2026-12-14
- evidence_class: verified-fact
- origin_key: https://openai.com/index/introducing-the-codex-app
- duplicate_of: none
- confidence: high
- status: current
- iteration: ITER-01
- observed: "The core challenge has shifted from what agents can do to how people can direct, supervise, and collaborate with them at scale."; "Agents run in separate threads organized by projects"; "When an Automation finishes, the results land in a review queue so you can jump back in and continue working if needed."
- interpretation: Codex-App available (macOS 2026-02-02, Windows laut Seite 2026-03-04) mit Projektgruppierung und Review-Queue.
- limitations: Ankündigung, keine Doku der aktuellen Version gelesen.

### E-068
- title: Claude Code Docs: Desktop
- source_url: https://code.claude.com/docs/en/desktop
- source_type: first-party-docs
- publisher: Anthropic
- published: unknown
- retrieved: 2026-12-14
- evidence_class: verified-fact
- origin_key: https://code.claude.com/docs/en/desktop
- duplicate_of: E-030
- confidence: low
- status: current
- iteration: ITER-01
- observed: "The sidebar lists your sessions and lets you run several in parallel."; "The desktop app sends an OS notification when a Code session finishes a task and you aren't currently viewing that session."
- interpretation: Claude-Code-Desktop bietet Session-Liste und Fertig-Benachrichtigung; available, Stand Doku 2026-12-14.
- limitations: Seite trägt einen an Agenten gerichteten Kopfblock; nach Regel einheitlich auf low gekappt (Review). Nur die ersten 100.000 Zeichen der Seite gelesen; Statusanzeigen im gelesenen Teil nicht beschrieben.

### E-069
- title: MacRumors: Anthropic Rebuilds Claude Code Desktop App Around Parallel Sessions
- source_url: https://macrumors.com/2026/04/15/anthropic-rebuilds-claude-code-desktop-app
- source_type: independent-review
- publisher: MacRumors
- published: 2026-04-15
- retrieved: 2026-12-14
- evidence_class: research-observation
- origin_key: https://macrumors.com/2026/04/15/anthropic-rebuilds-claude-code-desktop-app
- duplicate_of: none
- confidence: medium
- status: current
- iteration: ITER-01
- observed: "a new sidebar for managing multiple sessions"; "The new sidebar displays every active and recent session in one place."; Nutzer können "filter by status, project, or environment"
- interpretation: Unabhängige Bestätigung der Neugestaltung um parallele Sessions.
- limitations: Fachpresse, berichtet Anbieterangaben; Suchtreffer erwähnen spätere Änderung der Projektgruppierung (nicht gelesen).

### E-070
- title: Claude Code Docs: Let Claude coordinate ongoing work with Projects
- source_url: https://code.claude.com/docs/en/claude-projects
- source_type: first-party-docs
- publisher: Anthropic
- published: unknown
- retrieved: 2026-12-14
- evidence_class: verified-fact
- origin_key: https://code.claude.com/docs/en/claude-projects
- duplicate_of: E-031
- confidence: low
- status: current
- iteration: ITER-01
- observed: "Projects are in public beta on Pro, Max, Ultra, Team, and Enterprise plans."; "While the pane is closed, the button shows a dot when a thread is waiting on you."; Gruppen "Ready for review", "Waiting on you", "Working", "Landing", "Idle", "Resolved"; "Walk away and come back to finished work"
- interpretation: Anthropic liefert eine Übersicht mit Wartet-auf-dich- und Prüfzustand; partially-available (Public Beta, Pro/Max/Ultra teils Warteliste), Stand 2026-12-14.
- limitations: Seite trägt einen an Agenten gerichteten Kopfblock; nach Regel einheitlich auf low gekappt (Review). Cloud-Threads mit Pull Requests, nicht lokale Sessions; Beta.

### E-071
- title: Claude Code Docs: Agent view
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
- observed: "Agent view, opened with `claude agents`, is one screen for all your background sessions: what's running, what needs your input, and what's done."; "Agent view is in research preview."; Zustände Working, Needs input, Idle, Completed, Failed, Stopped
- interpretation: Terminal-Übersicht lokaler Hintergrund-Sessions in Claude Code; Research Preview, daher als partially-available gewertet, Stand 2026-12-14 (Versionen bis v2.1.323 erwähnt).
- limitations: Seite trägt einen an Agenten gerichteten Kopfblock; nach Regel einheitlich auf low gekappt (Review). Nur erste 100.000 Zeichen gelesen; kein Datum der Einführung auf der Seite.

### E-072
- title: Warp Docs: Agent Notifications
- source_url: https://docs.warp.dev/agent-platform/capabilities/agent-notifications/
- source_type: first-party-docs
- publisher: Warp
- published: unknown
- retrieved: 2026-12-14
- evidence_class: verified-fact
- origin_key: https://docs.warp.dev/agent-platform/capabilities/agent-notifications
- duplicate_of: none
- confidence: medium
- status: current
- iteration: ITER-01
- observed: "The notification mailbox is a sidebar panel that collects all agent notifications in one place."; "Tabs with unread notifications show an attention badge so you can spot which sessions need action, even with many tabs open."; Typ Request: "the agent is blocked and needs your input."
- interpretation: Postfach und Badges für Agenten-Aufmerksamkeit; available laut Doku.
- limitations: Doku undatiert; Aktualität nur über Abrufdatum 2026-12-14.

### E-073
- title: Warp Docs: Factory Home
- source_url: https://docs.warp.dev/factories/factory-home/
- source_type: first-party-docs
- publisher: Warp
- published: unknown
- retrieved: 2026-12-14
- evidence_class: verified-fact
- origin_key: https://docs.warp.dev/factories/factory-home
- duplicate_of: none
- confidence: medium
- status: current
- iteration: ITER-01
- observed: "The Home page in the Warp Factories web app brings together your factory runs and items that need your attention."; Standardfilter "Waiting on you" mit Fragen, Spec-Reviews, PR-Reviews, blockierten oder fehlgeschlagenen Läufen
- interpretation: Einzige gefundene "Home"-Seite mit Aufmerksamkeitsfilter als Standard; Web-App, nicht Desktop.
- limitations: Doku undatiert; Verfügbarkeit (Beta, Pläne) nicht angegeben, daher capability state unknown bis available.

### E-074
- title: Zed Blog: Introducing Parallel Agents in Zed
- source_url: https://zed.dev/blog/parallel-agents
- source_type: release-notes
- publisher: Zed Industries
- published: 2026-04-22
- retrieved: 2026-12-14
- evidence_class: verified-fact
- origin_key: https://zed.dev/blog/parallel-agents
- duplicate_of: none
- confidence: high
- status: current
- iteration: ITER-01
- observed: "The Threads Sidebar offers an overview of all your threads at a glance, grouped by project"; neue Seitenleiste "lets you monitor threads as they run."
- interpretation: Zed liefert projektgruppierte Thread-Übersicht; available, Stand 2026-04-22.
- limitations: Statusanzeigen im Blog nicht beschrieben.

### E-075
- title: RedMonk: 10 Things Developers Want from their Agentic IDEs in 2025
- source_url: https://redmonk.com/kholterhoff/2025/12/22/10-things-developers-want-from-their-agentic-ides-in-2025/
- source_type: market-analysis
- publisher: RedMonk
- published: 2025-12-22
- retrieved: 2026-12-14
- evidence_class: research-observation
- origin_key: https://redmonk.com/kholterhoff/2025/12/22/10-things-developers-want-from-their-agentic-ides-in-2025
- duplicate_of: none
- confidence: medium
- status: current
- iteration: ITER-01
- observed: Punkt "Multi-Agent Orchestration": Entwickler wollen "dashboards showing which agents are working on what, the ability to pause, redirect, or terminate agents mid-task."
- interpretation: Analystensynthese nennt Übersicht über parallele Agenten als Entwicklerwunsch; parallele Agenten verlangen laut Autorin derzeit erfahrene Entwickler.
- limitations: Qualitativ (Anbieterdoku, Social Media, GitHub Issues, Reddit), keine Erhebung.

### E-076
- title: ParallelPilot: Supporting Coordination and Monitoring in Parallel AI Coding (arXiv)
- source_url: https://arxiv.org/abs/2609.33113
- source_type: research-publication
- publisher: arXiv
- published: 2026-09-27
- retrieved: 2026-12-14
- evidence_class: research-observation
- origin_key: https://arxiv.org/abs/2609.33113
- duplicate_of: none
- confidence: medium
- status: current
- iteration: ITER-01
- observed: Abstract beginnt "As coding assistants become increasingly autonomous, developers run multiple sessions in parallel, shifting the challenge"; Studie mit 16 Teilnehmern: Ticket-Durchsatz +63 % bei kurzen Aufgaben, weniger Tracking-Aufwand und Kontextwechsel; wahrgenommene Kontrolle nicht signifikant verbessert; 14 von 16 bevorzugten das Werkzeug.
- interpretation: Nutzerstudie stützt den Nutzen von Überwachungs- und Triage-Werkzeugen bei parallelem Arbeiten, mit Grenzen.
- limitations: Preprint, nicht begutachtet; n=16, kurze Aufgaben; Zahlen über Zusammenfassung des Abstracts, nicht das PDF gelesen.

### E-077
- title: Addy Osmani: Your parallel Agent limit
- source_url: https://addyosmani.com/blog/cognitive-parallel-agents/
- source_type: independent-review
- publisher: addyosmani.com
- published: 2026-04-07
- retrieved: 2026-12-14
- evidence_class: research-observation
- origin_key: https://addyosmani.com/blog/cognitive-parallel-agents
- duplicate_of: none
- confidence: medium
- status: current
- iteration: ITER-01
- observed: "Your cognitive bandwidth doesn't parallelize."; "Research on task switching consistently shows the cost isn't in the switch itself - it's in the recovery time."
- interpretation: Stützt das Rückkehr-Problem (Wiedereinstieg kostet) und mahnt zugleich Grenzen paralleler Betreuung an.
- limitations: Praktiker-Blog; nennt keine Dashboards als Lösung.

### E-078
- title: DEV Community: You can parallelize the typing, you can't parallelize the trust
- source_url: https://dev.to/agentiknet/you-can-parallelize-the-typing-you-cant-parallelize-the-trust-2fkd
- source_type: community-discussion
- publisher: DEV Community
- published: unknown
- retrieved: 2026-12-14
- evidence_class: direct-user-statement
- origin_key: https://dev.to/agentiknet/you-can-parallelize-the-typing-you-cant-parallelize-the-trust-2fkd
- duplicate_of: none
- confidence: low
- status: current
- iteration: ITER-01
- observed: "They did nothing for the part that was always the bottleneck — someone deciding the work is correct before it ships."; "A nicer pane doesn't raise the ceiling."
- interpretation: Gegenstimme: Cockpit-Werkzeuge erleichtern das Jonglieren, heben aber nicht die Prüfgrenze.
- limitations: Einzelbeitrag; Tag 14. Juli sichtbar, Jahr 2026 nur aus Bezügen erschlossen.

### E-079
- title: Stack Overflow Developer Survey 2025: AI
- source_url: https://survey.stackoverflow.co/2025/ai
- source_type: survey
- publisher: Stack Overflow
- published: unknown
- retrieved: 2026-12-14
- evidence_class: verified-fact
- origin_key: https://survey.stackoverflow.co/2025/ai
- duplicate_of: none
- confidence: high
- status: current
- iteration: ITER-01
- observed: "Yes, I use AI agents at work daily" 14.1%; weekly 9%; monthly or infrequently 7.8%; "No, and I don't plan to" 37.9%; "Responses: 31,877(65%)"
- interpretation: Agentennutzung war 2025 eine Minderheitspraxis.
- limitations: Selbstauswahl-Stichprobe; Feldzeit auf der Seite nicht angegeben; Daten aus 2025, über E-080 nachgeprüft.

### E-080
- title: Stack Overflow Blog: A look back before we look forward, a Developer Survey retrospective
- source_url: https://stackoverflow.blog/2026/10/01/a-look-back-before-we-look-forward-a-developer-survey-retrospective/
- source_type: survey
- publisher: Stack Overflow
- published: 2026-10-01
- retrieved: 2026-12-14
- evidence_class: research-observation
- origin_key: https://stackoverflow.blog/2026/10/01/a-look-back-before-we-look-forward-a-developer-survey-retrospective
- duplicate_of: none
- confidence: low
- status: current
- iteration: ITER-01
- observed: "We held a smaller pulse survey in April 2026 asking about agents again"; "this time we see agent use as almost doubled (59%)"; "Claude Code increasing in usage (from 41% to 55%)"
- interpretation: Hinweis auf schnell wachsende Agentennutzung.
- limitations: Pulse-Umfrage, Stichprobe und Methode nicht angegeben, nicht direkt mit 2025 vergleichbar.

### E-081
- title: Linear Changelog: Priority inbox
- source_url: https://linear.app/changelog/2026-09-03-priority-inbox
- source_type: release-notes
- publisher: Linear
- published: 2026-09-03
- retrieved: 2026-12-14
- evidence_class: verified-fact
- origin_key: https://linear.app/changelog/2026-09-03-priority-inbox
- duplicate_of: E-043
- confidence: high
- status: current
- iteration: ITER-01
- observed: Priority-Tab "separates what needs your attention from what can wait"; "Linear selects what appears in Priority by default"
- interpretation: Aufmerksamkeitstrennung als Muster auch in Ticket-Werkzeugen; available, Stand 2026-09-03.
- limitations: Nicht agentenspezifisch.

### E-082
- title: Cursor Forum: Central Place to Manage Cursor Agents Across Projects
- source_url: https://forum.cursor.com/t/central-place-to-manage-cursor-agents-across-projects/150850
- source_type: community-discussion
- publisher: Cursor Community Forum
- published: 2026-02-04
- retrieved: 2026-12-14
- evidence_class: direct-user-statement
- origin_key: https://forum.cursor.com/t/central-place-to-manage-cursor-agents-across-projects/150850
- duplicate_of: none
- confidence: low
- status: current
- iteration: ITER-01
- observed: "A single place inside Cursor where I can see and control all running agents across multiple projects."; Antwort vom 2026-06-17: Problem solle in der neuesten Version behoben sein.
- interpretation: Ein Nutzer wünscht projektübergreifende Agenten-Übersicht; Cursor hat laut Antwort nachgezogen.
- limitations: Ein Nutzer; Antwortender nicht als Mitarbeiter gekennzeichnet.

### E-083
- title: Linear Changelog: Pulse
- source_url: https://linear.app/changelog/2025-04-16-pulse
- source_type: release-notes
- publisher: Linear
- published: 2025-04-16
- retrieved: 2026-12-14
- evidence_class: verified-fact
- origin_key: https://linear.app/changelog/2025-04-16-pulse
- duplicate_of: none
- confidence: medium
- status: current
- iteration: ITER-01
- observed: "Pulse changes that by bringing relevant updates from across your Linear workspace into a single unified feed."; "A personal AI-generated summary of updates will be delivered daily or weekly to your Linear inbox."
- interpretation: Analogie für einen Änderungsrückblick im Nachbarfeld Projektmanagement.
- limitations: Älter als 365 Tage, aktueller Stand nicht direkt nachgeprüft (Suchtreffer zeigen Mobile-Version 2025-11-13); KI-erzeugt, anders als Minimaps deterministischer Ansatz.

### E-084
- title: Richtlinie (EU) 2019/882 (European Accessibility Act)
- source_url: https://eur-lex.europa.eu/eli/dir/2019/882/oj/eng
- source_type: first-party-docs
- publisher: Europäische Union (EUR-Lex)
- published: 2019-04-17
- retrieved: 2026-12-14
- evidence_class: verified-fact
- origin_key: https://eur-lex.europa.eu/eli/dir/2019/882/oj/eng
- duplicate_of: none
- confidence: high
- status: current
- iteration: ITER-01
- observed: Art. 2(1): "This Directive applies to the following products placed on the market after 28 June 2025:" mit "consumer general purpose computer hardware systems and operating systems for those hardware systems;"; Art. 4(5): "Microenterprises providing services shall be exempt from complying with the accessibility requirements"
- interpretation: Allgemeine Anwendungen und Entwicklerwerkzeuge sind im gelesenen Anwendungsbereich nicht genannt.
- limitations: Nur erste Hälfte des Textes gelesen, Artikel 31 nicht; Veröffentlichungsdatum ist das Datum der Richtlinie, nicht aus der Seite zitiert; keine Rechtsberatung.

### E-085
- title: W3C WCAG 2.2, Success Criterion 1.4.1 Use of Color
- source_url: https://www.w3.org/TR/WCAG22/#use-of-color
- source_type: first-party-docs
- publisher: W3C
- published: unknown
- retrieved: 2026-12-14
- evidence_class: verified-fact
- origin_key: https://www.w3.org/TR/WCAG22
- duplicate_of: none
- confidence: high
- status: current
- iteration: ITER-01
- observed: "Color is not used as the only visual means of conveying information, indicating an action, prompting a response," "or distinguishing a visual element." (Level A)
- interpretation: Statusanzeigen im Dashboard brauchen neben Farbe ein zweites Mittel, etwa das Statuswort.
- limitations: Standard, kein Gesetz; für Minimap freiwillig.

### E-086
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
- limitations: Glossar beschreibt Absicht; Abweichungen im Sprachkatalog siehe E-111.

### E-087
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
- limitations: Nur main-Stand; Branches ändern diese Datei (E-110).

### E-088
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

### E-089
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

### E-090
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

### E-091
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

### E-092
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

### E-093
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

### E-094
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

### E-095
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

### E-096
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

### E-097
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

### E-098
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

### E-099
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

### E-100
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

### E-101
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

### E-102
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

### E-103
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

### E-104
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

### E-105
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

### E-106
- title: Suche nach „Dashboard“ im Bestand
- source_url: repo:.scratch@1686c0ebeb815553756e73f4fd8f6945ad6ed982
- source_type: internal-doc
- publisher: Minimap repository
- published: 2026-12-14
- retrieved: 2026-12-14
- evidence_class: research-observation
- origin_key: repo:.scratch@1686c0ebeb815553756e73f4fd8f6945ad6ed982
- duplicate_of: E-028
- confidence: medium
- status: current
- iteration: ITER-01
- observed: Am 2026-12-14 auf Commit 1686c0ebe: `grep -rl -i "dashboard" .scratch --include=*.md` (ohne projekt-dashboard) → nur .scratch/agent-inbox/spec.md; `grep -i dashboard GLOSSARY.md` → kein Treffer; `grep -rni dashboard src/shared/i18n/de src/shared/i18n/en` → kein Treffer; `git log --oneline -i --grep=dashboard` → nur 1686c0ebe; `git tag` → leer.
- interpretation: Kein früherer Dashboard-Plan, kein Begriff im Katalog, kein Release.
- limitations: Synonyme wie „Home“ nicht vollständig durchsucht.

### E-107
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

### E-108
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

### E-109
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

### E-110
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

### E-111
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

### E-112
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

### E-113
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

### E-114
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

### E-115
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

### E-116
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

### E-117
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

### E-118
- title: Vorgabe der Board-Spalten mit verify
- source_url: repo:src/shared/workflow/config.ts@1686c0ebeb815553756e73f4fd8f6945ad6ed982
- source_type: source-code
- publisher: Minimap
- published: 2026-12-14
- retrieved: 2026-12-14
- evidence_class: verified-fact
- origin_key: repo:src/shared/workflow/config.ts@1686c0ebeb815553756e73f4fd8f6945ad6ed982
- duplicate_of: E-097
- confidence: high
- status: current
- iteration: ITER-01
- observed: Zeile 31: `const defaultColumnIds = ['inbox', 'clarify', 'ready', 'build', 'verify', 'closed'] as const`; Zeile 75: `'ready-for-human': 'verify'`.
- interpretation: Die Prüfspalte ist eine Vorgabe, die Konfiguration kann abweichen.
- limitations: Konfigurierbarkeit der Spalten nicht im Detail gelesen.

### E-119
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

### E-120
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

### E-121
- title: Suche nach einem gespeicherten Zeitpunkt des letzten Besuchs
- source_url: repo:src@1686c0ebeb815553756e73f4fd8f6945ad6ed982
- source_type: source-code
- publisher: Minimap
- published: 2026-12-14
- retrieved: 2026-12-14
- evidence_class: research-observation
- origin_key: repo:src@1686c0ebeb815553756e73f4fd8f6945ad6ed982
- duplicate_of: E-096
- confidence: medium
- status: current
- iteration: ITER-01
- observed: Grep über `src/` nach `ReturnOverview|returnOverview|overviewSince|since:|lastVisit|lastSeen|seenAt` am 2026-12-14, Commit 1686c0eb: Treffer nur `src/main/agent-inbox/chain-controls.ts:68` (`recent(row, since)`, Lieferzeilen), `src/main/git/worktree-watch.ts:177` und `src/shared/contract/git.ts:54` (`since` eines Worktrees), `src/shared/git/worktree-preselect.ts:67`, `src/shared/git/worktrees.ts:177`. Grep nach `folderStates|folderSummar|perFolder|environmentStates|attentionBy`: nur `src/shared/settings.ts` (andere Bedeutung, nicht weiter gelesen).
- interpretation: Kein Zeitpunkt „zuletzt gesehen“ je Ordner im Code.
- limitations: Andere Benennungen (deutsch, abgekürzt) nicht ausgeschlossen.

### E-122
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

### E-123
- title: InboxOverview.vue zeigt aktuelle Filterzahlen
- source_url: repo:src/renderer/src/components/agent-inbox/InboxOverview.vue@1686c0ebeb815553756e73f4fd8f6945ad6ed982
- source_type: source-code
- publisher: Minimap
- published: 2026-12-14
- retrieved: 2026-12-14
- evidence_class: verified-fact
- origin_key: repo:src/renderer/src/components/agent-inbox/InboxOverview.vue@1686c0ebeb815553756e73f4fd8f6945ad6ed982
- duplicate_of: E-098
- confidence: high
- status: current
- iteration: ITER-01
- observed: `const groups = ['needs', 'unread', 'running', 'failed'] as const`; Knöpfe `{{ t.inbox.filters[key] }} {{ lists[key].length }}`; Schließen über `memory.configure({ overview: false })`. Ticket `.scratch/agent-inbox/issues/46-v2-organisation-und-rueckkehruebersicht.md`: `stage: verify`, „Übersicht ohne Modellaufruf berechnen“.
- interpretation: „Rückkehrübersicht“ = Zählerband des heutigen Stands, kein Delta.
- limitations: keine.

### E-124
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

### E-125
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

### E-126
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

### E-127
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

### E-128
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

### E-129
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

### E-130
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

### E-131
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

### E-132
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

### E-133
- title: Muster für gespeicherte, tolerant gelesene Daten je Ordner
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
- observed: Zeile 106: „Gemerkter Zustand der Oberfläche: über `api.*` in die App-Daten, nie `localStorage`“; Zeile 155: „Gespeicherte und fremde Dateien ... liest man mit Valibot-Schemas statt mit Casts: ungültige Teile fallen auf Vorgabewerte“.
- interpretation: Ein Abbild „zuletzt gesehen“ gehört in die App-Daten mit Schema.
- limitations: Abschnitt derselben Datei wie E29 (eigener origin_key mit Anker, aber gleiche Herkunft).

### E-134
- title: Session.lastActivity aus der Änderungszeit des Transkripts
- source_url: repo:src/shared/session.ts@1686c0ebeb815553756e73f4fd8f6945ad6ed982
- source_type: source-code
- publisher: Minimap
- published: 2026-12-14
- retrieved: 2026-12-14
- evidence_class: verified-fact
- origin_key: repo:src/shared/session.ts@1686c0ebeb815553756e73f4fd8f6945ad6ed982
- duplicate_of: E-092
- confidence: medium
- status: current
- iteration: ITER-01
- observed: Zeilen 111–115: `lastActivity: number` („Zeitpunkt der letzten Aktivität in Millisekunden“), `status?: SessionStatus`; `src/main/adapters/claude-data/transcripts.ts` Zeilen 243–245 lesen `mtimeMs`/`mtimeNs` der Transkripte.
- interpretation: „Seit dem Besuch aktiv/beendet“ ist für Sessions aus vorhandenen Feldern berechenbar.
- limitations: Dass `lastActivity` genau aus diesem `mtime` stammt, ist nur aus der Nähe der Stellen geschlossen, nicht durchverfolgt.

### E-135
- title: Erste Ansicht ist das Raster
- source_url: repo:src/renderer/src/stores/view.ts@1686c0ebeb815553756e73f4fd8f6945ad6ed982
- source_type: source-code
- publisher: Minimap
- published: 2026-12-14
- retrieved: 2026-12-14
- evidence_class: verified-fact
- origin_key: repo:src/renderer/src/stores/view.ts@1686c0ebeb815553756e73f4fd8f6945ad6ed982
- duplicate_of: E-087
- confidence: high
- status: current
- iteration: ITER-01
- observed: Zeile 75: `const view = shallowRef<View>({ kind: 'grid' })`; `src/renderer/src/stores/layout-memory.ts` Kopfkommentar: „lädt sie beim Öffnen der Umgebung als behaltene Anordnung (das Raster bleibt vorn)“.
- interpretation: Eine andere erste Ansicht ändert Store und Wiederherstellung.
- limitations: keine.

### E-136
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

### E-137
- title: Rezept „Ansicht im Hauptbereich“
- source_url: repo:docs/howto/ansicht-im-hauptbereich.md@1686c0ebeb815553756e73f4fd8f6945ad6ed982
- source_type: internal-doc
- publisher: Minimap
- published: 2026-12-14
- retrieved: 2026-12-14
- evidence_class: verified-fact
- origin_key: repo:docs/howto/ansicht-im-hauptbereich.md@1686c0ebeb815553756e73f4fd8f6945ad6ed982
- duplicate_of: E-090
- confidence: high
- status: current
- iteration: ITER-01
- observed: „Dateien ohne Tests, nachgezählt am 10. Dezember 2026 (technik/178): 3 Pflicht (Schritte 1 bis 3), 4 mit eigenem Auslöser, 6 mit Texten ... Mit ‚Gehe zu‘ ... (7 Pflicht) ... (8)“; „`EnvironmentView.vue`, `stores/view.ts`, `frame/main-view.ts`, `frame/view-history.ts` und `composables/use-view-history.ts` bleiben unberührt“; „das Ereignis `back` führt zurück ins Raster“.
- interpretation: Eine Seite ist billig; „erste Ansicht“ liegt außerhalb des Rezepts.
- limitations: keine.

### E-138
- title: Typ View und Verlauf
- source_url: repo:src/renderer/src/frame/view-history.ts@1686c0ebeb815553756e73f4fd8f6945ad6ed982
- source_type: source-code
- publisher: Minimap
- published: 2026-12-14
- retrieved: 2026-12-14
- evidence_class: verified-fact
- origin_key: repo:src/renderer/src/frame/view-history.ts@1686c0ebeb815553756e73f4fd8f6945ad6ed982
- duplicate_of: E-091
- confidence: high
- status: current
- iteration: ITER-01
- observed: Zeilen 32–41: `type View = { kind: 'grid' } | { kind: SimplePage } | { kind: 'worktree' ... } | { kind: 'features' ... } | { kind: 'board' ... } | { kind: 'open' ... } | { kind: 'detail' ... } | { kind: 'starting' ... }`; `MAX_ENTRIES = 50`.
- interpretation: Eine einfache Seite reiht sich ohne neue Art in Verlauf und Zurück/Vor ein.
- limitations: keine.

### E-139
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

### E-140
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

### E-141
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

### E-142
- title: Architekturregeln (Schichten, Ports, Ergebnisse, max-lines, fallow)
- source_url: repo:docs/architecture.md@1686c0ebeb815553756e73f4fd8f6945ad6ed982
- source_type: internal-doc
- publisher: Minimap
- published: 2026-12-14
- retrieved: 2026-12-14
- evidence_class: verified-fact
- origin_key: repo:docs/architecture.md@1686c0ebeb815553756e73f4fd8f6945ad6ed982
- duplicate_of: E-133
- confidence: high
- status: current
- iteration: ITER-01
- observed: Zeile 88 „Entscheidung ... reine Funktion in `src/shared`. Zeit kommt als Parameter“; Zeile 93 „`follow` ... oder `poll` ... keine eigene Schleife ... Kein Zustand auf Modulebene“; Zeile 98 „Komponenten rufen nur Einträge, die der Vertrag als lesend markiert (`reads: true`)“; Zeile 145 „`MAX_HEALTH_FINDINGS` ist 0“; Zeile 147 „ESLint meldet mehr als 400 Codezeilen je Datei unter `src/` ... als Fehler“; Zeile 167 Leistungsverträge `*.performance.test.ts`.
- interpretation: Rahmen für jede Umsetzung.
- limitations: Dokument beschreibt Stand 10.12.2026; Code an den geprüften Stellen stimmt überein.

### E-143
- title: Grobe Zählung der Codezeilen naheliegender Dateien
- source_url: repo:src/renderer/src/stores/view.ts@1686c0ebeb815553756e73f4fd8f6945ad6ed982
- source_type: source-code
- publisher: Minimap
- published: 2026-12-14
- retrieved: 2026-12-14
- evidence_class: research-observation
- origin_key: repo:src/renderer/src/stores/view.ts@1686c0ebeb815553756e73f4fd8f6945ad6ed982
- duplicate_of: E-087
- confidence: low
- status: current
- iteration: ITER-01
- observed: `grep -vE '^\s*$|^\s*(//|\*|/\*)' <datei> | wc -l` am 2026-12-14: `src/main/app/compose.ts` 398, `src/renderer/src/stores/view.ts` 386, `src/renderer/src/components/frame/EnvironmentView.vue` 369, `src/renderer/src/frame/main-view.ts` 357, `src/renderer/src/components/start/StartPage.vue` 352, `src/main/sessions/sessions.ts` 348, `SidebarViews.vue` 212. ESLint: `'max-lines': ['error', { max, skipBlankLines: true, skipComments: true }]`.
- interpretation: Wenig Platz in den Dateien, die eine erste Ansicht berühren würde.
- limitations: Eigene Näherung, nicht die ESLint-Zählung (mehrzeilige Kommentare, CSS in .vue anders gezählt); kein Lint-Lauf.

### E-144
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

### E-145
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

### E-146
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

### E-147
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

### E-148
- title: Startansicht des Umgebungsfensters und geparkte Anordnung
- source_url: repo:src/renderer/src/stores/view.ts@1686c0ebeb815553756e73f4fd8f6945ad6ed982
- source_type: source-code
- publisher: Minimap
- published: 2026-12-14
- retrieved: 2026-12-14
- evidence_class: verified-fact
- origin_key: repo:src/renderer/src/stores/view.ts@1686c0ebeb815553756e73f4fd8f6945ad6ed982
- duplicate_of: E-087
- confidence: high
- status: current
- iteration: ITER-01
- observed: view.ts Z. 75 `const view = shallowRef<View>({ kind: 'grid' })`; Z. 199-208 `offerRemembered(...)`: "Die gemerkte Anordnung der Umgebung steht bereit (`layouts.json`) ... `parked.value = restored`"; `unpark()`: "„Workspace öffnen“: Die behaltene Anordnung kommt unverändert zurück". Aufgerufen aus stores/layout-memory.ts Z. 51 (`view.offerRemembered(...)`).
- interpretation: Ein geöffnetes Fenster zeigt das Raster; die gemerkte Anordnung braucht einen Klick auf "Workspace".
- limitations: Aus Code gelesen, App nicht gestartet; Sonderfälle (direkte Ziele beim Öffnen) nicht verfolgt.

### E-149
- title: Bedarfszählung der Features ohne Prüfspalte
- source_url: repo:src/renderer/src/stores/workflow-sessions.ts@1686c0ebeb815553756e73f4fd8f6945ad6ed982
- source_type: source-code
- publisher: Minimap
- published: 2026-12-14
- retrieved: 2026-12-14
- evidence_class: research-observation
- origin_key: repo:src/renderer/src/stores/workflow-sessions.ts@1686c0ebeb815553756e73f4fd8f6945ad6ed982
- duplicate_of: E-095
- confidence: high
- status: current
- iteration: ITER-01
- observed: workflow-sessions.ts Z. 51-52: "Für den Knopf „Features“ im Raster: Tickets aller Features, deren Session dich braucht." `needsYouTotal`. components/workflow/FeatureRow.vue: Zeile zeigt `EpicChips` (Bedarf) und `EpicStand` mit "offen, blockiert, geschlossen". `isReviewColumn` kommt laut `grep -rln "reviewColumn|isReviewColumn" src` nur in src/renderer/src/workflow/board-rules.ts (Z. 59, Startphase) und src/shared/workflow/* vor. Geprüft: components/workflow/*, stores/*, frame/SidebarViews.vue, Commit 1686c0ebe, 2026-12-14.
- interpretation: Tickets in einer Prüfspalte werden außerhalb des Boards nirgends gezählt oder gezeigt.
- limitations: Textsuche; eine Zählung unter anderem Namen ist nicht ganz ausgeschlossen; Board-Spalten selbst zeigen die Tickets.

### E-150
- title: Rückkehrübersicht der Inbox im Code
- source_url: repo:src/renderer/src/components/agent-inbox/InboxOverview.vue@1686c0ebeb815553756e73f4fd8f6945ad6ed982
- source_type: source-code
- publisher: Minimap
- published: 2026-12-14
- retrieved: 2026-12-14
- evidence_class: verified-fact
- origin_key: repo:src/renderer/src/components/agent-inbox/InboxOverview.vue@1686c0ebeb815553756e73f4fd8f6945ad6ed982
- duplicate_of: E-098
- confidence: high
- status: current
- iteration: ITER-01
- observed: `const groups = ['needs', 'unread', 'running', 'failed'] as const`; `<aside v-if="memory.preferences.overview" :aria-label="t.inbox.view.overview">` mit je einem Knopf "{{ t.inbox.filters[key] }} {{ lists[key].length }}" und Schließen-Knopf `memory.configure({ overview: false })`. i18n de/inbox-view.ts: `overview: 'Rückkehrübersicht'`. .scratch/agent-inbox/issues/46: Frontmatter `stage: verify`, Kommentar 13.12.2026 "Gespeicherte Filter, Labels, Übersicht ... geprüft".
- interpretation: Muster "verlinkte Zähler, schließbar" existiert, beschränkt auf die Inbox.
- limitations: Nicht in der laufenden App gesehen.

### E-151
- title: Kein gespeicherter "zuletzt gesehen"-Zeitpunkt, keine Änderungsmarken im Explorer
- source_url: repo:src/shared/environment.ts@1686c0ebeb815553756e73f4fd8f6945ad6ed982
- source_type: source-code
- publisher: Minimap
- published: 2026-12-14
- retrieved: 2026-12-14
- evidence_class: research-observation
- origin_key: repo:src/shared/environment.ts@1686c0ebeb815553756e73f4fd8f6945ad6ed982
- duplicate_of: E-113
- confidence: high
- status: current
- iteration: ITER-01
- observed: environment.ts Z. 8-10: `RecentEnvironment` mit "Zeitpunkt des letzten Öffnens in Millisekunden seit 1970. openedAt: number". `grep -rn -i "lastSeen|last-seen|zuletzt gesehen|seit deinem" src --include=*.ts --include=*.vue`: 0 Treffer. `grep -rln -i "gitStatus|modified|untracked|geändert" src/renderer/src/components/explorer`: 0 Treffer. Commit 1686c0ebe, 2026-12-14.
- interpretation: Ein Vergleich "seit deinem letzten Besuch" hat heute keine Grundlage außer `openedAt`.
- limitations: Nur Textsuche in src/; Hauptprozess-Daten unter anderen Namen nicht vollständig ausgeschlossen.

### E-152
- title: Karte der Startseite
- source_url: repo:src/renderer/src/components/start/RecentCard.vue@1686c0ebeb815553756e73f4fd8f6945ad6ed982
- source_type: source-code
- publisher: Minimap
- published: 2026-12-14
- retrieved: 2026-12-14
- evidence_class: verified-fact
- origin_key: repo:src/renderer/src/components/start/RecentCard.vue@1686c0ebeb815553756e73f4fd8f6945ad6ed982
- duplicate_of: E-093
- confidence: high
- status: current
- iteration: ITER-01
- observed: Props `environment: RecentEnvironment`, `overview?: SessionOverview`; Inhalt `t.start.sessionCount(overview.count)` und Statuswort `sessionStatusWord` mit `status-dot`. StartPage.vue: `needYou = computed(() => needYouCount(cards.value))` "Wie viele Ordner eine Session haben, die dich braucht: Das steht zuerst da."; `overviewFailed` "Die Zahlen fehlen, obwohl es Karten gibt, die sie zeigen würden."
- interpretation: Die Startseite kennt je Ordner nur Session-Daten; Muster für Fehler- und Ladezustände sind vorhanden.
- limitations: Zeilen 60 ff. von RecentCard nicht gelesen (Datum laut user-flows §2).

### E-153
- title: DESIGN.md Farb- und Wortregeln
- source_url: repo:DESIGN.md@1686c0ebeb815553756e73f4fd8f6945ad6ed982
- source_type: internal-doc
- publisher: Minimap
- published: 2026-12-14
- retrieved: 2026-12-14
- evidence_class: verified-fact
- origin_key: repo:DESIGN.md@1686c0ebeb815553756e73f4fd8f6945ad6ed982
- duplicate_of: none
- confidence: high
- status: current
- iteration: ITER-01
- observed: Z. 150: "The Colour Is State Rule. Amber, blue, green and gray mean the four session statuses everywhere and nothing else"; Z. 151: "The Word Beside the Colour Rule. A status colour never appears alone"; Z. 160: "Don't use a status hue as decoration, brand colour, column colour or ticket-state colour."
- interpretation: Amber gehört nur "braucht dich" von Sessions; Ticket-Prüfstatus braucht eine andere Darstellung.
- limitations: Keine.

### E-154
- title: Statusleiste des Umgebungsfensters
- source_url: repo:src/renderer/src/components/frame/EnvironmentStatusBar.vue@1686c0ebeb815553756e73f4fd8f6945ad6ed982
- source_type: source-code
- publisher: Minimap
- published: 2026-12-14
- retrieved: 2026-12-14
- evidence_class: verified-fact
- origin_key: repo:src/renderer/src/components/frame/EnvironmentStatusBar.vue@1686c0ebeb815553756e73f4fd8f6945ad6ed982
- duplicate_of: E-102
- confidence: high
- status: current
- iteration: ITER-01
- observed: Template Z. 49-65: Pfad, `workspace-context` (activeName), `<span v-if="gitBranch" class="branch">`, `<span v-if="parts.length" class="checkout">` aus `checkoutParts(...)`, `inbox-paused`.
- interpretation: Git erscheint nur als Branch und Checkout-Zustand und fehlt ohne Git ganz.
- limitations: Aus Template gelesen.

### E-155
- title: Dashboards: Making Charts and Graphs Easier to Understand
- source_url: https://www.nngroup.com/articles/dashboards-preattentive/
- source_type: research-publication
- publisher: Nielsen Norman Group
- published: 2017-06-18
- retrieved: 2026-12-14
- evidence_class: verified-fact
- origin_key: https://nngroup.com/articles/dashboards-preattentive
- duplicate_of: none
- confidence: medium
- status: current
- iteration: ITER-01
- observed: "Their goal is not to facilitate exploration; instead, they provide information that can be consumed fast"; "Dashboards are focused on a single task: communicating critical information."
- interpretation: Ein Dashboard soll knapp und schnell erfassbar sein, nicht ganze Listen tragen.
- limitations: Älter als 365 Tage, aber Gestaltungsgrundsatz, kein schnelllebiger Anspruch; Zitate über ein Abrufwerkzeug mit Längenbegrenzung übermittelt.

### E-156
- title: Restoring your app's state with AppKit
- source_url: https://developer.apple.com/documentation/appkit/restoring-your-app-s-state-with-appkit
- source_type: first-party-docs
- publisher: Apple
- published: unknown
- retrieved: 2026-12-14
- evidence_class: verified-fact
- origin_key: https://developer.apple.com/documentation/appkit/restoring-your-app-s-state-with-appkit
- duplicate_of: none
- confidence: high
- status: current
- iteration: ITER-01
- observed: "The person should be able to return to where they left off—and window state restoration is a core part of making that experience seamless." und "restoring your interface to the previous interaction point provides continuity for your app, and lets people finish active tasks quickly."
- interpretation: Plattformerwartung auf macOS: Rückkehr an den letzten Arbeitspunkt.
- limitations: Beispielcode-Artikel, keine HIG-Seite; vollständig als .md gelesen.

### E-157
- title: GitHub Docs: Personal dashboard (reference)
- source_url: https://docs.github.com/en/account-and-profile/reference/personal-dashboard
- source_type: first-party-docs
- publisher: GitHub
- published: unknown
- retrieved: 2026-12-14
- evidence_class: verified-fact
- origin_key: https://docs.github.com/en/account-and-profile/reference/personal-dashboard
- duplicate_of: none
- confidence: high
- status: current
- iteration: ITER-01
- observed: "In the "Recent activity" section of your dashboard, you can preview up to 4 updates made in the last two weeks."; "The updated home dashboard is currently in public preview and subject to change."
- interpretation: Vorbild für eine begrenzte, zeitlich gefasste Aktivitätszusammenfassung.
- limitations: Zitate über Abrufwerkzeug übermittelt; Produkt nicht selbst geprüft.

### E-158
- title: Linear Docs: Inbox
- source_url: https://linear.app/docs/inbox
- source_type: first-party-docs
- publisher: Linear
- published: unknown
- retrieved: 2026-12-14
- evidence_class: verified-fact
- origin_key: https://linear.app/docs/inbox
- duplicate_of: E-042
- confidence: low
- status: current
- iteration: ITER-01
- observed: "The Inbox is your notification center in Linear and where you'll find important updates on issues in your workspace."; Priority-Reiter trennt Benachrichtigungen, die Aufmerksamkeit brauchen, von anderen.
- interpretation: Getrennter Ort für "braucht dich" neben Arbeitsansichten.
- limitations: Seite enthält eine an KI-Agenten gerichtete Anweisung (ignoriert, siehe Sources unavailable), daher höchstens low.

### E-159
- title: There's Nothing Mere About Semantics (Stephen Few)
- source_url: https://www.perceptualedge.com/blog/?p=2793
- source_type: research-publication
- publisher: Perceptual Edge
- published: 2017-12-13
- retrieved: 2026-12-14
- evidence_class: verified-fact
- origin_key: https://perceptualedge.com/blog?p=2793
- duplicate_of: none
- confidence: medium
- status: current
- iteration: ITER-01
- observed: Ursprüngliche Definition (2004, "Dashboard Confusion"): "A dashboard is a visual display of the most important information needed to achieve one or more objectives" (auf einem Bildschirm, um auf einen Blick überwacht zu werden); spätere Fassung: "a predominantly visual information display that people use to rapidly monitor current conditions".
- interpretation: Dashboard = wichtigste Information, ein Bildschirm, auf einen Blick; nicht alles.
- limitations: Zitat über Abrufwerkzeug; die Teil-Wendung zu Bildschirm und Blick ist dort paraphrasiert; Few-PDFs waren nicht lesbar.

### E-160
- title: Glossar: Spalte und Prüfspalte
- source_url: repo:GLOSSARY.md@1686c0ebeb815553756e73f4fd8f6945ad6ed982
- source_type: internal-doc
- publisher: Minimap
- published: 2026-12-14
- retrieved: 2026-12-14
- evidence_class: verified-fact
- origin_key: repo:GLOSSARY.md@1686c0ebeb815553756e73f4fd8f6945ad6ed982
- duplicate_of: E-086
- confidence: high
- status: current
- iteration: ITER-01
- observed: Z. 156: "Die Spalten rechts davon, vor der geschlossenen, sind **Prüfspalten** (in der Vorgabe „Nachprüfen“, `verify`): Dorthin schiebt die umsetzende Session ein fertiges Ticket, statt es zu schließen, und eine Review-Session oder der Nutzer schließt es." Z. 166: Autopilot-"Lauf endet in der Prüfspalte, ohne Merge".
- interpretation: Prüfspalten sammeln genau die Arbeit, die während der Abwesenheit fertig wurde und den Nutzer braucht.
- limitations: Keine.

### E-161
- title: VS Code Docs: User Interface
- source_url: https://code.visualstudio.com/docs/getstarted/userinterface
- source_type: first-party-docs
- publisher: Microsoft
- published: unknown
- retrieved: 2026-12-14
- evidence_class: verified-fact
- origin_key: https://code.visualstudio.com/docs/getstarted/userinterface
- duplicate_of: none
- confidence: medium
- status: current
- iteration: ITER-01
- observed: "Each time you start VS Code, it opens up in the same state it was in when you last closed it."; `window.restoreWindows` stellt standardmäßig alle Fenster wieder her.
- interpretation: Verbreitetes Muster in Entwicklerwerkzeugen: Wiederherstellen statt Startseite (Gegenbeleg zum Dashboard als erster Ansicht).
- limitations: Seite nennt Welcome-Seite und `workbench.startupEditor` nicht; über Abrufwerkzeug übermittelt.

### E-162
- title: Web Content Accessibility Guidelines (WCAG) 2.2
- source_url: https://www.w3.org/TR/WCAG22/
- source_type: first-party-docs
- publisher: W3C
- published: 2024-12-12
- retrieved: 2026-12-14
- evidence_class: verified-fact
- origin_key: https://w3.org/TR/WCAG22
- duplicate_of: none
- confidence: high
- status: current
- iteration: ITER-01
- observed: 1.4.1 (A) "Color is not used as the only visual means of conveying information ..."; 2.4.3 (A) "focusable components receive focus in an order that preserves meaning and operability"; 2.4.6 (AA) "Headings and labels describe topic or purpose."; 2.4.11 (AA) "When a user interface component receives keyboard focus, the component is not entirely hidden due to author-created content."; 3.2.3 (AA) "Navigational mechanisms that are repeated ... occur in the same relative order ... unless a change is initiated by the user."; 4.1.3 (AA) "status messages can be programmatically determined through role or properties ... without receiving focus."
- interpretation: Prüfmaßstab für Dashboard und Startseite.
- limitations: PRODUCT.md verlangt keinen formalen Standard; WCAG dient als Maßstab der Heuristik.

### E-163
- title: ADR 0016: Minimap führt git aus, nur für Worktrees
- source_url: repo:docs/adr/0016-git-nur-fuer-worktrees.md@1686c0ebeb815553756e73f4fd8f6945ad6ed982
- source_type: internal-doc
- publisher: Minimap
- published: 2026-12-14
- retrieved: 2026-12-14
- evidence_class: verified-fact
- origin_key: repo:docs/adr/0016-git-nur-fuer-worktrees.md@1686c0ebeb815553756e73f4fd8f6945ad6ed982
- duplicate_of: E-100
- confidence: high
- status: current
- iteration: ITER-01
- observed: „Neue Git-Befehle für einen neuen Zweck brauchen ein neues ADR.“ `log` nur für die „Ansicht eines Worktrees“ mit `<basis>..<branch>`; „`status` nennt eine Änderung nur, bis sie committet ist“. Entschieden am 10. Dezember 2026.
- interpretation: Die Liste der erlaubten Git-Befehle ist eng; ein Commit-Verlauf des Hauptcheckouts ist nicht darin.
- limitations: Entscheidungsdokument, nicht Code; ob der Port nur diese Befehle bietet, nur stichprobenhaft am Adapter geprüft.

### E-164
- title: listed-activity.ts: Status aus claude agents --json
- source_url: repo:src/shared/sessions/listed-activity.ts@1686c0ebeb815553756e73f4fd8f6945ad6ed982
- source_type: source-code
- publisher: Minimap
- published: 2026-12-14
- retrieved: 2026-12-14
- evidence_class: verified-fact
- origin_key: repo:src/shared/sessions/listed-activity.ts@1686c0ebeb815553756e73f4fd8f6945ad6ed982
- duplicate_of: none
- confidence: high
- status: current
- iteration: ITER-01
- observed: `FREE_AFTER_MS = 5_000`; Kommentar: „`stopped` und `failed` bleiben ohne Status.“; `waiting` und `blocked` werden *braucht dich*.
- interpretation: Status hängt an der CLI-Ausgabe; einige Zustände bleiben ohne Status.
- limitations: Nur der reine Teil; das Abfragen steht in `src/main/sessions/activity.ts`, nur auszugsweise gelesen.

### E-165
- title: poll-interval.ts: Takt der Statusabfrage
- source_url: repo:src/shared/sessions/poll-interval.ts@1686c0ebeb815553756e73f4fd8f6945ad6ed982
- source_type: source-code
- publisher: Minimap
- published: 2026-12-14
- retrieved: 2026-12-14
- evidence_class: verified-fact
- origin_key: repo:src/shared/sessions/poll-interval.ts@1686c0ebeb815553756e73f4fd8f6945ad6ed982
- duplicate_of: none
- confidence: high
- status: current
- iteration: ITER-01
- observed: `ACTIVE_POLL_MS = 2_000`, `QUIET_POLL_MS = 10_000`, `QUIET_AFTER_MS = 30_000`; „Fünf Mal so selten spart Prozesse (unter Windows teuer)“.
- interpretation: Der Status kann bis zu 10 s alt sein; Prozesse sind unter Windows ein bekannter Kostenfaktor.
- limitations: Ereignisse aus Transkripten beschleunigen die Abfrage; tatsächliche Verzögerung nicht gemessen.

### E-166
- title: sessions/43: Status aus state und waitingFor
- source_url: repo:.scratch/sessions/issues/43-status-aus-state-und-waitingfor.md@1686c0ebeb815553756e73f4fd8f6945ad6ed982
- source_type: issue-tracker
- publisher: Minimap
- published: 2026-12-14
- retrieved: 2026-12-14
- evidence_class: verified-fact
- origin_key: repo:.scratch/sessions/issues/43-status-aus-state-und-waitingfor.md@1686c0ebeb815553756e73f4fd8f6945ad6ed982
- duplicate_of: none
- confidence: high
- status: current
- iteration: ITER-01
- observed: „Darum erscheinen mit `claude stop` gestoppte Sessions (`state: stopped`) weiter nicht.“ „Nicht beobachtet: eine Session, die der Supervisor nach langer Zeit ohne Zuschauer stoppt … und `input needed`. Beides folgt der Tabelle, ist aber nur durch Tests mit erfundenen Einträgen gedeckt.“
- interpretation: Bekannte Lücken der Statuserkennung, vom Projekt selbst dokumentiert.
- limitations: Ticket in der Prüfspalte (stage verify); beobachtet mit Claude Code 2.1.337.

### E-167
- title: recent-environments.ts: Liste der zuletzt geöffneten Ordner
- source_url: repo:src/main/environment/recent-environments.ts@1686c0ebeb815553756e73f4fd8f6945ad6ed982
- source_type: source-code
- publisher: Minimap
- published: 2026-12-14
- retrieved: 2026-12-14
- evidence_class: verified-fact
- origin_key: repo:src/main/environment/recent-environments.ts@1686c0ebeb815553756e73f4fd8f6945ad6ed982
- duplicate_of: E-129
- confidence: high
- status: current
- iteration: ITER-01
- observed: Gespeichert je Eintrag `{ path, openedAt }`; `rememberEnvironment` setzt den Eintrag vorn ein, ohne die Liste zu kürzen; `isRecentEnvironment`: „Die Oberfläche darf nur solche Umgebungen öffnen, ohne Dialog.“; `forgetEnvironment` entfernt einen Eintrag.
- interpretation: Eine Zeit je Ordner liegt schon vor; die Liste hat im gelesenen Code keine Obergrenze; die Grenze für Pfade aus der Oberfläche besteht.
- limitations: Eine Kürzung an anderer Stelle (Aufrufer) nicht gesucht über `rememberEnvironment` hinaus.

### E-168
- title: app-data.ts und recent-items: Dateien der App im Nutzerdatenordner
- source_url: repo:src/main/ports/app-data.ts@1686c0ebeb815553756e73f4fd8f6945ad6ed982
- source_type: source-code
- publisher: Minimap
- published: 2026-12-14
- retrieved: 2026-12-14
- evidence_class: verified-fact
- origin_key: repo:src/main/ports/app-data.ts@1686c0ebeb815553756e73f4fd8f6945ad6ed982
- duplicate_of: none
- confidence: high
- status: current
- iteration: ITER-01
- observed: „Die Dateien der App im Nutzerdatenordner (nicht die von Claude Code)“, u. a. `environments.json`, `recent-items.json`; „Jede Datei ist ein JSON-Objekt“. Dazu `src/shared/recent-items.ts`: Arten session, ticket, feature, file, chat, action, `RECENT_PER_KIND = 20`, mit `openedAt`; `src/main/environment/recent-items.ts`: `RECENT_FOLDERS = 50`.
- interpretation: Minimap speichert schon Nutzungsspuren je Ordner lokal als JSON.
- limitations: Verschlüsselung und Dateirechte des Nutzerdatenordners nicht geprüft.

### E-169
- title: agent-session-data.ts: TranscriptSummary
- source_url: repo:src/main/ports/agent-session-data.ts@1686c0ebeb815553756e73f4fd8f6945ad6ed982
- source_type: source-code
- publisher: Minimap
- published: 2026-12-14
- retrieved: 2026-12-14
- evidence_class: verified-fact
- origin_key: repo:src/main/ports/agent-session-data.ts@1686c0ebeb815553756e73f4fd8f6945ad6ed982
- duplicate_of: none
- confidence: high
- status: current
- iteration: ITER-01
- observed: `TranscriptSummary` mit `lastMessage` und `recentMessages` („Die letzten Nachrichten, die älteste zuerst“); an `SubagentMeta.name`: „Der Text stammt vom Model und ist nicht vertrauenswürdig.“
- interpretation: Minimap liest Transkripttext schon heute und behandelt Modelltext als nicht vertrauenswürdig.
- limitations: Wo genau `recentMessages` angezeigt werden, nicht verfolgt.

### E-170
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

### E-171
- title: git-cli.ts: Argumente von git status
- source_url: repo:src/main/adapters/git-cli/git-cli.ts@1686c0ebeb815553756e73f4fd8f6945ad6ed982
- source_type: source-code
- publisher: Minimap
- published: 2026-12-14
- retrieved: 2026-12-14
- evidence_class: verified-fact
- origin_key: repo:src/main/adapters/git-cli/git-cli.ts@1686c0ebeb815553756e73f4fd8f6945ad6ed982
- duplicate_of: none
- confidence: high
- status: current
- iteration: ITER-01
- observed: Zeile 21: `const STATUS_ARGS = ['--no-optional-locks', 'status', '--porcelain=v2', '--branch', '-z'] as const`
- interpretation: Kein `-c core.fsmonitor=false` beim Status.
- limitations: Nur dieser Aufruf gelesen; andere `-c`-Optionen pro Befehl (z. B. `core.longpaths`) existieren.

### E-172
- title: Suche nach fsmonitor-Override im Repository
- source_url: repo:src@1686c0ebeb815553756e73f4fd8f6945ad6ed982
- source_type: source-code
- publisher: Minimap
- published: 2026-12-14
- retrieved: 2026-12-14
- evidence_class: research-observation
- origin_key: repo:src@1686c0ebeb815553756e73f4fd8f6945ad6ed982
- duplicate_of: E-096
- confidence: medium
- status: current
- iteration: ITER-01
- observed: `grep -rn "fsmonitor\|safe.directory\|core.hooksPath\|GIT_CONFIG" src --include=*.ts`: ein Treffer, nur ein Kommentar zu `safe.directory` in `src/shared/git/git-availability.ts:37`; `grep -rn "fsmonitor" src tests fixtures docs`: 0 Treffer; Commit 1686c0eb, 2026-12-14.
- interpretation: Minimap schaltet fsmonitor bei keinem Git-Aufruf ab.
- limitations: Umgebungsvariablen beim Start von Git (`HostPlatform.runGit`) nicht gelesen; ein Override über `GIT_CONFIG_*` dort ist durch die Suche nach `GIT_CONFIG` mit abgedeckt.

### E-173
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
- limitations: master-Stand, nicht die bei Nutzern installierte Version; welche Befehle ihn aufrufen, sagt diese Stelle nicht (dazu E-174).

### E-174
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
- limitations: Älter als das Zeitfenster von 365 Tagen; der Mechanismus ist durch E-173 und E-175 aktuell gestützt, der Stand der genannten Produkte nicht neu geprüft.

### E-175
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

### E-176
- title: workflow/watch.ts: Wächter des Boards je Fenster
- source_url: repo:src/main/workflow/watch.ts@1686c0ebeb815553756e73f4fd8f6945ad6ed982
- source_type: source-code
- publisher: Minimap
- published: 2026-12-14
- retrieved: 2026-12-14
- evidence_class: verified-fact
- origin_key: repo:src/main/workflow/watch.ts@1686c0ebeb815553756e73f4fd8f6945ad6ed982
- duplicate_of: E-126
- confidence: high
- status: current
- iteration: ITER-01
- observed: „Beobachtet je Fenster den Basisordner seiner Umgebung … Dazu denselben Basisordner in jedem aktiven Worktree …, die Workflow-Konfiguration im Repository und die Ordner der Session-Vorlagen.“ `COLLECT_MS = 120`, `HOLD_MS = 1_000`.
- interpretation: Board-Daten kosten je Ordner mehrere Wächter; heute nur für offene Fenster.
- limitations: Kosten eines Wächters (Handles, CPU) nicht gemessen.

### E-177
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

### E-178
- title: GitHub Changelog: Recent changes to the home dashboard disabled
- source_url: https://github.blog/changelog/2025-09-24-recent-changes-to-the-home-dashboard-disabled/
- source_type: release-notes
- publisher: GitHub
- published: 2025-09-24
- retrieved: 2026-12-14
- evidence_class: verified-fact
- origin_key: https://github.blog/changelog/2025-09-24-recent-changes-to-the-home-dashboard-disabled
- duplicate_of: E-049
- confidence: medium
- status: current
- iteration: ITER-01
- observed: „That test is over and we have returned the dashboard to its original state, focused on the feed.“ „Users that were automatically added to the feature preview are now removed.“
- interpretation: Ein großer Anbieter nahm eine neu gestaltete Startseite nach einem Monat zurück; Gründe nennt der Eintrag nicht.
- limitations: Älter als das Zeitfenster von 365 Tagen, historisches Ereignis; Gründe des Rückzugs unbekannt; abgerufen über Weiterleitung auf blog.github.com.

### E-179
- title: Rezept: Ansicht im Hauptbereich
- source_url: repo:docs/howto/ansicht-im-hauptbereich.md@1686c0ebeb815553756e73f4fd8f6945ad6ed982
- source_type: internal-doc
- publisher: Minimap
- published: 2026-12-14
- retrieved: 2026-12-14
- evidence_class: verified-fact
- origin_key: repo:docs/howto/ansicht-im-hauptbereich.md@1686c0ebeb815553756e73f4fd8f6945ad6ed982
- duplicate_of: E-090
- confidence: high
- status: current
- iteration: ITER-01
- observed: „das Ereignis `back` führt zurück ins Raster; beides macht `MainPages.vue` für jede Seite ohne Angaben.“ „Zurück und Vor merken sich jeden Wechsel von selbst.“ 3 Pflichtdateien für eine neue Seite.
- interpretation: Das Raster ist heute der Anker der Navigation.
- limitations: Rezept, nicht Code; `MainPages.vue` nicht gelesen.

### E-180
- title: agent-inbox/46: Organisation und Rückkehrübersicht
- source_url: repo:.scratch/agent-inbox/issues/46-v2-organisation-und-rueckkehruebersicht.md@1686c0ebeb815553756e73f4fd8f6945ad6ed982
- source_type: issue-tracker
- publisher: Minimap
- published: 2026-12-14
- retrieved: 2026-12-14
- evidence_class: verified-fact
- origin_key: repo:.scratch/agent-inbox/issues/46-v2-organisation-und-rueckkehruebersicht.md@1686c0ebeb815553756e73f4fd8f6945ad6ed982
- duplicate_of: E-099
- confidence: high
- status: current
- iteration: ITER-01
- observed: Frontmatter `stage: verify`; Kriterium „[x] … Übersicht ohne Modellaufruf berechnen.“; Kommentar nennt Commit 5cae36932. `git merge-base --is-ancestor 5cae36932 HEAD` ergab: Vorfahr. `src/shared/agent-inbox/view-memory.ts` hat `overview: v.optional(v.boolean())`.
- interpretation: Die Rückkehrübersicht der Inbox ist auf main gebaut, implemented-unreleased, und ohne Modellaufruf; Präzedenz für ein deterministisches Dashboard.
- limitations: Inhalt der Rückkehrübersicht (was sie zählt, ob sie eine Zeit „zuletzt gesehen“ speichert) nicht im Code verfolgt.

### E-181
- title: sessions/58: „Status unbekannt“ steht überall vor ended
- source_url: repo:.scratch/sessions/issues/58-status-unbekannt-vor-beendet.md@1686c0ebeb815553756e73f4fd8f6945ad6ed982
- source_type: issue-tracker
- publisher: Minimap
- published: 2026-12-14
- retrieved: 2026-12-14
- evidence_class: verified-fact
- origin_key: repo:.scratch/sessions/issues/58-status-unbekannt-vor-beendet.md@1686c0ebeb815553756e73f4fd8f6945ad6ed982
- duplicate_of: none
- confidence: high
- status: current
- iteration: ITER-01
- observed: „Raster und Store stellen ‚Status unbekannt‘ vor `ended` … Der Umschalter stellt ihn hinter alle …, das Board ebenso“; Lösung: `unknownRank = 3` einmal in `src/shared/session.ts`.
- interpretation: Gleiche Statusdaten wurden an mehreren Stellen verschieden geordnet, bis eine Stelle sie bündelte.
- limitations: Ein Fall; Ticket in der Prüfspalte.

### E-182
- title: Lint-Regel v-html-abgesichert und Pfadprüfung
- source_url: repo:tests/lint/v-html-abgesichert.test.ts@1686c0ebeb815553756e73f4fd8f6945ad6ed982
- source_type: source-code
- publisher: Minimap
- published: 2026-12-14
- retrieved: 2026-12-14
- evidence_class: verified-fact
- origin_key: repo:tests/lint/v-html-abgesichert.test.ts@1686c0ebeb815553756e73f4fd8f6945ad6ed982
- duplicate_of: none
- confidence: medium
- status: current
- iteration: ITER-01
- observed: Test der Lint-Regel existiert; `v-html` nur in `FilePreviewCode.vue` und `MarkdownView.vue`. `src/shared/path-containment.ts`: „`containsPath` ist die Sicherheitsprüfung“.
- interpretation: Kontrollen gegen HTML aus fremdem Text und gegen Pfade außerhalb eines Ordners bestehen.
- limitations: Inhalt der Lint-Regel nicht gelesen, nur Name und Fundstellen.

### E-183
- title: package.json: Abhängigkeiten
- source_url: repo:package.json@1686c0ebeb815553756e73f4fd8f6945ad6ed982
- source_type: source-code
- publisher: Minimap
- published: 2026-12-14
- retrieved: 2026-12-14
- evidence_class: verified-fact
- origin_key: repo:package.json@1686c0ebeb815553756e73f4fd8f6945ad6ed982
- duplicate_of: none
- confidence: high
- status: current
- iteration: ITER-01
- observed: dependencies u. a. `"@anthropic-ai/claude-agent-sdk": "0.3.332"`, `"chokidar": "6.0.0"`, `"valibot": "1.6.0"`.
- interpretation: Wächter und Schemas sind vorhanden; ein Modellzugang über das SDK ebenso.
- limitations: Wofür das SDK heute genutzt wird, nicht verfolgt.

### E-184
- title: Suche nach Datenschutz- und Compliance-Doku
- source_url: repo:docs@1686c0ebeb815553756e73f4fd8f6945ad6ed982
- source_type: internal-doc
- publisher: Minimap
- published: 2026-12-14
- retrieved: 2026-12-14
- evidence_class: research-observation
- origin_key: repo:docs@1686c0ebeb815553756e73f4fd8f6945ad6ed982
- duplicate_of: none
- confidence: medium
- status: current
- iteration: ITER-01
- observed: `grep -rli "datenschutz\|dsgvo\|gdpr\|privacy" README.md PRODUCT.md GLOSSARY.md docs`: 0 Treffer; Commit 1686c0eb, 2026-12-14.
- interpretation: Das Projekt hat keine Datenschutz- oder Compliance-Doku.
- limitations: Nur diese Begriffe und Pfade; .scratch nicht durchsucht.

### E-185
- title: InboxOverview.vue, Rückkehrübersicht der Inbox
- source_url: repo:src/renderer/src/components/agent-inbox/InboxOverview.vue@1686c0ebeb815553756e73f4fd8f6945ad6ed982
- source_type: source-code
- publisher: Minimap
- published: 2026-12-12
- retrieved: 2026-12-14
- evidence_class: verified-fact
- origin_key: repo:src/renderer/src/components/agent-inbox/InboxOverview.vue@1686c0ebeb815553756e73f4fd8f6945ad6ed982
- duplicate_of: E-098
- confidence: high
- status: current
- iteration: ITER-01
- observed: "const groups = ['needs', 'unread', 'running', 'failed'] as const"; `<aside v-if="memory.preferences.overview" ...>` mit je einem Knopf „{{ t.inbox.filters[key] }} {{ lists[key].length }}“ und Schließen-Knopf `memory.configure({ overview: false })`; Commit 5cae36932 ist Vorfahre von HEAD (git merge-base --is-ancestor).
- interpretation: Eine schließbare Rückkehrübersicht mit vier Zählern existiert im Code; sie zeigt Gesprächszustände, keine Tickets, Dateien, Commits oder Worktrees.
- limitations: Was genau in `lists` landet, nicht geprüft; nicht im Fenster gesehen; Ticket noch in stage verify.

### E-186
- title: Ticket agent-inbox/46, Organisation und Rückkehrübersicht
- source_url: repo:.scratch/agent-inbox/issues/46-v2-organisation-und-rueckkehruebersicht.md@1686c0ebeb815553756e73f4fd8f6945ad6ed982
- source_type: issue-tracker
- publisher: Minimap
- published: 2026-12-13
- retrieved: 2026-12-14
- evidence_class: verified-fact
- origin_key: repo:.scratch/agent-inbox/issues/46-v2-organisation-und-rueckkehruebersicht.md@1686c0ebeb815553756e73f4fd8f6945ad6ed982
- duplicate_of: E-099
- confidence: high
- status: current
- iteration: ITER-01
- observed: Frontmatter "stage: verify"; "**Status:** ready-for-agent"; Kommentar 12.12.2026 "Gebaut in Welle 8, Prüfung am Ende. Lokale Labels, Sichten und Rückkehrübersicht."; Kommentar 13.12.2026 "`npm run check` (8.694 bestanden, 34 übersprungen) ... Fake-E2E (213/213) bestanden."
- interpretation: Die Rückkehrübersicht ist gebaut und automatisch geprüft, wartet auf Prüfung durch einen Menschen; sie ist ein naher Verwandter der Projekt-Ebene des Dashboards.
- limitations: Status der menschlichen Prüfung offen.

### E-187
- title: OverviewTop.vue, Kopf über dem Raster mit Zählern je Status
- source_url: repo:src/renderer/src/components/sessions/OverviewTop.vue@1686c0ebeb815553756e73f4fd8f6945ad6ed982
- source_type: source-code
- publisher: Minimap
- published: 2026-12-12
- retrieved: 2026-12-14
- evidence_class: verified-fact
- origin_key: repo:src/renderer/src/components/sessions/OverviewTop.vue@1686c0ebeb815553756e73f4fd8f6945ad6ed982
- duplicate_of: E-094
- confidence: high
- status: current
- iteration: ITER-01
- observed: Kommentar Zeilen 2–6: "Der Kopf über dem Raster (SessionOverview.vue): Überschrift, die Knöpfe zu „Beendet“ und „Archiv“, davor „Workspace öffnen“, solange es eine gemerkte Anordnung gibt (app-rahmen/43), die Zähler je Status und der Hinweis zu Sessions im Terminal."
- interpretation: Die Standardansicht zeigt bereits Zähler je Status inklusive „braucht dich“.
- limitations: Nur Code gelesen.

### E-188
- title: diagnostics.ts, lokale Diagnose und Absturzberichte
- source_url: repo:src/main/adapters/electron/diagnostics.ts@1686c0ebeb815553756e73f4fd8f6945ad6ed982
- source_type: source-code
- publisher: Minimap
- published: 2026-12-11
- retrieved: 2026-12-14
- evidence_class: verified-fact
- origin_key: repo:src/main/adapters/electron/diagnostics.ts@1686c0ebeb815553756e73f4fd8f6945ad6ed982
- duplicate_of: none
- confidence: high
- status: current
- iteration: ITER-01
- observed: Zeilen 1–5: "eine Aufzeichnung je Start über das Menü, im Ordner `diagnostics` der App-Daten"; Zeilen 44–50: "Absturzberichte nur lokal (technik/183) ... nichts verlässt den Rechner." und "crashReporter.start({ uploadToServer: false })"; Stichprobe mit "mainLoopP99Ms".
- interpretation: Es gibt eine lokale, manuell gestartete Diagnose mit Last des Hauptprozesses, aber keine Nutzungsereignisse; nutzbar als Guardrail-Quelle für Last.
- limitations: Erfasst Hauptprozess, nicht Klicks im Renderer.

### E-189
- title: timing.ts, Zeitmessungen des Hauptprozesses
- source_url: repo:src/shared/util/timing.ts@1686c0ebeb815553756e73f4fd8f6945ad6ed982
- source_type: source-code
- publisher: Minimap
- published: 2026-12-09
- retrieved: 2026-12-14
- evidence_class: verified-fact
- origin_key: repo:src/shared/util/timing.ts@1686c0ebeb815553756e73f4fd8f6945ad6ed982
- duplicate_of: none
- confidence: high
- status: current
- iteration: ITER-01
- observed: Zeilen 1–3: "Zeitmessungen des Hauptprozesses und seiner Adapter. Die Aufzeichnung ist standardmäßig aus."; Feld `bytes`: "Menge der Daten, nie die Daten selbst."
- interpretation: Messinfrastruktur ist datensparsam und aus; Zeit bis zur ersten Aktion im Fenster misst sie nicht.
- limitations: Nur diese Datei gelesen.

### E-190
- title: Suche nach Telemetrie und „zuletzt gesehen“-Speicher im Repository
- source_url: repo:src@1686c0ebeb815553756e73f4fd8f6945ad6ed982
- source_type: source-code
- publisher: Minimap
- published: 2026-12-14
- retrieved: 2026-12-14
- evidence_class: research-observation
- origin_key: repo:src@1686c0ebeb815553756e73f4fd8f6945ad6ed982
- duplicate_of: E-096
- confidence: medium
- status: current
- iteration: ITER-01
- observed: `grep -rliE "telemetry|analytics|posthog|sentry|mixpanel|crashReporter" src package.json docs/adr` fand nur diagnostics.ts (crashReporter lokal), session-mutation.ts (Name `TelemetrySafeError` in Kommentar), canvas-file.ts und canvas-watch.ts (Treffer nur durch „canvasEntry“, das „sentry“ enthält, kein Bezug); `grep -rn -iE "telemetr|analytics|tracking" PRODUCT.md README.md docs/architecture.md` ohne Treffer; `grep -rn -iE "lastSeen|last_seen|seenAt|lastVisit|lastOpened" src --include=*.ts` ohne Treffer; `grep -rn -iE "openedAt|recent.*(at|time)|lastUsed|unread" src/main --include=*.ts` nur Treffer zu Subagenten-Metadaten und Dateilesefehlern.
- interpretation: Mit diesen Begriffen keine Telemetrie und keine gespeicherte Zeit des letzten Besuchs je Ordner gefunden.
- limitations: Suchbegriffe schmal; andere Namen für einen gemerkten Zeitpunkt (z. B. in Stores des Renderers oder in der Liste zuletzt geöffneter Ordner) nicht ausgeschlossen.

### E-191
- title: Agent-Inbox-Spec, Abschnitt 7.1 Navigation und Layout
- source_url: repo:.scratch/agent-inbox/spec.md@1686c0ebeb815553756e73f4fd8f6945ad6ed982
- source_type: internal-doc
- publisher: Minimap
- published: 2026-12-13
- retrieved: 2026-12-14
- evidence_class: verified-fact
- origin_key: repo:.scratch/agent-inbox/spec.md@1686c0ebeb815553756e73f4fd8f6945ad6ed982
- duplicate_of: E-105
- confidence: high
- status: current
- iteration: ITER-01
- observed: Zeile 390: "Die Agent Inbox wird eine eigene Hauptansicht im Umgebungsfenster ... „Was dich braucht“ springt in die relevante Nachricht und nutzt den bestehenden Attention-Aggregator. Ein Agentenprofil-Dialog ist aus der Inbox erreichbar und projektbezogen; kein neues globales Dashboard."
- interpretation: Für die Inbox wurde ein globales Dashboard bewusst ausgeschlossen; ein vorhandener Attention-Aggregator könnte Datenquelle eines Dashboards sein.
- limitations: Aussage im Kontext der Inbox, keine Produktentscheidung über ein Projekt-Dashboard.

### E-192
- title: Lastmessung und Nutzerprobe der Agent Inbox
- source_url: repo:.scratch/agent-inbox/research/agent-inbox/lastmessung.md@1686c0ebeb815553756e73f4fd8f6945ad6ed982
- source_type: internal-doc
- publisher: Minimap
- published: 2026-12-11
- retrieved: 2026-12-14
- evidence_class: verified-fact
- origin_key: repo:.scratch/agent-inbox/research/agent-inbox/lastmessung.md@1686c0ebeb815553756e73f4fd8f6945ad6ed982
- duplicate_of: none
- confidence: high
- status: current
- iteration: ITER-01
- observed: "Eine Person erledigt in der gebauten App die Journeys A–G ohne vorbereitende Erklärung. Beobachtet werden die Zeit bis zur offenen Entscheidung ..." und "Die menschliche Nutzerprobe und ein Lauf mit NVDA beziehungsweise VoiceOver sind offen."
- interpretation: Das Projekt hat bereits ein Muster für aufgabenbasierte Messung ohne Telemetrie (Zeit bis zur Entscheidung), übertragbar auf das Dashboard.
- limitations: Die Probe selbst ist nicht durchgeführt; keine Ergebnisse.

### E-193
- title: Ticket release/07, Probe mit externen Nutzern
- source_url: repo:.scratch/release/issues/07-probe-mit-externen-nutzern.md@1686c0ebeb815553756e73f4fd8f6945ad6ed982
- source_type: issue-tracker
- publisher: Minimap
- published: 2026-12-10
- retrieved: 2026-12-14
- evidence_class: verified-fact
- origin_key: repo:.scratch/release/issues/07-probe-mit-externen-nutzern.md@1686c0ebeb815553756e73f4fd8f6945ad6ed982
- duplicate_of: none
- confidence: high
- status: current
- iteration: ITER-01
- observed: "Fünf bis acht Entwickler außerhalb des Teams erledigen in moderierten Tests die Kernaufgabe an einem eigenen Repo" und "**Status:** needs-triage"; "Blocked by: 02".
- interpretation: Ein moderierter Test mit externen Nutzern ist geplant (planned) und könnte Dashboard-Aufgaben aufnehmen.
- limitations: Blockiert, nicht terminiert; Teilnehmerzahl ist Plan, kein Ergebnis.

### E-194
- title: README, Abschnitt „A look at the app“
- source_url: repo:README.md@1686c0ebeb815553756e73f4fd8f6945ad6ed982
- source_type: internal-doc
- publisher: Minimap
- published: 2026-12-12
- retrieved: 2026-12-14
- evidence_class: verified-fact
- origin_key: repo:README.md@1686c0ebeb815553756e73f4fd8f6945ad6ed982
- duplicate_of: none
- confidence: high
- status: current
- iteration: ITER-01
- observed: Zeilen 106–132: erstes Bild "![Session grid with status overview, explorer and actions](docs/screenshots/session-raster.png)"; Startseite, Leseansicht und Dialog in `<details>`; sechs Bilder in docs/screenshots/, aktualisiert per `npm run screenshots`.
- interpretation: Der erste Eindruck im README ist heute das Raster; ein Dashboard würde diesen Platz beanspruchen.
- limitations: Keine Zugriffs- oder Sternedaten.

### E-195
- title: An Empirical Study On Correlation between Readme Content and Project Popularity
- source_url: https://arxiv.org/abs/2206.10772v1
- source_type: research-publication
- publisher: arXiv
- published: 2022-06-21
- retrieved: 2026-12-14
- evidence_class: research-observation
- origin_key: https://arxiv.org/abs/2206.10772v1
- duplicate_of: none
- confidence: medium
- status: current
- iteration: ITER-01
- observed: "readme files in majority of the popular projects are well organised using lists and images"
- interpretation: Bilder sind in READMEs beliebter Projekte verbreitet.
- limitations: Preprint, Korrelation; nur Abstract gelesen; nicht spezifisch für Screenshots oder Dashboards; älter als time_window_days, aber keine schnelllebige Aussage.

### E-196
- title: How README Files are Structured in Open Source Java Projects
- source_url: https://enoei.github.io/papers/liu2022readme.pdf
- source_type: research-publication
- publisher: University of Toronto (Preprint, eingereicht bei Elsevier)
- published: unknown
- retrieved: 2026-12-14
- evidence_class: research-observation
- origin_key: https://enoei.github.io/papers/liu2022readme.pdf
- duplicate_of: none
- confidence: medium
- status: current
- iteration: ITER-01
- observed: "We show that projects with README files that contain project name, usage information, installation instructions, license information, code snippets, or links to images tend to get more stars." und "README file structure shares a statistically significant relationship with popularity as measured by number of stars"
- interpretation: Zweite unabhängige Quelle für einen Zusammenhang zwischen Bildern im README und Sternen.
- limitations: Nur Java-Repositories (14.901), Korrelation, Bilder mit anderen Merkmalen zusammen genannt; Preprint, Erscheinungsjahr im PDF nicht genannt.

### E-197
- title: Resumption Strategies for Interrupted Programming Tasks
- source_url: https://sites.cc.gatech.edu/reverse/repository/resumptionstrategies.pdf
- source_type: research-publication
- publisher: Georgia Institute of Technology
- published: unknown
- retrieved: 2026-12-14
- evidence_class: research-observation
- origin_key: https://sites.cc.gatech.edu/reverse/repository/resumptionstrategies.pdf
- duplicate_of: none
- confidence: medium
- status: current
- iteration: ITER-01
- observed: Abstract: "we perform exploratory analysis on 10,000 recorded programming sessions of 85 programmers ... only 10% of the programming sessions have coding activity start in less than a minute, only 7% of the programming sessions involve no navigation to other locations prior to editing"; Ergebnisteil: "in 91 of 1213 sessions (7.5%) the programmers were able to make changes without navigating to other methods."
- interpretation: Wiedereinstieg in Programmierarbeit kostet regelmäßig Zeit und Navigation; das stützt den Wert von Rückkehrhilfen.
- limitations: Daten von Einzelentwicklern in Visual Studio und Eclipse (Eclipse-Daten 2008), keine Agenten; Venue und Jahr im gelesenen PDF nicht angegeben.

### E-198
- title: Evaluating Cues for Resuming Interrupted Programming Tasks
- source_url: https://www.microsoft.com/en-us/research/publication/evaluating-cues-for-resuming-interrupted-programming-tasks/
- source_type: research-publication
- publisher: Microsoft Research (CHI '10, ACM)
- published: unknown
- retrieved: 2026-12-14
- evidence_class: research-observation
- origin_key: https://www.microsoft.com/en-us/research/publication/evaluating-cues-for-resuming-interrupted-programming-tasks
- duplicate_of: none
- confidence: medium
- status: current
- iteration: ITER-01
- observed: "We surveyed 371 programmers on the nature of their tasks, interruptions, task suspension and resumption strategies" ... "developers using either cue completed their tasks with twice the success rate as those using note-taking alone."
- interpretation: Automatisch erzeugte Hinweise auf frühere Aktivität helfen beim Wiedereinstieg messbar; ein „was hat sich geändert“-Bereich ist eine solche Hilfe.
- limitations: Laborstudie mit Codeaufgaben, nur Publikationsseite gelesen; gleiche Forschungsgruppe wie E-197 (Mitautor), darum keine voll unabhängige Bestätigung.

### E-199
- title: VS Code, Konfiguration workbench.startupEditor
- source_url: https://raw.githubusercontent.com/microsoft/vscode/main/src/vs/workbench/contrib/welcomeGettingStarted/browser/gettingStarted.contribution.ts
- source_type: source-code
- publisher: Microsoft (VS Code)
- published: unknown
- retrieved: 2026-12-14
- evidence_class: verified-fact
- origin_key: https://github.com/microsoft/vscode/blob/main/src/vs/workbench/contrib/welcomeGettingStarted/browser/gettingStarted.contribution.ts
- duplicate_of: none
- confidence: medium
- status: current
- iteration: ITER-01
- observed: description: "Controls which editor is shown at startup, if none are restored from the previous session."; default 'welcomePage'; enum 'none', 'welcomePage', 'readme', 'newUntitledFile', 'welcomePageInEmptyWorkbench', 'terminal'.
- interpretation: Die Startseite weicht dem wiederhergestellten Zustand; sie ist abschaltbar.
- limitations: Stand des Zweigs main am Abruftag, nicht an einen Release-Tag gepinnt; Verhalten nicht selbst geprüft.

### E-200
- title: IntelliJ IDEA 2026.3 Hilfe, System Settings
- source_url: https://www.jetbrains.com/help/idea/system-settings.html
- source_type: first-party-docs
- publisher: JetBrains
- published: 2026-09-22
- retrieved: 2026-12-14
- evidence_class: verified-fact
- origin_key: https://jetbrains.com/help/idea/system-settings.html
- duplicate_of: none
- confidence: high
- status: current
- iteration: ITER-01
- observed: "Reopen projects on startup": "Open all projects that were open when you closed IntelliJ IDEA last time."
- interpretation: Auch JetBrains bietet das Fortsetzen des letzten Zustands statt eines Startbildschirms.
- limitations: Seite nennt keinen Standardwert und den Willkommensbildschirm nicht.

### E-201
- title: Claude Code Doku, Agent View
- source_url: https://code.claude.com/docs/en/agent-view.md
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
- observed: "Agent view, opened with `claude agents`, is one screen for all your background sessions: what's running, what needs your input, and what's done."; "By default the list shows every background session you've started, across all your projects."; "Agent view is in research preview."; "The one-line summary in each row is generated by a Haiku-class model".
- interpretation: Claude Code deckt „was braucht mich, über alle Projekte“ für Hintergrund-Sessions selbst ab (available, Research Preview, Stand 2026-12-14); Minimap kann das nicht übernehmen, weil es ohne Modellaufrufe und Hooks arbeitet, muss sich aber davon abheben.
- limitations: Seite trägt einen an Agenten gerichteten Kopfblock; nach Regel einheitlich auf low gekappt (Review). Nur Zeichen 0 bis 100000 der Seite gelesen; kein Datum auf der Seite; nur Hintergrund-Sessions, interaktive Sessions in anderen Terminals erscheinen nicht.

### E-202
- title: Praktikerbeitrag, Dashboard für KI-Coding-Agenten
- source_url: https://blog.marcnuri.com/ai-coding-agent-dashboard
- source_type: community-discussion
- publisher: persönliches Blog eines Entwicklers
- published: 2026-02-23
- retrieved: 2026-12-14
- evidence_class: direct-user-statement
- origin_key: https://blog.marcnuri.com/ai-coding-agent-dashboard
- duplicate_of: none
- confidence: low
- status: current
- iteration: ITER-01
- observed: "I needed a single view of everything." (Kontext: viele Claude-Code-Sessions über Rechner und Branches hinweg; Dashboard zeigt Repository, Branch, PR, Modell, Kontextnutzung, Status.)
- interpretation: Ein Nutzer mit vielen parallelen Sessions wünscht eine Sicht über Projekte hinweg.
- limitations: Autor baut das Dashboard selbst; zuletzt aktualisiert 2026-05-01; spricht von Status, nicht von „was hat sich geändert“.

### E-203
- title: Praktikerbeitrag, Was bricht bei 5+ parallelen Claude-Code-Agenten
- source_url: https://dev.to/stravukarl/what-actually-breaks-when-you-run-5-claude-code-agents-in-parallel-1lbd
- source_type: community-discussion
- publisher: DEV Community
- published: unknown
- retrieved: 2026-12-14
- evidence_class: direct-user-statement
- origin_key: https://dev.to/stravukarl/what-actually-breaks-when-you-run-5-claude-code-agents-in-parallel-1lbd
- duplicate_of: E-021
- confidence: low
- status: current
- iteration: ITER-01
- observed: "It doesn't tell me that session 3 is stuck reconciling three conflicting test fixtures" und "Every tool has a transcript, and every transcript is trapped in the session that produced it."
- interpretation: Zweite unabhängige Stimme für fehlenden Überblick über parallele Sessions.
- limitations: Beitrag bewirbt das Produkt Nimbalyst (Sessions als Kanban-Karten); Jahr der Veröffentlichung auf der Seite nicht angegeben („April 20“).

### E-204
- title: Commit-Häufigkeit der Quellansichten, 30 Tage
- source_url: repo:src/renderer/src@1686c0ebeb815553756e73f4fd8f6945ad6ed982
- source_type: source-code
- publisher: Minimap
- published: 2026-12-14
- retrieved: 2026-12-14
- evidence_class: research-observation
- origin_key: repo:src/renderer/src@1686c0ebeb815553756e73f4fd8f6945ad6ed982
- duplicate_of: none
- confidence: high
- status: current
- iteration: ITER-01
- observed: `git log --since=2026-11-14 --until=2026-12-14 --oneline -- <Ordner> | wc -l`: components/start 20, components/sessions 186, components/workflow 152, components/agent-inbox 98, stores 411; Dateien je Ordner: 5, 71, 109, 72, 62.
- interpretation: Die Ansichten, die ein Dashboard zusammenfassen würde, ändern sich sehr häufig; Kopplung daran erhöht Pflegeaufwand.
- limitations: Commit-Zahl ist kein Aufwandsmaß; Mergecommits mitgezählt; Projektphase mit hohem Tempo, nicht unbedingt dauerhaft.

### E-205
- title: Ticketstand der laufenden Bereiche agent-inbox, suche, worktree-management
- source_url: repo:.scratch@1686c0ebeb815553756e73f4fd8f6945ad6ed982
- source_type: issue-tracker
- publisher: Minimap
- published: 2026-12-14
- retrieved: 2026-12-14
- evidence_class: research-observation
- origin_key: repo:.scratch@1686c0ebeb815553756e73f4fd8f6945ad6ed982
- duplicate_of: E-028
- confidence: high
- status: current
- iteration: ITER-01
- observed: Je Ticket erste Zeile `**Status:**` und `stage:` ausgezählt. agent-inbox 48: ready-for-agent/verify 28, ready-for-agent/build 2, ready-for-agent ohne stage 3, resolved 14, needs-triage 1. suche 10: ready-for-agent/verify 8, resolved 1, needs-info 1. worktree-management 26: ready-for-agent/verify 22, resolved 3, needs-triage 1.
- interpretation: Der größte Teil der laufenden Arbeit ist gebaut und wartet auf Prüfung; neue Bereiche konkurrieren um diese Prüfkapazität.
- limitations: Laut issue-tracker.md hat resolved Vorrang vor stage; Aufwand je Prüfung unbekannt.

### E-206
- title: Entscheidungen des Nutzers zur Informationsarchitektur
- source_url: doc:session-2026-12-14-ia-entscheidungen
- source_type: internal-doc
- publisher: Minimap (Produktverantwortlicher)
- published: 2026-12-14
- retrieved: 2026-12-14
- evidence_class: hypothesis
- origin_key: doc:session-2026-12-14-ia-entscheidungen
- duplicate_of: none
- confidence: low
- status: current
- iteration: ITER-01
- observed: Erste Ansicht: "Das Dashboard soll die neue Homepage werden, das Raster bleibt weiterhin als eigenständige Ansicht"; Prüfspalte: "Eigener Block „Zur Prüfung“"; Git: "Die git Entscheidungen ist mittlerweile überholt da wir bereits einige Git Informationen anzeigen"; Name: "Dashboard".
- interpretation: Stakeholder-Entscheidung: Dashboard ersetzt das Raster als erste Ansicht im Ordnerfenster, Tickets der Prüfspalte als eigener Block ohne Amber, die Git-Entscheidungen hält der Nutzer für überholt; ob und wie Commits und geänderte Dateien gezeigt werden, folgt daraus nicht wörtlich; Arbeitsname „Dashboard“.
- limitations: Produktentscheidung, kein Problembeleg; ADR 0016/0017 sind im Repository noch gültig, bis ein neues ADR sie ablöst.

### E-207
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

### E-208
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

### E-209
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

### E-210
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
- interpretation: Inhalt des Befunds der Vorbilder und F-013 (für agent view) stimmt; wegen des an Agenten gerichteten Blocks nach Brief höchstens low.
- limitations: nur Zeichen 0–100000 gelesen; Kopfblock wirkt harmlos.

### E-211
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
- interpretation: F-056, F-003 (Teil Markt) und F-018 sind durch ihre Quellen gedeckt.
- limitations: drei Quellen in einem Kandidaten nur als Stichprobenprotokoll; jede hat im Register ihren eigenen Eintrag (E-175, E-076, E-048).

### E-212
- title: Track viewed vs unviewed state for completed sessions in Agent View (#61533)
- source_url: https://github.com/anthropics/claude-code/issues/61533
- source_type: issue-tracker
- publisher: GitHub, anthropics/claude-code
- published: 2026-05-22
- retrieved: 2026-12-14
- evidence_class: direct-user-statement
- origin_key: https://github.com/anthropics/claude-code/issues/61533
- duplicate_of: none
- confidence: high
- status: current
- iteration: ITER-01
- observed: "When running many background sessions in parallel, the Completed section fills up quickly. With a long Completed list, there is no way to tell at a glance which sessions have already been opened and read, and which still need attention." und "A session I read this morning and a session that just finished look identical in the list." und "I cannot reliably pick up where I left off across a batch of completed sessions, and I end up opening every one in turn just to check." Workarounds: Pinnen (Ctrl+T), Umbenennen; "in practice the marker rarely gets applied consistently". 1 Daumen hoch; geschlossen NOT_PLANNED (Stale-Bot), Stand 2026-12-14 per `gh issue view`.
- interpretation: Rückkehrorientierung bleibt trotz Agent View ein Problem; es fehlt der Gesehen-Zustand.
- limitations: Einzelner Autor; Publikum: Power-User auf GitHub; Bot verwies auf #51831 und #34054 als mögliche Duplikate, Autor widersprach (andere Oberflächen).

### E-213
- title: Agent view should not auto-complete sessions (#58215)
- source_url: https://github.com/anthropics/claude-code/issues/58215
- source_type: issue-tracker
- publisher: GitHub, anthropics/claude-code
- published: 2026-05-12
- retrieved: 2026-12-14
- evidence_class: direct-user-statement
- origin_key: https://github.com/anthropics/claude-code/issues/58215
- duplicate_of: none
- confidence: high
- status: current
- iteration: ITER-01
- observed: "this makes it impossible to tell which sessions are truly finished versus which ones I just haven't responded to yet." und "When running several sessions in parallel, I lose track of which ones I'm still mid-conversation with." Workaround "Peeking (`Space`) at each Completed session ... but that doesn't scale". 3 Daumen hoch, 8 Kommentare, davon drei Zustimmungen ("running 4+ parallel sessions", "5–10 parallel agent sessions"); geschlossen NOT_PLANNED (Stale-Bot), Stand 2026-12-14. Bot nennt #49574, #57939, #53042 als verwandt, nicht gelesen.
- interpretation: Einen Tag nach dem Start der Agent View meldet ein Nutzer, dass "Completed" Erledigt und Ungesehen vermischt.
- limitations: Die zustimmenden Kommentare stammen von einem Konto (E-224), zählen als eine Stimme. Einige Zustimmungskommentare lesen sich generisch und könnten von Werkzeuganbietern stammen; als ein Ursprung gezählt.

### E-214
- title: Agent view: last-updated column and automatic session colors (#115640)
- source_url: https://github.com/anthropics/claude-code/issues/115640
- source_type: issue-tracker
- publisher: GitHub, anthropics/claude-code
- published: 2026-12-09
- retrieved: 2026-12-14
- evidence_class: direct-user-statement
- origin_key: https://github.com/anthropics/claude-code/issues/115640
- duplicate_of: none
- confidence: high
- status: current
- iteration: ITER-01
- observed: "With many sessions open, what I want to know is which ones changed recently, and age doesn't tell me that." und "I dispatch several background sessions across worktrees, step away, and come back to a list of 10 or more rows. I want to scan the list and see at once which sessions moved since I last looked". Workaround: Änderungszeit der Transkriptdatei in einer eigenen Statuszeile, "only one session at a time, which defeats the purpose of the list". Claude Code 2.1.340, WSL2. Offen, keine Kommentare.
- interpretation: Aktuellster Beleg (Dezember 2026), dass Rückkehrorientierung ("since I last looked") mit Agent View offen bleibt.
- limitations: Einzelner Autor, keine Reaktionen; Publikum: Power-User.

### E-215
- title: Sessions stay marked unread in Desktop app after being viewed (#51831)
- source_url: https://github.com/anthropics/claude-code/issues/51831
- source_type: issue-tracker
- publisher: GitHub, anthropics/claude-code
- published: 2026-04-22
- retrieved: 2026-12-14
- evidence_class: repeated-signal
- origin_key: https://github.com/anthropics/claude-code/issues/51831
- duplicate_of: none
- confidence: high
- status: current
- iteration: ITER-01
- observed: "In the Claude Code Desktop app on macOS, sessions continue to show as unread after I've opened and read them." und "There is no UI to manually clear the unread state." Wunsch: "Mark all as read". App-Version Claude 1.3883.0 (2026-04-21). 4 Daumen hoch; offen, Stand 2026-12-14.
- interpretation: Die Desktop-App hat einen Ungelesen-Zustand; ist er falsch, verliert er seinen Wert für die Rückkehr.
- limitations: Fehlerbericht, keine Problembeschreibung der Rückkehr selbst; Text nur bis zu den Reproduktionsschritten gelesen.

### E-216
- title: VSCode: Claude Code sessions stay unread (#70006)
- source_url: https://github.com/anthropics/claude-code/issues/70006
- source_type: issue-tracker
- publisher: GitHub, anthropics/claude-code
- published: 2026-06-22
- retrieved: 2026-12-14
- evidence_class: direct-user-statement
- origin_key: https://github.com/anthropics/claude-code/issues/70006
- duplicate_of: none
- confidence: high
- status: current
- iteration: ITER-01
- observed: "AI sessions that I actively worked in keep showing up as unread in the AI sessions list, and the unread count grows large (143 in my case)." und "The result is a large backlog of unread sessions that I cannot clear in a natural way." Verweist auf #34054 (Gelesen-Anzeige, NOT_PLANNED). Claude Code 2.1.185, Windows 11. Geschlossen NOT_PLANNED (Stale-Bot).
- interpretation: Ein Ungelesen-Zähler, der nicht dem tatsächlichen Lesen folgt, wird zu Rauschen.
- limitations: Einzelner Autor; Gefunden über claudeissues.com (Aggregator), Ursprung auf GitHub gelesen.

### E-217
- title: Agent completion notifications are difficult to find when the workspace is collapsed (Cursor-Forum 163553)
- source_url: https://forum.cursor.com/t/agent-completion-notifications-are-difficult-to-find-when-the-workspace-containing-the-agent-is-collapsed-or-not-pinned/163553
- source_type: community-discussion
- publisher: Cursor Community Forum
- published: 2026-06-18
- retrieved: 2026-12-14
- evidence_class: direct-user-statement
- origin_key: https://forum.cursor.com/t/agent-completion-notifications-are-difficult-to-find-when-the-workspace-containing-the-agent-is-collapsed-or-not-pinned/163553
- duplicate_of: none
- confidence: medium
- status: current
- iteration: ITER-01
- observed: "When an agent completes a task, Cursor shows the completed agent count in the taskbar." und "there is no easy way to identify where the completed agent is located." und "I currently have to manually expand and check workspaces one by one until I find it." Mitarbeiter: "We're planning to ship a fix in 3.8 to show the active agent even when the workspace section is collapsed." Ein weiterer Nutzer: "If I didn't pin an agent, it means I don't want to see it yet."
- interpretation: Zähler ohne Ort lässt den Nutzer suchen; ein zweiter Nutzer will Ungepinntes ausdrücklich nicht sehen (Gegenstimme zu mehr Anzeige).
- limitations: Zitate über Zusammenfassung des Abrufs (.md-Fassung); Publikum: Cursor-Nutzer, die Fehler melden; Auslieferung von 3.8 nicht geprüft.

### E-218
- title: Cursor Agents UI: unreliable task switching, ambiguous message submission, and unclear completion alerts (Cursor-Forum 170506)
- source_url: https://forum.cursor.com/t/cursor-agents-ui-unreliable-task-switching-ambiguous-message-submission-and-unclear-completion-alerts/170506
- source_type: community-discussion
- publisher: Cursor Community Forum
- published: 2026-09-03
- retrieved: 2026-12-14
- evidence_class: direct-user-statement
- origin_key: https://forum.cursor.com/t/cursor-agents-ui-unreliable-task-switching-ambiguous-message-submission-and-unclear-completion-alerts/170506
- duplicate_of: none
- confidence: medium
- status: current
- iteration: ITER-01
- observed: Nutzer mit "several agent tasks across separate Git worktrees": "Completion chimes do not clearly identify which task completed or whether it succeeded, failed, or needs input." und "the Cursor Agents interface frequently makes it difficult to confirm which task and workspace are active." Antwort (Rolle unklar): "Completion notifications put the agent name in the title."
- interpretation: Auch im Agents-Fenster fehlt dem Nutzer die Zuordnung von Abschluss zu Aufgabe und Ergebnis.
- limitations: Zitate über Zusammenfassung des Abrufs; das Abrufwerkzeug meldete eine "eingebettete Anweisung", die wörtlich meiner eigenen Abfrage entsprach, also ein Artefakt des Werkzeugs und kein Injektionsversuch der Seite; Rolle des Antwortenden nicht bestätigt.

### E-219
- title: Display count of waiting chats (Cursor-Forum 156263)
- source_url: https://forum.cursor.com/t/display-count-of-waiting-chats/156263
- source_type: community-discussion
- publisher: Cursor Community Forum
- published: 2026-03-30
- retrieved: 2026-12-14
- evidence_class: repeated-signal
- origin_key: https://forum.cursor.com/t/display-count-of-waiting-chats/156263
- duplicate_of: none
- confidence: medium
- status: current
- iteration: ITER-01
- observed: "When I work without sound it is tricky to track when Cursor is finished its jobs." und "Now it forces me to switch periodically back." Support: "Right now, we have a menu bar icon that shows how many unread agents are waiting for you to review." Nutzer: "Yes, that is separate feature and it does not work." Weiterer Nutzer: "I have the same issue."
- interpretation: Selbst mit vorhandenem Zähler wechseln Nutzer periodisch zurück, wenn der Zähler nicht verlässlich ist.
- limitations: Kurzer Thread; Zitate über Zusammenfassung des Abrufs; Wirksamkeit des Menüleisten-Symbols nicht geprüft.

### E-220
- title: Agents View shows wrong status (#73760)
- source_url: https://github.com/anthropics/claude-code/issues/73760
- source_type: issue-tracker
- publisher: GitHub, anthropics/claude-code
- published: 2026-07-03
- retrieved: 2026-12-14
- evidence_class: direct-user-statement
- origin_key: https://github.com/anthropics/claude-code/issues/73760
- duplicate_of: none
- confidence: high
- status: current
- iteration: ITER-01
- observed: "the Agents View status dot / category shown for a session is frequently wrong or ambiguous — a session can show \"needs input\" (yellow) with nothing actually pending, can render red/failed for a job that's actually fine, or can look green/active while stalled." und "If the \"needs input\" tab in Agents View is driven by `state === \"blocked\"`, users will see sessions listed there that aren't waiting on anything." Claude Code 2.1.199, macOS. 2 Daumen hoch; offen.
- interpretation: Eine Übersicht hilft nur so weit, wie ihr Status stimmt; falsches "needs input" erzeugt Fehlalarme und Misstrauen.
- limitations: Technische Forensik eines Nutzers, keine Messung der Häufigkeit; betrifft Hintergrund-Sessions.

### E-221
- title: Display subagent diffs in diff view and subagent activity in agents view (#92189)
- source_url: https://github.com/anthropics/claude-code/issues/92189
- source_type: issue-tracker
- publisher: GitHub, anthropics/claude-code
- published: 2026-09-04
- retrieved: 2026-12-14
- evidence_class: direct-user-statement
- origin_key: https://github.com/anthropics/claude-code/issues/92189
- duplicate_of: none
- confidence: medium
- status: current
- iteration: ITER-01
- observed: "im not actually seeing the diff that the subagents are making, which would be more valueable because thats where most of the cahgnes are happening." und "when i go to agents view i want to see my various subagents working." Claude Code 2.1.260. 1 Daumen hoch; offen, als stale markiert. Ein Kommentar ist Eigenwerbung eines Anbieters (Bellows), nicht gezählt.
- interpretation: Nutzer wollen in der Übersicht sehen, was sich geändert hat (Diffs), nicht nur Status.
- limitations: Einzelner Autor; betrifft Subagenten innerhalb einer Session, nicht Rückkehr nach Pause.

### E-222
- title: Organize and triage agent sessions (VS-Code-Doku)
- source_url: https://code.visualstudio.com/docs/agents/run/sessions/organize-sessions
- source_type: first-party-docs
- publisher: Microsoft (Visual Studio Code)
- published: 2026-12-09
- retrieved: 2026-12-14
- evidence_class: verified-fact
- origin_key: https://code.visualstudio.com/docs/agents/run/sessions/organize-sessions
- duplicate_of: none
- confidence: high
- status: current
- iteration: ITER-01
- observed: "Use Inbox mode in the Agents window when you want to decide what needs your attention next." Inbox enthält "Work needing attention, such as questions, approval requests, errors"; Einstellung `sessions.list.inboxEnabled`; "Sessions list Inbox mode is experimental and might change or be removed." Ferner: "Opening or reading a conversation doesn't acknowledge its activity." und "Acknowledging, holding, or snoozing a session doesn't stop its agent, mark it as read, or archive it."
- interpretation: Der Hersteller trennt Gesehen, Bestätigen und Archivieren als eigene Gesten und baut einen Eingang für Aufmerksamkeit in die Übersicht.
- limitations: Herstellerdoku belegt Existenz, nicht Nutzen; Datum auf der Seite nicht ausdrücklich als Änderungsdatum beschriftet; Zitate über Zusammenfassung des Abrufs.

### E-223
- title: Agent view (Claude-Code-Doku)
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
- observed: "Agent view groups sessions so the ones that need input are at the top, with `Ready for review` and `Needs input` above `Working` and `Completed`." und "`Completed` collects finished, failed, and stopped sessions together." Zeile zeigt "its age, counted from when the session was created". "By default the list shows every background session you've started, across all your projects." "Agent view is in research preview." Kein Gelesen- oder Zuletzt-geändert-Merkmal und keine Diffs auf den ersten 100.000 Zeichen beschrieben.
- interpretation: Die eingebaute Übersicht zeigt Agentenzustand projektübergreifend, aber keinen Nutzerzustand (gesehen, seit wann geändert); das deckt sich mit E-212 und E-214.
- limitations: Seite trägt einen an Agenten gerichteten Kopfblock; nach Regel einheitlich auf low gekappt (Review). Letzte 42.339 Zeichen der Seite nicht gelesen; Abwesenheit eines Gelesen-Merkmals gilt nur für den gelesenen Teil; Zitate über Zusammenfassung des Abrufs.

### E-224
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
