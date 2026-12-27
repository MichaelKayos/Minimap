---
id: worktree-ansicht-redesign-evidence
type: evidence-register
title: "Evidence register: Redesign der Worktree-Ansicht"
status: current
iteration: ITER-01
---

# Evidence register: Redesign der Worktree-Ansicht

### E-001
- title: Auftrag des Product Owners zum Redesign
- source_url: doc:conversation-2026-12-14-auftrag
- source_type: internal-doc
- publisher: Minimap
- published: 2026-12-14
- retrieved: 2026-12-14
- evidence_class: hypothesis
- origin_key: doc:conversation-2026-12-14-auftrag
- duplicate_of: none
- confidence: medium
- status: current
- iteration: ITER-01
- observed: "ich möchte nun an der worktree ansicht arbeiten und die view grundsätzlich redesignen ... eine solide informations architektur aufbauen"
- interpretation: Der PO sieht die Informationsarchitektur der Ansicht als Problem; Lösungsrichtung Redesign.
- limitations: Stakeholder-Aussage, kein Nutzerbeleg; nennt keine Situation.

### E-002
- title: Antworten des Product Owners auf drei Rückfragen
- source_url: doc:conversation-2026-12-14-rueckfragen
- source_type: internal-doc
- publisher: Minimap
- published: 2026-12-14
- retrieved: 2026-12-14
- evidence_class: hypothesis
- origin_key: doc:conversation-2026-12-14-rueckfragen
- duplicate_of: none
- confidence: medium
- status: current
- iteration: ITER-01
- observed: "Zu viel, keine Ordnung"; "Nächster Schritt unklar"; "Hauptordner passt nicht"; Zweck "Arbeit prüfen" und "Lebenszyklus steuern"; Umfang "Ansicht + Reiter"
- interpretation: Drei Schmerzpunkte, zwei Hauptzwecke und der Umfang aus Sicht des PO, der die App täglich nutzt.
- limitations: Ausgewählt aus vorgegebenen Optionen des Leads; Formulierung damit vorgeprägt; keine Situation oder Häufigkeit genannt.

### E-003
- title: Spec Worktree Management, Entscheidung Q28 (Worktree-Ansicht)
- source_url: repo:.scratch/worktree-management/spec.md@abb81a62a
- source_type: internal-doc
- publisher: Minimap
- published: 2026-12-11
- retrieved: 2026-12-14
- evidence_class: verified-fact
- origin_key: repo:.scratch/worktree-management/spec.md@abb81a62a
- duplicate_of: none
- confidence: high
- status: current
- iteration: ITER-01
- observed: "Ein Klick auf einen Worktree im Reiter öffnet in der Arbeitsfläche eine Ansicht wie „Alle Sessions“, nur mit seinen Sessions. Kopf: Name, darunter Zustand · Besitzer · Branch ← Basis, die Zähler der Status. Aktionen dort: „Zusammenführen …“, „Im Explorer öffnen“, „Im Terminal öffnen“ und, wenn angeboten, „Aufräumen“." Dazu Q29 (Hauptordner), Q35 (Commits, Dateien, offene Änderungen unter dem Raster), Q11/Q30-Q32 (Reiter, Menü).
- interpretation: Die heutige Ansicht ist als gefiltertes Session-Raster entworfen; Git-Inhalte kamen mit Q35 unter das Raster hinzu.
- limitations: Beschreibt die Absicht, nicht das Erleben.

### E-004
- title: SessionOverview.vue: Ansicht eines Worktrees ist das gefilterte Raster
- source_url: repo:src/renderer/src/components/sessions/SessionOverview.vue@abb81a62a
- source_type: source-code
- publisher: Minimap
- published: 2026-12-12
- retrieved: 2026-12-14
- evidence_class: verified-fact
- origin_key: repo:src/renderer/src/components/sessions/SessionOverview.vue@abb81a62a
- duplicate_of: none
- confidence: high
- status: current
- iteration: ITER-01
- observed: "In der Ansicht eines Worktrees oder des Hauptordners zeigt dasselbe Raster nur deren Sessions"; "In der Ansicht eines Worktrees bleiben die Kacheln der anderen nur unsichtbar, samt Terminal."
- interpretation: Die Ansicht ist kein eigenes Objekt, sondern ein Modus des Session-Rasters; andere Kacheln bleiben mit Terminal gemountet.
- limitations: Stand main abb81a62a.

### E-005
- title: WorktreeDetails.vue: Commits, geänderte Dateien, offene Änderungen unter dem Raster
- source_url: repo:src/renderer/src/components/sessions/WorktreeDetails.vue@abb81a62a
- source_type: source-code
- publisher: Minimap
- published: 2026-12-11
- retrieved: 2026-12-14
- evidence_class: verified-fact
- origin_key: repo:src/renderer/src/components/sessions/WorktreeDetails.vue@abb81a62a
- duplicate_of: none
- confidence: high
- status: current
- iteration: ITER-01
- observed: Reihenfolge im Template: WorktreeCommitList (nur mit Basis), WorktreeFileList "files" (nur mit Basis), WorktreeFileList "uncommitted" (nicht bei fehlt); "Beim Hauptordner (Q29) nur die offenen Änderungen: Er hat keine Basis."
- interpretation: Der Hauptordner zeigt dieselbe Ansicht mit fehlenden Teilen, was den Eindruck eines Sonderfalls stützt.
- limitations: Stand main abb81a62a.

### E-006
- title: WorktreeFacts.vue und WorktreeMeta.vue: zwei Zeilen Kopf
- source_url: repo:src/renderer/src/components/sessions/WorktreeFacts.vue@abb81a62a
- source_type: source-code
- publisher: Minimap
- published: 2026-12-11
- retrieved: 2026-12-14
- evidence_class: verified-fact
- origin_key: repo:src/renderer/src/components/sessions/WorktreeFacts.vue@abb81a62a
- duplicate_of: none
- confidence: high
- status: current
- iteration: ITER-01
- observed: Zeile 1 (WorktreeMeta): "Zustand · Besitzer · Branch ← Basis"; Zeile 2 (WorktreeFacts): Commit · Zeit des neuesten Commits · "n Commits zurück" · "gesperrt" · Ordner mit "Pfad kopieren".
- interpretation: Der Kopf trägt bis zu zwei Faktenzeilen plus Statuszähler und Aktionen, ohne Rangfolge zwischen ihnen.
- limitations: Stand main abb81a62a.

### E-007
- title: Ticket worktree-management/16, stage verify
- source_url: repo:.scratch/worktree-management/issues/16-worktree-ansicht-details.md@abb81a62a
- source_type: issue-tracker
- publisher: Minimap
- published: 2026-12-11
- retrieved: 2026-12-14
- evidence_class: verified-fact
- origin_key: repo:.scratch/worktree-management/issues/16-worktree-ansicht-details.md@abb81a62a
- duplicate_of: none
- confidence: high
- status: current
- iteration: ITER-01
- observed: "stage: verify"; Abnahmekriterien alle abgehakt; "Unter dem Raster, vor „n beendet“: „Commits“ ... „Geänderte Dateien“ ... und „Offene Änderungen“"
- interpretation: Details der Ansicht gebaut, in der Prüfspalte, nicht abgenommen.
- limitations: Status im Repo, kein Release.

### E-008
- title: Ticket worktree-management/09, stage verify
- source_url: repo:.scratch/worktree-management/issues/09-reiter-worktrees.md@abb81a62a
- source_type: issue-tracker
- publisher: Minimap
- published: 2026-12-11
- retrieved: 2026-12-14
- evidence_class: verified-fact
- origin_key: repo:.scratch/worktree-management/issues/09-reiter-worktrees.md@abb81a62a
- duplicate_of: none
- confidence: high
- status: current
- iteration: ITER-01
- observed: "stage: verify"; Kommentar 2026-12-10: "Gebaut, geprüft und in die Prüfspalte."
- interpretation: Reiter und Ansicht gebaut, in der Prüfspalte.
- limitations: Status im Repo, kein Release.

### E-009
- title: Keine Release-Tags im Repository
- source_url: repo:.git/refs/tags@abb81a62a
- source_type: source-code
- publisher: Minimap
- published: 2026-12-14
- retrieved: 2026-12-14
- evidence_class: verified-fact
- origin_key: repo:.git/refs/tags@abb81a62a
- duplicate_of: none
- confidence: high
- status: current
- iteration: ITER-01
- observed: git tag liefert keine Tags; Ansicht eingeführt in 30a4e1a61 (09) und d9447363d (16) auf main.
- interpretation: Ansicht und Reiter sind implemented-unreleased.
- limitations: Release-Notizen außerhalb des Repos nicht geprüft.

### E-010
- title: Recherche Seitenleiste UX (2026-12-10)
- source_url: repo:.scratch/worktree-management/research/seitenleiste-ux-2026-12-10.md@abb81a62a
- source_type: internal-doc
- publisher: Minimap
- published: 2026-12-10
- retrieved: 2026-12-14
- evidence_class: research-observation
- origin_key: repo:.scratch/worktree-management/research/seitenleiste-ux-2026-12-10.md@abb81a62a
- duplicate_of: none
- confidence: medium
- status: current
- iteration: ITER-01
- observed: Grundlage von Runde 3 des Reiters: je Worktree Name, Zustand · Besitzer, Branch ← Basis, höchstens zwei Sessions, neueste zuerst, zusammengeführte unten.
- interpretation: Frühere Recherche zum Reiter; Ausgangspunkt für die IA der Liste.
- limitations: Interne Zusammenfassung; Quellen darin einzeln zu prüfen.

### E-011
- title: PRODUCT.md: Grundsätze ruhig, Status als Wort, kein Git-Interface
- source_url: repo:PRODUCT.md@abb81a62a
- source_type: internal-doc
- publisher: Minimap
- published: 2026-12-12
- retrieved: 2026-12-14
- evidence_class: verified-fact
- origin_key: repo:PRODUCT.md@abb81a62a
- duplicate_of: none
- confidence: high
- status: current
- iteration: ITER-01
- observed: "Status is always also a word, never color alone. Notices appear in the window"; "no Git interface (Minimap runs git only to create, inspect and clean up worktrees ...)"; "Success means a developer sees at once what needs them"
- interpretation: Rahmen für jede neue IA: keine Git-Oberfläche, ruhig, Status als Wort, Zuerst-was-dich-braucht.
- limitations: Produktabsicht, kein Nutzerbeleg.

### E-012
- title: Conductor Docs: Workflow
- source_url: https://www.conductor.build/docs/workflow
- source_type: first-party-docs
- publisher: Conductor
- published: unknown
- retrieved: 2026-12-14
- evidence_class: verified-fact
- origin_key: https://conductor.build/docs/concepts/workflow
- duplicate_of: E-045
- confidence: medium
- status: current
- iteration: ITER-01
- observed: Schritte in dieser Reihenfolge: „Use the terminal, Run button, or Spotlight testing to verify the workspace before it becomes a pull request.“; „Open the Diff Viewer with Command + Shift + D.“; Checks-Reiter „inspect git status, CI, deployments, comments, and todos before you merge.“; „Merge when the PR is approved, checks are green, comments are resolved, and todos are complete.“; „Archive finished workspaces so your sidebar stays focused.“
- interpretation: Ein Hersteller modelliert den Lebenszyklus als Folge Verifizieren → Review → Checks → PR → Merge → Archivieren.
- limitations: Herstellerdoku, kein Nutzerbeleg; ohne Datum; Wiedergabe über ein Abrufwerkzeug.

### E-013
- title: dev.to: Claude Code worktrees, parallel agents without the conflicts
- source_url: https://dev.to/jcamarate/claude-code-worktrees-parallel-agents-without-the-conflicts-3fnl
- source_type: community-discussion
- publisher: DEV Community
- published: unknown
- retrieved: 2026-12-14
- evidence_class: direct-user-statement
- origin_key: https://dev.to/jcamarate/claude-code-worktrees-parallel-agents-without-the-conflicts-3fnl
- duplicate_of: none
- confidence: medium
- status: current
- iteration: ITER-01
- observed: „When an agent finishes, you review its branch, merge or rebase it, and clean up the worktree.“; „Running more starts to carry bookkeeping overhead that compounds.“; „Which worktree is for which task. Which branches are still in flight.“; „A running task list external to the agents“; Haupt-Checkout: „your main checkout at ../repo stays clean“.
- interpretation: Ein Praktiker beschreibt die Folge Review → Merge → Aufräumen, den Verwaltungsaufwand ab 3-4 Agenten und den sauberen Haupt-Checkout.
- limitations: Datum nur „Jul 13“ (Jahr wohl 2026, nicht gesichert); Blogartikel, Einzelperson.

### E-014
- title: dev.to: How I run multiple Claude Code agents in parallel without collisions
- source_url: https://dev.to/yureki_lab/how-i-run-multiple-claude-code-agents-in-parallel-without-collisions-3pbk
- source_type: community-discussion
- publisher: DEV Community
- published: unknown
- retrieved: 2026-12-14
- evidence_class: direct-user-statement
- origin_key: https://dev.to/yureki_lab/how-i-run-multiple-claude-code-agents-in-parallel-without-collisions-3pbk
- duplicate_of: none
- confidence: medium
- status: current
- iteration: ITER-01
- observed: „When an agent finishes, I don't auto-merge.“; „Each worktree's branch gets reviewed (by a human or a second verification agent) before it lands on main.“; „a repo with a dozen stale worktrees pointing at abandoned branches is its own kind of mess.“; „Quick, narrowly-scoped tasks still run directly against the main checkout.“
- interpretation: Zweiter, unabhängiger Bericht derselben Folge; der Haupt-Checkout ist Ziel und Arbeitsort für kleine Aufgaben.
- limitations: Datum „Jul 11“, Jahr wohl 2026; Einzelperson.

### E-015
- title: Claude Code Docs: Desktop (Diff-Ansicht, PR, Archivieren, Worktree)
- source_url: https://code.claude.com/docs/en/desktop
- source_type: first-party-docs
- publisher: Anthropic
- published: unknown
- retrieved: 2026-12-14
- evidence_class: verified-fact
- origin_key: https://code.claude.com/docs/en/desktop
- duplicate_of: none
- confidence: high
- status: current
- iteration: ITER-01
- observed: „the diff view lets you review modifications file by file before creating a pull request“; „Merge when ready: turns on GitHub's auto-merge for the PR“; „Auto-archive after PR merge or close“; „By default, Worktree is off and Claude works in the project folder itself.“
- interpretation: Claude Desktop (available, Doku gelesen 2026-12-14) bildet Review → PR → Auto-Merge → Archivieren ab; der Projektordner ist Standard-Arbeitsort.
- limitations: Nur die ersten 100 000 Zeichen der Seite gelesen.

### E-016
- title: Codex Docs: Git worktrees (Handoff zu Local, Aufräumen)
- source_url: https://learn.chatgpt.com/docs/environments/git-worktrees
- source_type: first-party-docs
- publisher: OpenAI
- published: unknown
- retrieved: 2026-12-14
- evidence_class: verified-fact
- origin_key: https://learn.chatgpt.com/docs/environments/git-worktrees
- duplicate_of: none
- confidence: high
- status: current
- iteration: ITER-01
- observed: Handoff für den Fall, dass man „read the changes in your usual IDE window, run your existing development server“ will; „only one instance of your app“; „Git only allows a branch to be checked out in one place at a time.“; „Codex keeps your most recent 15 Codex-managed worktrees“; vor dem Löschen „Codex saves a snapshot of the work on it.“
- interpretation: Der lokale Checkout ist Ort zum Testen; Codex baut einen eigenen Weg dorthin (Handoff, available).
- limitations: Ohne Datum; über Abrufwerkzeug zusammengefasst, Zitate wörtlich laut Werkzeug.

### E-017
- title: HN-Kommentar: Diffs manuell prüfen wurde der größte Engpass
- source_url: https://news.ycombinator.com/item?id=48897655
- source_type: community-discussion
- publisher: Hacker News
- published: 2026-07-13
- retrieved: 2026-12-14
- evidence_class: direct-user-statement
- origin_key: https://news.ycombinator.com/item?id=48897655
- duplicate_of: none
- confidence: medium
- status: current
- iteration: ITER-01
- observed: „I used to just review diffs manually but this took a lot of time and soon became the #1 bottleneck for getting stuff done“; „had the adversarial review use automated worktrees and pruning to minimize setup and cleaning of feature branches“
- interpretation: Review ist Engpass; Umgehung über Prüf-Agenten und automatisches Aufräumen.
- limitations: Show-HN eines eigenen Werkzeugs (Werbebias).

### E-018
- title: HN-Kommentar zum Conductor-Launch: Engpass bleibt menschliches Review
- source_url: https://news.ycombinator.com/item?id=44645120
- source_type: community-discussion
- publisher: Hacker News
- published: 2025-07-22
- retrieved: 2026-12-14
- evidence_class: direct-user-statement
- origin_key: https://news.ycombinator.com/item?id=44645120
- duplicate_of: none
- confidence: low
- status: current
- iteration: ITER-01
- observed: „Yes, the bottleneck is going to still be human review.“; „with these worktrees tools, I can easily bounce between tasks I have the agents working o[n]“
- interpretation: Ein Nutzer sieht Review als bleibenden Engpass paralleler Agenten.
- limitations: Älter als 365 Tage (2025-07-22), daher nur stützend; aus dem Suchindex (Kommentartext gekürzt).

### E-019
- title: HN-Kommentar: Tenex gegen den „review“-Engpass
- source_url: https://news.ycombinator.com/item?id=47304057
- source_type: community-discussion
- publisher: Hacker News
- published: 2026-03-09
- retrieved: 2026-12-14
- evidence_class: direct-user-statement
- origin_key: https://news.ycombinator.com/item?id=47304057
- duplicate_of: none
- confidence: low
- status: current
- iteration: ITER-01
- observed: „It's gone a long way to solve the "review" bottleneck people have been experiencing (though admittedly it doesn't fix all of it)“
- interpretation: Ein Werkzeugautor nimmt den Review-Engpass als verbreitet wahr.
- limitations: Eigenwerbung; Aussage über andere, nicht eigene Erfahrung.

### E-020
- title: Cursor-Forum: messy diffs bei parallelen Agenten
- source_url: https://forum.cursor.com/t/how-do-you-avoid-messy-diffs-when-running-parallel-cursor-ai-agent-tasks/160928
- source_type: community-discussion
- publisher: Cursor Community Forum
- published: 2026-05-18
- retrieved: 2026-12-14
- evidence_class: direct-user-statement
- origin_key: https://forum.cursor.com/t/how-do-you-avoid-messy-diffs-when-running-parallel-cursor-ai-agent-tasks/160928
- duplicate_of: none
- confidence: medium
- status: current
- iteration: ITER-01
- observed: Probleme laut Frage: gemischte Diffs, geteilte Dateien, Portkonflikte, „unclear review order“, riskante Merges; „Parallel building is okay. Parallel merging is not.“; Antwort (2026-05-22): „comparing each agent's declared scope vs its actual diff at the end of the run“
- interpretation: Unklare Reihenfolge von Review und Merge als Schmerz; Umgehungen Umfangsprüfung und serielles Mergen.
- limitations: Fragesteller baut eigenes CLI (Werbebias); Liste der Probleme über Abrufwerkzeug wiedergegeben.

### E-021
- title: anthropics/claude-code #26725: Stale worktrees are never cleaned up
- source_url: https://github.com/anthropics/claude-code/issues/26725
- source_type: issue-tracker
- publisher: GitHub
- published: 2026-02-18
- retrieved: 2026-12-14
- evidence_class: repeated-signal
- origin_key: https://github.com/anthropics/claude-code/issues/26725
- duplicate_of: none
- confidence: high
- status: current
- iteration: ITER-01
- observed: 17 Kommentare bis 2026-10-13. „The only way a user discovers these is by stumbling into the `cannot delete branch` error“; Kommentar 2026-08-13: „I cleaned up 13 abandoned worktrees holding 13.8 GB today on a single project“; Kommentar 2026-09-05: „113 of 114 worktrees under .claude/worktrees/, 3.0 GB … roughly 22–36 worktrees/month with zero session-start visibility. The backlog was found by a human noticing an anomaly“; 2026-06-23: Force-Schleife „a last step, not the first step“, vorher prüfen, „whether a worktree contains unmerged or uncommitted user work“; 2026-10-01: „Same issue on Windows.“
- interpretation: Wiederkehrendes Signal: Zustand und Menge der Worktrees sind unsichtbar; Aufräumen ist Handarbeit mit Verlustrisiko.
- limitations: Nutzer der Claude-Code-eigenen Worktrees, nicht von Minimap; ein Kommentar von Claude formuliert.

### E-022
- title: max-sixty/worktrunk #948: Batch removal of integrated branches
- source_url: https://github.com/max-sixty/worktrunk/issues/948
- source_type: issue-tracker
- publisher: GitHub
- published: 2026-02-08
- retrieved: 2026-12-14
- evidence_class: direct-user-statement
- origin_key: https://github.com/max-sixty/worktrunk/issues/948
- duplicate_of: none
- confidence: medium
- status: current
- iteration: ITER-01
- observed: „I end up with many worktrees for branches that are already integrated. Currently, I need to manually run `wt remove` for each merged branch … which is tedious and time-consuming.“; Maintainer: „how does it discriminate between a worktree that finished vs just started?“; „there will be too many false-positives“
- interpretation: Aufräumen nach dem Merge ist mühsam; die Unterscheidung „fertig“ vs. „gerade begonnen“ ist das eigentliche Problem.
- limitations: 12 Kommentare, offen; worktrunk-Nutzer (CLI).

### E-023
- title: anthropics/claude-code #38287: Worktree cleanup silently deletes branches with unmerged commits
- source_url: https://github.com/anthropics/claude-code/issues/38287
- source_type: issue-tracker
- publisher: GitHub
- published: 2026-03-24
- retrieved: 2026-12-14
- evidence_class: direct-user-statement
- origin_key: https://github.com/anthropics/claude-code/issues/38287
- duplicate_of: none
- confidence: high
- status: current
- iteration: ITER-01
- observed: „Lost 2 commits today (CSS fixes) that were made in a worktree session. The user explicitly asked "is everything merged?" and the AI confirmed — because `git branch --no-merged` doesn't show deleted branches.“
- interpretation: Die Frage „ist alles zurückgeführt?“ ist zentral und wurde falsch beantwortet; Folge Datenverlust.
- limitations: 9 Kommentare; betrifft das automatische Aufräumen von Claude Code.

### E-024
- title: anthropics/claude-code #71135: ExitWorktree meldet „Discarded N commits“ auch bei zusammengeführten Commits
- source_url: https://github.com/anthropics/claude-code/issues/71135
- source_type: issue-tracker
- publisher: GitHub
- published: 2026-06-25
- retrieved: 2026-12-14
- evidence_class: direct-user-statement
- origin_key: https://github.com/anthropics/claude-code/issues/71135
- duplicate_of: none
- confidence: medium
- status: current
- iteration: ITER-01
- observed: „the message is indistinguishable from genuine data loss, which is alarming and forces the user (or the calling agent) to manually verify safety every time, even in the most common case (worktree finished → merged → cleaned up).“
- interpretation: Nennt die häufigste Folge wörtlich (fertig → zusammengeführt → aufgeräumt) und den Schmerz, dass der Zustand „sicher zurückgeführt“ nicht ablesbar ist.
- limitations: 3 Kommentare.

### E-025
- title: Mergify-Blog: The day my AI agent deleted 29 git worktrees
- source_url: https://mergify.com/blog/the-day-my-ai-agent-deleted-29-git-worktrees
- source_type: community-discussion
- publisher: Mergify
- published: 2026-04-01
- retrieved: 2026-12-14
- evidence_class: direct-user-statement
- origin_key: https://mergify.com/blog/the-day-my-ai-agent-deleted-29-git-worktrees
- duplicate_of: none
- confidence: medium
- status: current
- iteration: ITER-01
- observed: „Thirty seconds later, all 29 of my active worktrees were gone, along with every uncommitted change in them.“; „Partial implementations, half-finished features. Gone. No reflog, no stash.“; ein Mensch „would show you the list first“
- interpretation: Ohne sichtbaren Zustand je Worktree (aktiv, offen, zusammengeführt) wird Aufräumen gefährlich.
- limitations: Firmenblog eines Entwicklers (Mergify verkauft Merge-Werkzeuge); Einzelfall.

### E-026
- title: anthropics/claude-code #115436: AI merge-back of worktree branches
- source_url: https://github.com/anthropics/claude-code/issues/115436
- source_type: issue-tracker
- publisher: GitHub
- published: 2026-12-08
- retrieved: 2026-12-14
- evidence_class: direct-user-statement
- origin_key: https://github.com/anthropics/claude-code/issues/115436
- duplicate_of: none
- confidence: medium
- status: current
- iteration: ITER-01
- observed: „has no built-in step that brings a finished worktree branch back. When two worktrees touch nearby code, I merge and resolve conflicts by hand.“; „Hand-merging is the slowest part of a parallel run.“; Wunsch: Review gegen Ziel, Konflikte lösen, Checks, Merge, dann „Cleanup asks whether to keep or delete the branch.“
- interpretation: Wunsch nach einer Zurückführ-Aktion; das Problem dahinter ist der langsame letzte Schritt.
- limitations: 0 Kommentare, 6 Tage alt; Windows-Nutzer.

### E-027
- title: HN-Kommentar: mit rohen Worktrees verliert man sich schnell (harness)
- source_url: https://news.ycombinator.com/item?id=47948600
- source_type: community-discussion
- publisher: Hacker News
- published: 2026-04-29
- retrieved: 2026-12-14
- evidence_class: direct-user-statement
- origin_key: https://news.ycombinator.com/item?id=47948600
- duplicate_of: none
- confidence: low
- status: current
- iteration: ITER-01
- observed: „If you use just raw worktrees you can get lost super quickly because there's just things happening all over the place“; „The goal is that all work for a worktree is in one mental space, so you can easily review the agent's work“
- interpretation: Ein Werkzeugautor beschreibt das Verlieren des Überblicks und die Lösung „alles eines Worktrees an einem Ort“.
- limitations: Show HN, Eigenwerbung.

### E-028
- title: HN-Kommentar: Devin statt lokaler Worktrees, Review über PR
- source_url: https://news.ycombinator.com/item?id=48558758
- source_type: community-discussion
- publisher: Hacker News
- published: 2026-06-16
- retrieved: 2026-12-14
- evidence_class: direct-user-statement
- origin_key: https://news.ycombinator.com/item?id=48558758
- duplicate_of: none
- confidence: low
- status: current
- iteration: ITER-01
- observed: „I don't miss the days of fumbling around with my local repos across my multiple agent work trees or clones.“; „I just throw a task at Devin and I get a PR a few moments later.“
- interpretation: Gegensignal: Ein Nutzer hat lokale Worktrees zugunsten PR-basierter Cloud-Agenten verlassen.
- limitations: Einzelperson, Cloud-Segment.

### E-029
- title: HN-Kommentar (ctx): Navigation in der IDE, ADE für Steuern und Prüfen
- source_url: https://news.ycombinator.com/item?id=47627137
- source_type: community-discussion
- publisher: Hacker News
- published: 2026-04-03
- retrieved: 2026-12-14
- evidence_class: direct-user-statement
- origin_key: https://news.ycombinator.com/item?id=47627137
- duplicate_of: none
- confidence: low
- status: current
- iteration: ITER-01
- observed: „The ADE is best for steering multiple agents and reviewing their changes, especially once you care about isolated worktrees, diffs, artifacts, and landing changes cleanly.“; „When you need deep code navigation, the best answer is usually to open the worktree in your IDE.“
- interpretation: Prüfen und Zurückführen gehören ins Agenten-Werkzeug, tiefes Lesen in die IDE: gemischtes Signal.
- limitations: Herstelleraussage (ctx) in Show HN.

### E-030
- title: HN-Kommentar: 10-20 Conductor-Worktrees, Engpass ist nicht das Review
- source_url: https://news.ycombinator.com/item?id=46925489
- source_type: community-discussion
- publisher: Hacker News
- published: 2026-02-07
- retrieved: 2026-12-14
- evidence_class: direct-user-statement
- origin_key: https://news.ycombinator.com/item?id=46925489
- duplicate_of: none
- confidence: medium
- status: current
- iteration: ITER-01
- observed: „I use conductor with git worktrees and will literally have 10 or 20 running at a time getting pinged as they finish stuff for me to review … the bottleneck has literally become the company doesn't have enough stuff to give me. It only really works however because I have a lot of context and understanding of the codebase.“
- interpretation: Gegensignal zu F02 in einem Segment erfahrener Nutzer mit viel Kontext; zugleich Beleg, dass „fertig → prüfen“ der Auslöser ist.
- limitations: Einzelperson.

### E-031
- title: Conductor Docs: Spotlight testing
- source_url: https://www.conductor.build/docs/guides/spotlight-testing
- source_type: first-party-docs
- publisher: Conductor
- published: unknown
- retrieved: 2026-12-14
- evidence_class: verified-fact
- origin_key: https://conductor.build/docs/guides/spotlight-testing
- duplicate_of: none
- confidence: medium
- status: current
- iteration: ITER-01
- observed: „Spotlight testing syncs one workspace back to your repository root“; empfohlen, wenn ein Projekt „the root checkout, a fixed local resource, or one heavy stack that should stay running“ braucht; „Spotlight testing only tests one workspace at a time.“
- interpretation: Hersteller baut einen Weg, Worktree-Arbeit im Haupt-Checkout zu testen (available, laut Suchtreffern experimentell).
- limitations: Ohne Datum; Wiedergabe über Abrufwerkzeug.

### E-032
- title: HN-Kommentar: nur ein Worktree zur Zeit im Haupt-Checkout testen
- source_url: https://news.ycombinator.com/item?id=49430363
- source_type: community-discussion
- publisher: Hacker News
- published: 2026-08-25
- retrieved: 2026-12-14
- evidence_class: direct-user-statement
- origin_key: https://news.ycombinator.com/item?id=49430363
- duplicate_of: none
- confidence: low
- status: current
- iteration: ITER-01
- observed: „if the stack is too complex to start it in parallel, use spotlight to sync changes to main checkout from a single worktree at a time. You can only test one at a time, let's be serios.“
- interpretation: Der Haupt-Checkout ist der Testort; Antwort auf einen Kommentar über Port- und Datenbankkonflikte (Eltern-Kommentar 49414751).
- limitations: Werbung für termic.

### E-033
- title: HN-Kommentar: Merge-Prozess erwartete einen sauberen Haupt-Clone
- source_url: https://news.ycombinator.com/item?id=49415005
- source_type: community-discussion
- publisher: Hacker News
- published: 2026-08-24
- retrieved: 2026-12-14
- evidence_class: direct-user-statement
- origin_key: https://news.ycombinator.com/item?id=49415005
- duplicate_of: none
- confidence: medium
- status: current
- iteration: ITER-01
- observed: „Having gone down the worktree rabbit hole for a month or so, I am giving up in favor of multiple checkouts“; Agenten „would default to working in that repo directly, without a worktree, and thus collide with other agents, and muddy a merge process that expected the main repo clone to be clean“
- interpretation: Der Haupt-Checkout ist Ziel des Merges und soll sauber bleiben; Arbeit dort stört die Zurückführung.
- limitations: Einzelperson, Mehr-Repo-Homelab.

### E-034
- title: HN-Kommentar: nur ein Worktree auf master
- source_url: https://news.ycombinator.com/item?id=49414800
- source_type: community-discussion
- publisher: Hacker News
- published: 2026-08-24
- retrieved: 2026-12-14
- evidence_class: direct-user-statement
- origin_key: https://news.ycombinator.com/item?id=49414800
- duplicate_of: none
- confidence: low
- status: current
- iteration: ITER-01
- observed: „they can never be active on the same branch. Which includes that you can only ever have one on the master branch.“
- interpretation: Der Basis-Branch lebt in genau einem Checkout, meist dem Haupt-Checkout; das macht ihn zum Ziel des Merges.
- limitations: Einzelperson; Git-Mechanik, kein Agentenbezug.

### E-035
- title: Ticket worktree-management/18: Aufräumen-Sperre sichtbar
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
- observed: „Priorität P1, aus dem UX-Review vom 11. Dezember 2026 (Befunde 2, 3, 15).“; Kommentar: „Im Kopf steht ein gesperrtes „Worktree entfernen …“ nur dort, wo es „Aufräumen“ ersetzt.“; „Im Menü ⋯ bleibt „Aufräumen“ an nicht zusammengeführten Worktrees grau, ohne Wort.“
- interpretation: Grund der Sperre und nächster Schritt waren Befund des Reviews; Lösung als Wort am Knopf im Kopf.
- limitations: Stand main abb81a62a, stage verify.

### E-036
- title: Ticket worktree-management/24: Zustände ergänzen, nächster Schritt bei „fehlt“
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
- observed: „bei „fehlt“ bietet die Ansicht den nächsten Schritt“; „Bei „fehlt“ sind im Kopf der Ansicht nur gesperrte Knöpfe“; Entwurf „Ticket erledigt · 3 Commits voraus“ mit „„Zusammenführen …“ dann hervorgehoben“; „Basis 4 neuer“.
- interpretation: Der Review verlangte ausdrücklich einen nächsten Schritt in der Ansicht; gelöst durch weitere Zustandsteile und Knöpfe.
- limitations: Stand main abb81a62a, stage verify.

### E-037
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
- observed: „Der Kopf der Worktree-Ansicht hat keinen Rückweg; zurück geht es nur über die Seitenleiste oder Tastatur.“; „„Neues Terminal“ in der Worktree-Ansicht startet im Worktree, im Hauptordner-Ansicht im Hauptordner.“
- interpretation: Orientierung in der Ansicht war Befund; der Hauptordner wird als eigener Ort behandelt.
- limitations: Stand main abb81a62a.

### E-038
- title: Ticket worktree-management/20: nicht vorbereitet, „Vorbereiten“ im Kopf
- source_url: repo:.scratch/worktree-management/issues/20-nicht-vorbereitet-und-vorauswahl.md@abb81a62a
- source_type: issue-tracker
- publisher: Minimap
- published: 2026-12-13
- retrieved: 2026-12-14
- evidence_class: verified-fact
- origin_key: repo:.scratch/worktree-management/issues/20-nicht-vorbereitet-und-vorauswahl.md@abb81a62a
- duplicate_of: none
- confidence: high
- status: current
- iteration: ITER-01
- observed: „„nicht vorbereitet“ hängt `worktreeStateText` hinten an (nicht bei „fehlt“): Reiter, Kopf der Ansicht, Kopfzeile der Session.“; „gesperrt mit Wort („Vorbereiten · 1 Session läuft“) im Menü ⋯ und im Kopf.“
- interpretation: Ein weiterer Zustandsteil und eine weitere Aktion kamen in den Kopf; Beispiel für Anbau je Ticket.
- limitations: Stand main abb81a62a.

### E-039
- title: Spec always-on-agents: Ende eines Laufs (Q7)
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
- observed: „Ende eines Laufs (Q7): Ticket in der Prüfspalte (`stage: verify`). Worktree und Branch bleiben, kein Merge, kein Aufräumen.“; „Aufgeben (Q37): … räumt seinen Worktree im Reiter „Worktrees“ auf“
- interpretation: Jeder Autopilot-Lauf hinterlässt einen Worktree, der den Job „prüfen → zurückführen → aufräumen“ beim Nutzer auslöst.
- limitations: Spec, planned; nicht gebaut.

### E-040
- title: Spec verified-delivery: Problem
- source_url: repo:.scratch/verified-delivery/spec.md@abb81a62a
- source_type: internal-doc
- publisher: Minimap
- published: 2026-12-13
- retrieved: 2026-12-14
- evidence_class: research-observation
- origin_key: repo:.scratch/verified-delivery/spec.md@abb81a62a
- duplicate_of: none
- confidence: medium
- status: current
- iteration: ITER-01
- observed: „Agenten liefern schnell, aber ob ein Ergebnis stimmt, kostet den Menschen am meisten Zeit. … was sich geändert hat, ob die Checks wirklich liefen und auf welchem Stand, sieht der Nutzer nur außerhalb der App (Git, IDE, CI).“
- interpretation: Internes Problembild deckt sich mit F02; Review gehört bisher nicht zur Ansicht.
- limitations: Produktabsicht, kein Nutzerbeleg.

### E-041
- title: Produktrecherche 2026-12-10 (lokal, nicht versioniert)
- source_url: doc:C:/Projects/Minimap/docs/research/Minimap-Product-Research-Report-2026-12-10.md
- source_type: internal-doc
- publisher: Minimap
- published: 2026-12-10
- retrieved: 2026-12-14
- evidence_class: research-observation
- origin_key: doc:C:/Projects/Minimap/docs/research/Minimap-Product-Research-Report-2026-12-10.md
- duplicate_of: none
- confidence: medium
- status: current
- iteration: ITER-01
- observed: Z. 219: „Session-, Ticket-, Worktree- und Abnahmezustand können auseinanderfallen; lange Menüs und mehrere Ansichten erhöhen Lernaufwand“; Z. 359: „Worktree-Ansicht | Besitzer, Basis, Branch, Zustand, Setup, Diff, offene Sessions, Integrations- und Aufräumaktion“; Z. 122: U01 Konflikt erst bei Integration entdeckt.
- interpretation: Frühere Recherche sieht die Ansicht als Ort für Integration und Aufräumen.
- limitations: Nur im Haupt-Checkout, nicht versioniert; Quellen darin nicht einzeln geprüft.

### E-042
- title: Durchsicht des Bereichs nach Nutzeraussagen zur Ansicht
- source_url: repo:.scratch/worktree-management@abb81a62a
- source_type: internal-doc
- publisher: Minimap
- published: 2026-12-13
- retrieved: 2026-12-14
- evidence_class: research-observation
- origin_key: repo:.scratch/worktree-management@abb81a62a
- duplicate_of: none
- confidence: medium
- status: current
- iteration: ITER-01
- observed: Geprüft am 2026-12-14 auf abb81a62a: „## Comments“ aller 26 Tickets unter issues/, prototype/worktrees/README.md, spec.md, research/best-practices-2026-12-09.md, research/seitenleiste-ux-2026-12-10.md; grep „UX-Review“ über alle *.md. Ergebnis: keine Aussage zu Unordnung der Ansicht oder unklarem nächsten Schritt außer den Befundverweisen in 17-25; Ticket 02: „Vom Nutzer nach Runde 3 abgenommen“; Kommentare zu 09 und 16 nur Bau- und Prüfstand; das Review-Dokument vom 2026-12-11 liegt nicht im Repo.
- interpretation: Die Unordnung ist bisher nur als PO-Aussage belegt.
- limitations: Git-ignorierte Dateien (docs/research/product-intelligence/) nicht durchsucht.

### E-043
- title: Product Hunt: Running 3-4 Claude Code / Codex sessions at once, what breaks first?
- source_url: https://www.producthunt.com/p/vibecoding/running-3-4-claude-code-codex-sessions-at-once-what-breaks-first-for-you
- source_type: community-discussion
- publisher: Product Hunt
- published: unknown
- retrieved: 2026-12-14
- evidence_class: direct-user-statement
- origin_key: https://producthunt.com/p/vibecoding/running-3-4-claude-code-codex-sessions-at-once-what-breaks-first-for-you
- duplicate_of: none
- confidence: low
- status: current
- iteration: ITER-01
- observed: „my biggest time sink isn't the coding. It's losing track of which terminal is blocked on a permission prompt“; Antwort: „the first thing that breaks isn't attention, it's the git tree.“; „Keeping each session in a separate worktree and using tmux makes a big difference“
- interpretation: Überblick verlieren ist der erste Schmerz; bei einem Antwortenden der Git-Stand.
- limitations: Datum nur „2mo ago“; Fragesteller und ein Antwortender bewerben eigene Werkzeuge.

### E-044
- title: Spec worktree-management Q29, Q39 und Glossar „Basis“, „Hauptordner“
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
- observed: Glossar: Basis ist „Der Branch, von dem ein Worktree abzweigt und in den seine Arbeit zurückgeht; ab Werk der im Hauptordner ausgecheckte.“; Hauptordner: „Der Ordner, den das Fenster zeigt, im Unterschied zu seinen Worktrees. Bei Git der Haupt-Checkout.“; spec.md Q39: „„Aufräumen“ nur, wenn die Basis im Hauptordner ausgecheckt ist. Sonst „zusammengeführt in <basis> · Hauptordner auf <branch>““
- interpretation: Minimap definiert den Hauptordner schon als Träger der Basis und Maß für „zusammengeführt“.
- limitations: Definition, kein Nutzerbeleg.

### E-045
- title: Conductor Docs, Workflow
- source_url: https://conductor.build/docs/concepts/workflow
- source_type: first-party-docs
- publisher: Conductor
- published: unknown
- retrieved: 2026-12-14
- evidence_class: verified-fact
- origin_key: https://conductor.build/docs/concepts/workflow
- duplicate_of: none
- confidence: high
- status: current
- iteration: ITER-01
- observed: "Open the Diff Viewer with Command + Shift + D."; "Create a pull request with Command + Shift + P."; "Merge when the PR is approved, checks are green, comments are resolved, and todos are complete."; "Archive finished workspaces so your sidebar stays focused."; workspaces work "without colliding with your main checkout or with other workspaces."
- interpretation: Lebenszyklus Erstellen, Chat, Diff prüfen, PR, Mergen, Archivieren; Hauptcheckout ist kein Workspace.
- limitations: Kein Seitendatum; Bildschirmaufbau nur in Screenshots ohne Text.

### E-046
- title: Conductor Docs, Checks
- source_url: https://conductor.build/docs/reference/checks
- source_type: first-party-docs
- publisher: Conductor
- published: unknown
- retrieved: 2026-12-14
- evidence_class: verified-fact
- origin_key: https://conductor.build/docs/reference/checks
- duplicate_of: none
- confidence: high
- status: current
- iteration: ITER-01
- observed: Checks tab "collects the state you need before merging a workspace"; "Checks may include: Git status, Pull request metadata, CI and status checks, Deployments, GitHub comments and review threads, Todos"; use it "as the last review pass before merge"; "Conductor may block or discourage merge actions when required work is still open".
- interpretation: Prüfung vor dem Merge ist ein gebündelter Ort mit fester Reihenfolge.
- limitations: Kein Seitendatum; keine Zustandswörter beschrieben.

### E-047
- title: Conductor Docs, Review and merge guide
- source_url: https://www.conductor.build/docs/guides/review-and-merge
- source_type: first-party-docs
- publisher: Conductor
- published: unknown
- retrieved: 2026-12-14
- evidence_class: verified-fact
- origin_key: https://conductor.build/docs/guides/review-and-merge
- duplicate_of: none
- confidence: high
- status: current
- iteration: ITER-01
- observed: `Create PR` action when the workspace is ready for review; blockers: unresolved comments, failing checks, open todos; after merging, archive the workspace.
- interpretation: Blockaden sind eine kurze Liste offener Arbeit.
- limitations: Kein Seitendatum; per WebFetch zusammengefasst, Zitate teils sinngemäß.

### E-048
- title: Conductor Changelog 0.8.1, Suggested git actions
- source_url: https://www.conductor.build/changelog/0.8.1-suggested-git-actions
- source_type: release-notes
- publisher: Conductor
- published: 2025-08-25
- retrieved: 2026-12-14
- evidence_class: verified-fact
- origin_key: https://conductor.build/changelog/0.8.1-suggested-git-actions
- duplicate_of: none
- confidence: high
- status: stale
- iteration: ITER-01
- observed: "Conductor now recommends each step on the way to merging your PR." "Click the button in the top right to take the next action."
- interpretation: Ein Knopf für den nächsten Lebenszyklus-Schritt an fester Stelle.
- limitations: Innerhalb des 365-Tage-Fensters; welche Aktion pro Zustand, unbekannt; ob noch so im aktuellen Release, nicht geprüft.

### E-049
- title: Conductor Changelog 0.73.0, PR page
- source_url: https://www.conductor.build/changelog/0.73.0-pr-page
- source_type: release-notes
- publisher: Conductor
- published: 2026-07-07
- retrieved: 2026-12-14
- evidence_class: verified-fact
- origin_key: https://conductor.build/changelog/0.73.0-pr-page
- duplicate_of: none
- confidence: high
- status: current
- iteration: ITER-01
- observed: review a PR without leaving Conductor: "view comments and checks, edit the title and description, and merge"; 0.73.1: uncompleted todos could block merging.
- interpretation: Merge und Bereitschaft im Produkt; Todos blockieren.
- limitations: Aufbau der Seite nicht beschrieben. Conductor kündigte laut Changelog 0.76.0 "Conductor is joining Meta" an; Zukunft des Produkts unklar.

### E-050
- title: Conductor Changelog 0.44.0, New sidebar
- source_url: https://www.conductor.build/changelog/0.44.0-new-sidebar-rebuilt-composer-codex-checkpoints
- source_type: release-notes
- publisher: Conductor
- published: 2026-03-24
- retrieved: 2026-12-14
- evidence_class: verified-fact
- origin_key: https://conductor.build/changelog/0.44.0-new-sidebar-rebuilt-composer-codex-checkpoints
- duplicate_of: none
- confidence: high
- status: current
- iteration: ITER-01
- observed: "See GitHub status (merged, failing CI, conflicts, etc at a glance)"; "Hover any workspace to see metadata and get easy access to next actions without leaving your current chat."
- interpretation: Zeile trägt Zustand, Hover trägt Metadaten und nächste Aktionen.
- limitations: Keine Angabe, ob als Wort oder Icon; Icon nur aus Formulierung "at a glance" geschlossen.

### E-051
- title: Conductor Changelog 0.35.0, Workspace status
- source_url: https://www.conductor.build/changelog/0.35.0-workspace-status
- source_type: release-notes
- publisher: Conductor
- published: 2026-02-11
- retrieved: 2026-12-14
- evidence_class: verified-fact
- origin_key: https://conductor.build/changelog/0.35.0-workspace-status
- duplicate_of: none
- confidence: high
- status: current
- iteration: ITER-01
- observed: "Workspaces are now organized by status: backlog, in progress, in review, and done." Labeled by PR title when available.
- interpretation: Seitenleiste nach Lebenszyklus-Stufe gruppiert.
- limitations: Ob manuell oder automatisch gesetzt, nicht beschrieben; ob in 0.44.0 beibehalten, nicht geprüft.

### E-052
- title: Conductor Changelog 0.33.4, Git panel grouping
- source_url: https://www.conductor.build/changelog/0.33.4-git-panel-grouping-and-bug-fixes
- source_type: release-notes
- publisher: Conductor
- published: 2026-01-31
- retrieved: 2026-12-14
- evidence_class: verified-fact
- origin_key: https://conductor.build/changelog/0.33.4-git-panel-grouping-and-bug-fixes
- duplicate_of: none
- confidence: high
- status: current
- iteration: ITER-01
- observed: "The git panel changes tab now groups files into "Uncommitted" and "Committed" sections"
- interpretation: Offene und committete Änderungen in einer Liste mit zwei Gruppen.
- limitations: Lage des Panels nicht beschrieben.

### E-053
- title: Conductor Changelog 0.31.1, Checks tab
- source_url: https://www.conductor.build/changelog/0.31.1-checks-tab
- source_type: release-notes
- publisher: Conductor
- published: 2026-01-16
- retrieved: 2026-12-14
- evidence_class: verified-fact
- origin_key: https://conductor.build/changelog/0.31.1-checks-tab
- duplicate_of: none
- confidence: high
- status: current
- iteration: ITER-01
- observed: "The checks tab is one place to keep track of everything you need to do before merging." "Track git status, deployments, CI actions, comments, and user todos all in one place."
- interpretation: Release-Beleg für den Checks-Reiter.
- limitations: Platzierung nicht beschrieben.

### E-054
- title: Conductor Docs, Diff Viewer
- source_url: https://conductor.build/docs/reference/diff-viewer
- source_type: first-party-docs
- publisher: Conductor
- published: unknown
- retrieved: 2026-12-14
- evidence_class: verified-fact
- origin_key: https://conductor.build/docs/reference/diff-viewer
- duplicate_of: none
- confidence: high
- status: current
- iteration: ITER-01
- observed: "The Diff Viewer shows the code changes in a workspace."; "Use commit filtering when you need to review one commit at a time."; comments "can point at changed lines".
- interpretation: Commits sind ein Filter des Diffs, keine eigene Liste.
- limitations: Kein Seitendatum; Basisvergleich nicht beschrieben.

### E-055
- title: Claude Code Docs, Desktop (Code tab)
- source_url: https://code.claude.com/docs/en/desktop.md
- source_type: first-party-docs
- publisher: Anthropic
- published: unknown
- retrieved: 2026-12-14
- evidence_class: verified-fact
- origin_key: https://code.claude.com/docs/en/desktop
- duplicate_of: E-015
- confidence: high
- status: current
- iteration: ITER-01
- observed: "The session details panel is a set of cards beside the chat that show where the session runs, what it changed, what it's running, and its context usage."; "After you open a pull request, it appears in the Changes card of the session details panel with the status of its CI checks."; "By default, Worktree is off and Claude works in the project folder itself."; "Auto-archive after PR merge or close".
- interpretation: Unterhaltung zentral, Git/PR-Zustand als Karte daneben; Projektordner ohne Worktree ist Standard.
- limitations: Kein Seitendatum; Zeileninhalt der Seitenleiste und Markierung Hauptordner vs. Worktree nicht beschrieben; Abschnitt "Organize and find sessions" nur teilweise gelesen.

### E-056
- title: OpenAI Codex Docs, Git worktrees
- source_url: https://learn.chatgpt.com/docs/environments/git-worktrees
- source_type: first-party-docs
- publisher: OpenAI
- published: unknown
- retrieved: 2026-12-14
- evidence_class: verified-fact
- origin_key: https://learn.chatgpt.com/docs/environments/git-worktrees
- duplicate_of: E-016
- confidence: high
- status: current
- iteration: ITER-01
- observed: "You can think of Local as the foreground and Worktree as the background."; Handoff "moves a chat between Local and Worktree"; "Create branch here button in the chat header"; "By default, Codex keeps your most recent 15 Codex-managed worktrees."; snapshot before deletion.
- interpretation: Hauptcheckout ist eigenes Objekt ("Local"); Lebenszyklus mit Snapshot.
- limitations: Seite spricht inzwischen von "ChatGPT desktop app"; kein Seitendatum.

### E-057
- title: OpenAI Codex Docs, Code review (app surface)
- source_url: https://learn.chatgpt.com/docs/code-review.md?surface=app
- source_type: first-party-docs
- publisher: OpenAI
- published: unknown
- retrieved: 2026-12-14
- evidence_class: verified-fact
- origin_key: https://learn.chatgpt.com/docs/code-review
- duplicate_of: none
- confidence: high
- status: current
- iteration: ITER-01
- observed: "The review pane reflects the state of your Git repository, not just what Codex edited."; scopes Unstaged, Staged, Commit, Branch, Last turn; "By default, the review pane shows Unstaged changes."
- interpretation: Änderungen nach Umfang wählbar, Standard ist das Nicht-Committete.
- limitations: Lage des Panes, Create-PR nicht belegt; Weiterleitung von developers.openai.com/codex/app/review.md.

### E-058
- title: worktrunk Docs, wt list
- source_url: https://worktrunk.dev/list/
- source_type: first-party-docs
- publisher: worktrunk
- published: unknown
- retrieved: 2026-12-14
- evidence_class: verified-fact
- origin_key: https://worktrunk.dev/list
- duplicate_of: none
- confidence: high
- status: current
- iteration: ITER-01
- observed: columns Branch, Status, @±, ^↕, ^…±, Summary, Remote⇅, CI, Path, URL, Commit, Age, Message; `^` "Primary worktree (the repo's home worktree)"; `_` "same commit and clean, safe to delete, row dimmed"; statusline "carries the same cells as the worktree's row in wt list".
- interpretation: Dichte Zeile, Hauptworktree markiert, gleiche Zellen in Liste und Einzelansicht.
- limitations: Docs-Footer v0.85.1, kein Datum; CLI, nicht GUI.

### E-059
- title: GitHub Docs, Merging a pull request
- source_url: https://docs.github.com/en/pull-requests/collaborating-with-pull-requests/incorporating-changes-from-a-pull-request/merging-a-pull-request
- source_type: first-party-docs
- publisher: GitHub
- published: unknown
- retrieved: 2026-12-14
- evidence_class: verified-fact
- origin_key: https://docs.github.com/en/pull-requests/collaborating-with-pull-requests/incorporating-changes-from-a-pull-request/merging-a-pull-request
- duplicate_of: none
- confidence: high
- status: current
- iteration: ITER-01
- observed: "Scroll down to the bottom of the pull request"; "Repository rules or branch protection may require reviews, status checks, or an up-to-date branch before merging."; "You can't merge a draft pull request."
- interpretation: Klassische Lage der Merge-Box unten; Blockadegründe: Reviews, Checks, aktueller Branch, Entwurf.
- limitations: Beschreibt nicht das Layout der Box.

### E-060
- title: GitHub Changelog 2025-03-04, Improved pull request merge experience GA
- source_url: https://blog.github.com/changelog/2025-03-04-improved-pull-request-merge-experience-is-now-generally-available/
- source_type: release-notes
- publisher: GitHub
- published: 2025-03-04
- retrieved: 2026-12-14
- evidence_class: verified-fact
- origin_key: https://github.blog/changelog/2025-03-04-improved-pull-request-merge-experience-is-now-generally-available
- duplicate_of: none
- confidence: high
- status: current
- iteration: ITER-01
- observed: checks "grouped by status with failing checks prioritized at the top of the list"; design meant to "help you better understand the state of your pull request".
- interpretation: Blockierendes zuerst.
- limitations: Älter als 365 Tage; aktueller Stand durch E17/E18 (2026) ergänzt.

### E-061
- title: GitHub Changelog 2026-11-05, New pull request overview page (public preview)
- source_url: https://blog.github.com/changelog/2026-11-05-new-pull-request-overview-page-in-public-preview/
- source_type: release-notes
- publisher: GitHub
- published: 2026-11-05
- retrieved: 2026-12-14
- evidence_class: verified-fact
- origin_key: https://github.blog/changelog/2026-11-05-new-pull-request-overview-page-in-public-preview
- duplicate_of: none
- confidence: high
- status: current
- iteration: ITER-01
- observed: overview "brings merge status and next available actions to the top of the page"; merge box redesigned to "show the same information in less than half the space"; steps: supporting signals (checks, comments, approvals), address blockers such as updating your branch, ready to merge; then conversation and activity.
- interpretation: Bereitschaft und nächste Aktion zuerst, verdichtet.
- limitations: Opt-in public preview, nicht allgemein freigegeben.

### E-062
- title: GitHub Changelog 2026-03-05, Quick access to merge status (public preview)
- source_url: https://blog.github.com/changelog/2026-03-05-quick-access-to-merge-status-in-pull-requests-in-public-preview/
- source_type: release-notes
- publisher: GitHub
- published: 2026-03-05
- retrieved: 2026-12-14
- evidence_class: verified-fact
- origin_key: https://github.blog/changelog/2026-03-05-quick-access-to-merge-status-in-pull-requests-in-public-preview
- duplicate_of: none
- confidence: high
- status: current
- iteration: ITER-01
- observed: "the pull request merge status at the top of every pull request page"; details to "quickly identify blockers, missing approvals".
- interpretation: Merge-Status als kompaktes Element oben, Details auf Klick.
- limitations: Public preview; Statuswörter nicht beschrieben.

### E-063
- title: VS Code Docs, Work with agents in worktrees
- source_url: https://code.visualstudio.com/docs/agents/run/worktrees
- source_type: first-party-docs
- publisher: Microsoft
- published: 2026-12-09
- retrieved: 2026-12-14
- evidence_class: verified-fact
- origin_key: https://code.visualstudio.com/docs/agents/run/worktrees
- duplicate_of: none
- confidence: high
- status: current
- iteration: ITER-01
- observed: isolation "Current folder: Directly into the selected folder." vs "New worktree: Into a separate working directory and branch."; "Switching chats or opening another worktree doesn't merge changes into your original folder."
- interpretation: Hauptordner und Worktree als zwei Arten, nicht als dieselbe Art mit Lücken.
- limitations: Session-Liste und Detailansicht nicht beschrieben; Cleanup experimentell (Insiders).

### E-064
- title: GitKraken Desktop Help, Worktrees
- source_url: https://help.gitkraken.com/gitkraken-desktop/worktrees/
- source_type: first-party-docs
- publisher: GitKraken
- published: unknown
- retrieved: 2026-12-14
- evidence_class: verified-fact
- origin_key: https://help.gitkraken.com/gitkraken-desktop/worktrees
- duplicate_of: none
- confidence: high
- status: current
- iteration: ITER-01
- observed: folder name shown "below the branch in the Left Panel and the Agents view"; WIP rows per worktree in the Commit Graph, with agent logo and status pill "such as Running or Thinking"; no described marking of the main worktree.
- interpretation: Zeile = Branch + Ordner; Agent-Status als Wort-Pill im Graph.
- limitations: "last updated November 2026", genauer Tag unbekannt; Fehlen einer Markierung nur aus dieser Seite.

### E-065
- title: GitHub Docs, Managing worktrees in GitHub Desktop
- source_url: https://docs.github.com/en/desktop/making-changes-in-a-branch/managing-worktrees-in-github-desktop
- source_type: first-party-docs
- publisher: GitHub
- published: unknown
- retrieved: 2026-12-14
- evidence_class: verified-fact
- origin_key: https://docs.github.com/en/desktop/making-changes-in-a-branch/managing-worktrees-in-github-desktop
- duplicate_of: none
- confidence: high
- status: current
- iteration: ITER-01
- observed: list "grouped into "Main worktree" and "Linked worktrees""; each entry shows "the worktree directory name and the associated branch name"; "You cannot rename the main worktree."; "You cannot delete the main worktree".
- interpretation: Hauptworktree als eigene Gruppe mit weniger Aktionen.
- limitations: Kein Seitendatum; Release 3.6 laut GitHub-Changelog 2026-06-26 (nur Suchtreffer, nicht geöffnet).

### E-066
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

### E-067
- title: GLOSSARY.md: Status, Worktree, Aufräumen, Worktree entfernen
- source_url: repo:GLOSSARY.md@abb81a62a
- source_type: internal-doc
- publisher: Minimap
- published: 2026-12-13
- retrieved: 2026-12-14
- evidence_class: verified-fact
- origin_key: repo:GLOSSARY.md@abb81a62a
- duplicate_of: E-044
- confidence: high
- status: current
- iteration: ITER-01
- observed: Z. 36 "Es gibt genau vier: *braucht dich* ..., *frei* ..., *läuft* ... und *beendet*."; Z. 60 "Sein Zustand ist immer ein Wort: *sauber*, *offene Änderungen*, *n Commits voraus*, *zusammengeführt*, *fehlt*. Minimap merged nie selbst"; Z. 85 "*zusammengeführt (Squash)*"; grep "nicht vorbereitet" ohne Treffer.
- interpretation: Glossar kennt fünf Zustandswörter plus Squash im Eintrag „Worktree entfernen“; „nicht vorbereitet“ fehlt; Statuswort ist „frei“.
- limitations: Keine Aussage über Stufen eines Lebenszyklus.

### E-068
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

### E-069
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

### E-070
- title: Ticket worktree-management/18: Sperrgrund als Wort
- source_url: repo:.scratch/worktree-management/issues/18-aufraeumen-sperre-sichtbar.md@abb81a62a
- source_type: issue-tracker
- publisher: Minimap
- published: 2026-12-13
- retrieved: 2026-12-14
- evidence_class: verified-fact
- origin_key: repo:.scratch/worktree-management/issues/18-aufraeumen-sperre-sichtbar.md@abb81a62a
- duplicate_of: E-035
- confidence: high
- status: current
- iteration: ITER-01
- observed: "stage: verify"; "**Status:** ready-for-agent"; "Gesperrt mit Wort: „Aufräumen · 1 Session läuft“ ... im Kopf der Ansicht und im Menü."; Zustand „zusammengeführt in <basis> · Hauptordner auf <branch>“; Kriterien abgehakt.
- interpretation: Vorbild für „Sperrgrund als Wort“ im Kopf der Ansicht; hängt am heutigen Kopf.
- limitations: Nicht abgenommen; „Von Hand prüfen“ offen.

### E-071
- title: Ticket worktree-management/22: Wege zum Worktree
- source_url: repo:.scratch/worktree-management/issues/22-wege-zum-worktree.md@abb81a62a
- source_type: issue-tracker
- publisher: Minimap
- published: 2026-12-13
- retrieved: 2026-12-14
- evidence_class: verified-fact
- origin_key: repo:.scratch/worktree-management/issues/22-wege-zum-worktree.md@abb81a62a
- duplicate_of: E-037
- confidence: high
- status: current
- iteration: ITER-01
- observed: "stage: verify"; "[x] Ein Klick auf den Worktree im Session-Kopf öffnet seine Ansicht."; "[x] Der Kopf der Worktree-Ansicht führt über „Alle Sessions“ zurück."; "[x] „Neues Terminal“ in der Worktree-Ansicht startet im Worktree".
- interpretation: Einstiege und Rückweg der Ansicht sind gebaut, nicht abgenommen.
- limitations: E2E-Fall laut Kommentar nicht ausgeführt.

### E-072
- title: Ticket worktree-management/24: Zustände und Wortwahl
- source_url: repo:.scratch/worktree-management/issues/24-zustaende-und-wortwahl.md@abb81a62a
- source_type: issue-tracker
- publisher: Minimap
- published: 2026-12-13
- retrieved: 2026-12-14
- evidence_class: verified-fact
- origin_key: repo:.scratch/worktree-management/issues/24-zustaende-und-wortwahl.md@abb81a62a
- duplicate_of: E-036
- confidence: high
- status: current
- iteration: ITER-01
- observed: "[x] ... zeigt „Ticket erledigt · n Commits voraus“."; "[x] ... steht „Basis n neuer“ im Zustand."; "[x] Bei „fehlt“ bietet der Kopf „Eintrag entfernen …“, bei fremder Sperre steht „fehlt · fremd gesperrt“."
- interpretation: Zusammengesetzte Zustände und Kopf-Aktionen, die ein Redesign übernehmen muss.
- limitations: stage verify, nicht abgenommen.

### E-073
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

### E-074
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

### E-075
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

### E-076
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

### E-077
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

### E-078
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

### E-079
- title: Verified Delivery: Spec und Ticket 01
- source_url: repo:.scratch/verified-delivery/spec.md@abb81a62a
- source_type: internal-doc
- publisher: Minimap
- published: 2026-12-13
- retrieved: 2026-12-14
- evidence_class: verified-fact
- origin_key: repo:.scratch/verified-delivery/spec.md@abb81a62a
- duplicate_of: E-040
- confidence: high
- status: current
- iteration: ITER-01
- observed: "Stand: nur Recherche, kein Grilling. Alles unten ist Vorschlag."; G03 "Nur lesende Ansicht „Änderungen“ aus Git-Status und Diff gegen die Basis des Worktrees"; G08 "Abweichung und Konflikte zur Basis, Link auf den PR ... Minimap merged weiter nicht selbst"; Offene Frage 1 "Eine lesende Ansicht der Änderungen (G03) braucht `git diff`. Wird die Grenze verschoben, braucht es ein neues ADR."; issues/01 "**Status:** needs-triage".
- interpretation: Prüfen und Abnehmen der Arbeit ist als eigener Bereich vorgesehen, aber nicht entschieden (planned).
- limitations: Vorschläge aus einer nicht versionierten Produktrecherche.

### E-080
- title: Always on Agents (Autopilot): Spec
- source_url: repo:.scratch/always-on-agents/spec.md@abb81a62a
- source_type: internal-doc
- publisher: Minimap
- published: 2026-12-13
- retrieved: 2026-12-14
- evidence_class: verified-fact
- origin_key: repo:.scratch/always-on-agents/spec.md@abb81a62a
- duplicate_of: E-039
- confidence: high
- status: current
- iteration: ITER-01
- observed: Z. 10 "Sie erscheinen im Session-Raster, im Session-Baum und in der Worktree-Ansicht wie jede andere."; Z. 18 "**Geplant, nicht gebaut:** Worktrees aus der App"; Q7 "Ticket in der Prüfspalte ... Worktree und Branch bleiben, kein Merge, kein Aufräumen."; Q21 Ergebnisse "*in Prüfung*, *Check rot*, *braucht dich*, *hängengeblieben*"; Q37 "räumt seinen Worktree im Reiter „Worktrees“ auf".
- interpretation: Der Autopilot setzt die Worktree-Ansicht als Ort seiner Sessions und den Reiter fürs Aufgeben voraus.
- limitations: Z. 18 ist gegenüber den Tickets veraltet.

### E-081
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

### E-082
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

### E-083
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

### E-084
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

### E-085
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

### E-086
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

### E-087
- title: WorktreeView, WorktreeState und worktreeState
- source_url: repo:src/shared/git/worktrees.ts@abb81a62a
- source_type: source-code
- publisher: Minimap
- published: 2026-12-13
- retrieved: 2026-12-14
- evidence_class: verified-fact
- origin_key: repo:src/shared/git/worktrees.ts@abb81a62a
- duplicate_of: none
- confidence: high
- status: current
- iteration: ITER-01
- observed: `WorktreeView` mit Feldern path, branch, base, owner, state, since, lockedByOther?, behind?, head?, offBase? { mainBranch }, unprepared?; `WorktreeState` = clean | dirty | ahead{commits} | merged{squash?} | missing; „`null`: nicht festgestellt“.
- interpretation: Die Daten für Zustand und Sperre je Worktree sind im Renderer vorhanden.
- limitations: Typen, kein Laufzeitstand geprüft.

### E-088
- title: Angebote und Sperrwörter je Worktree
- source_url: repo:src/renderer/src/sessions/worktree-offers.ts@abb81a62a
- source_type: source-code
- publisher: Minimap
- published: 2026-12-13
- retrieved: 2026-12-14
- evidence_class: verified-fact
- origin_key: repo:src/renderer/src/sessions/worktree-offers.ts@abb81a62a
- duplicate_of: none
- confidence: high
- status: current
- iteration: ITER-01
- observed: `WorktreeOffers { cleanUp, remove, holds, held, prepare, prepareHeld }`; `mergeNext`: „Ticket erledigt, Commits nicht zusammengeführt (Q17): „Zusammenführen …“ ist der nächste Schritt.“; `headerActions` filtert gesperrte Einträge ohne Wort.
- interpretation: Sperrgründe als Wort und Teile des nächsten Schritts sind schon reine Funktionen.
- limitations: Verteilte Regeln, kein einzelner „nächster Schritt“.

### E-089
- title: cleanUpOffer, removeOffer, ticketDone
- source_url: repo:src/shared/git/worktree-cleanup.ts@abb81a62a
- source_type: source-code
- publisher: Minimap
- published: 2026-12-13
- retrieved: 2026-12-14
- evidence_class: verified-fact
- origin_key: repo:src/shared/git/worktree-cleanup.ts@abb81a62a
- duplicate_of: none
- confidence: high
- status: current
- iteration: ITER-01
- observed: `cleanUpOffer`: „if (state?.kind !== 'merged') return 'none'; if (!baseCheckedOut) return 'elsewhere'; return sessions > 0 || terminals > 0 ? 'blocked' : 'offered'“. Ebenso gelesen: src/shared/git/worktree-remove.ts (`removeOffer`), src/shared/git/worktree-preselect.ts (`ticketDone`).
- interpretation: Die Sperrgründe sind eine geschlossene Menge (Sessions, Terminals, Basis woanders).
- limitations: Drei Dateien unter einer Kandidatur zusammengefasst.

### E-090
- title: WorktreeDetails und Store der Ansicht
- source_url: repo:src/renderer/src/stores/worktree-details.ts@abb81a62a
- source_type: source-code
- publisher: Minimap
- published: 2026-12-13
- retrieved: 2026-12-14
- evidence_class: verified-fact
- origin_key: repo:src/renderer/src/stores/worktree-details.ts@abb81a62a
- duplicate_of: none
- confidence: high
- status: current
- iteration: ITER-01
- observed: Store hält `shown: { path: string | null; read }`, „einmal gelesen, beide lesen es hier“; `WorktreeDetails` (src/shared/git/worktree-details.ts) mit head, locked, ahead, behind, commits (≤100), files (≤500, mit added/deleted), fileCount, uncommitted (change inkl. 'conflict', staging).
- interpretation: Details gibt es für genau einen Worktree; Konflikte im Ordner sind erkennbar.
- limitations: keine.

### E-091
- title: ADR 0016 Git nur für Worktrees
- source_url: repo:docs/adr/0016-git-nur-fuer-worktrees.md@abb81a62a
- source_type: internal-doc
- publisher: Minimap
- published: 2026-12-13
- retrieved: 2026-12-14
- evidence_class: verified-fact
- origin_key: repo:docs/adr/0016-git-nur-fuer-worktrees.md@abb81a62a
- duplicate_of: E-068
- confidence: high
- status: current
- iteration: ITER-01
- observed: „Neue Git-Befehle für einen neuen Zweck brauchen ein neues ADR.“; zur Ansicht: „Sie läuft nur, wenn die Ansicht offen ist und der Beobachter eine Änderung meldet, nie in einem eigenen Abstand“; „Kein Commit, kein Merge, kein Push, kein Rebase“.
- interpretation: Konfliktvorschau wäre ein neuer Befehl, PR/Remote ein neuer Zweck; Details je Reiterzeile widersprächen dem Wortlaut.
- limitations: Entscheidung vom 10. Dezember 2026.

### E-092
- title: WorktreeTop.vue: Kopf mit Aktionen und mergeIsNext
- source_url: repo:src/renderer/src/components/sessions/WorktreeTop.vue@abb81a62a
- source_type: source-code
- publisher: Minimap
- published: 2026-12-13
- retrieved: 2026-12-14
- evidence_class: verified-fact
- origin_key: repo:src/renderer/src/components/sessions/WorktreeTop.vue@abb81a62a
- duplicate_of: none
- confidence: high
- status: current
- iteration: ITER-01
- observed: `showMerge` über `mergeable({ missing, merged })`; `actionsOf` aus `headerActions(heldLabels(...))`; `mergeIsNext` aus `mergeNext(worktree, workflow.tickets)`; beim Hauptordner (`path === null`) keine Aktionen, Branch aus `useGitBranchStore`. WorktreeMainRow.vue zeigt nur Branch und Zahl der Sessions.
- interpretation: Der Hauptordner hat keinen `WorktreeView`; seine Form muss aus Branch, offenen Änderungen und der Liste der Worktrees kommen.
- limitations: keine.

### E-093
- title: SessionOverview.vue: Worktree-Ansicht als Modus des Rasters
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
- observed: Z. 101-108 „In der Ansicht eines Worktrees bleiben die Kacheln der anderen nur unsichtbar, samt Terminal.“; Z. 301-304 `.raster > .filtered-out { display: none; }`; Z. 268-274 `WorktreeDetails` und `WorktreeEnded` nach `.raster`; Z. 289-292 `.overview.hidden { visibility: hidden; }`; 350 Zeilen.
- interpretation: Umordnen in der Vorlage ist billig; das Raster muss eine Instanz bleiben.
- limitations: Nicht im laufenden Programm geprüft.

### E-094
- title: EnvironmentTerminals.vue: Terminals im Parkplatz, Teleport ans Ziel
- source_url: repo:src/renderer/src/components/frame/EnvironmentTerminals.vue@abb81a62a
- source_type: source-code
- publisher: Minimap
- published: 2026-12-13
- retrieved: 2026-12-14
- evidence_class: verified-fact
- origin_key: repo:src/renderer/src/components/frame/EnvironmentTerminals.vue@abb81a62a
- duplicate_of: none
- confidence: high
- status: current
- iteration: ITER-01
- observed: `targetOf(id)`: Seitenleiste, sonst Feld, sonst `props.tileSlots.get(id)`; „Dasselbe Terminal zieht zwischen Kachel, Feld und Seitenleiste um.“; `.parking { width: 0; height: 0; visibility: hidden }`. EnvironmentView.vue Z. 94-96 `setSlot`: setzt oder löscht je Schlüssel.
- interpretation: Ein Slot je Session-ID; ein zweiter Ort braucht eine Vorrangregel.
- limitations: keine.

### E-095
- title: SessionTile.vue: Slot-Meldung und Sichtbarkeit
- source_url: repo:src/renderer/src/components/sessions/SessionTile.vue@abb81a62a
- source_type: source-code
- publisher: Minimap
- published: 2026-12-13
- retrieved: 2026-12-14
- evidence_class: verified-fact
- origin_key: repo:src/renderer/src/components/sessions/SessionTile.vue@abb81a62a
- duplicate_of: none
- confidence: high
- status: current
- iteration: ITER-01
- observed: Z. 78-88 `watch([slot, id]) → emit('slot', id, element)`, `onUnmounted → emit('slot', id, undefined)`; Z. 90-94 „Sichtbare Kacheln hängen vor den übrigen an (`attach-queue.ts`)“ mit `IntersectionObserver`.
- interpretation: Zwei Kacheln derselben Session kollidieren; Kacheln unter dem Falz hängen später an.
- limitations: Verhalten bei Kollision abgeleitet, nicht getestet.

### E-096
- title: TerminalPane.vue und use-session-terminal-fit.ts: Anpassen beim Umzug
- source_url: repo:src/renderer/src/components/terminal/TerminalPane.vue@abb81a62a
- source_type: source-code
- publisher: Minimap
- published: 2026-12-13
- retrieved: 2026-12-14
- evidence_class: verified-fact
- origin_key: repo:src/renderer/src/components/terminal/TerminalPane.vue@abb81a62a
- duplicate_of: none
- confidence: medium
- status: current
- iteration: ITER-01
- observed: Z. 478 `<Teleport :to="target" :disabled="!target">`; `props.target` in `useTerminalFocus`; `fit()` und `resizes.request` → `api.terminal.resize`.
- interpretation: Jeder Umzug führt zu fit und ggf. PTY-Resize.
- limitations: Nur per grep gelesen.

### E-097
- title: Commit worktree-management/09 (Reiter + Ansicht im Raster)
- source_url: repo:30a4e1a61@abb81a62a
- source_type: source-code
- publisher: Minimap
- published: 2026-12-10
- retrieved: 2026-12-14
- evidence_class: verified-fact
- origin_key: repo:30a4e1a61@abb81a62a
- duplicate_of: none
- confidence: high
- status: current
- iteration: ITER-01
- observed: 11 Dateien, +1654/−14; mit Folgecommits bis fc747861e (09:10–09:32): 16 Dateien, +1747/−18.
- interpretation: Vergleichsgröße für Reiter + Ansicht.
- limitations: Commit-Zeiten zeigen nicht den Beginn der Arbeit.

### E-098
- title: docs/architecture.md: Schichten, fallow, max-lines
- source_url: repo:docs/architecture.md@abb81a62a
- source_type: internal-doc
- publisher: Minimap
- published: 2026-12-13
- retrieved: 2026-12-14
- evidence_class: verified-fact
- origin_key: repo:docs/architecture.md@abb81a62a
- duplicate_of: none
- confidence: high
- status: current
- iteration: ITER-01
- observed: Z. 84 reine Module ohne vue/pinia; Z. 145 „jede Funktion über einer Schwelle für Komplexität oder CRAP“ blockiert; Z. 147 „mehr als 400 Codezeilen je Datei unter `src/` … als Fehler“.
- interpretation: Neubau muss entlang von Kindkomponenten und reinen Modulen geschnitten werden.
- limitations: keine.

### E-099
- title: Commit worktree-management/16 (Details der Ansicht)
- source_url: repo:d9447363d@abb81a62a
- source_type: source-code
- publisher: Minimap
- published: 2026-12-11
- retrieved: 2026-12-14
- evidence_class: verified-fact
- origin_key: repo:d9447363d@abb81a62a
- duplicate_of: none
- confidence: high
- status: current
- iteration: ITER-01
- observed: 23 Dateien, +1245/−81: Hauptprozess (worktree-details.ts, worktree-watch.ts), Vertrag, 7 Komponenten, Store, Composable, i18n de/en, E2E +48, zwei Unit-Tests (177 + 122 Zeilen).
- interpretation: Zweite Vergleichsgröße; enthält Hauptprozess-Anteil, den ein reiner UI-Neubau nicht hat.
- limitations: keine.

### E-100
- title: Bestand und Churn der Worktree-Oberfläche
- source_url: repo:src/renderer/src/components/sessions@abb81a62a
- source_type: source-code
- publisher: Minimap
- published: 2026-12-13
- retrieved: 2026-12-14
- evidence_class: research-observation
- origin_key: repo:src/renderer/src/components/sessions@abb81a62a
- duplicate_of: none
- confidence: high
- status: current
- iteration: ITER-01
- observed: wc -l: SessionOverview 350, WorktreeTop 186, WorktreeMeta 93, WorktreeFacts 113, WorktreeDetails 98, WorktreeList 282, WorktreeItem 312, WorktreeMainRow 84, WorktreeListSection 44, WorktreeEnded 94; src/renderer/src/sessions/worktree-*.ts 767 Zeilen; Tests WorktreeDetails 179, WorktreeList 383, WorktreeMergePicker 75, WorktreeSwitch 69, WorktreeTop 117; tests/e2e/fake/23-worktrees.e2e.mjs 471 Zeilen, 11 Fälle; `git log --oneline -- Worktree*.vue` = 50 Commits zwischen 2026-12-10 und 2026-12-13.
- interpretation: Hoher Churn; der Neubau ersetzt einen frischen, oft nachgebesserten Bestand.
- limitations: Zeilen inkl. Kommentare und Stile.

### E-101
- title: Negativbefund: keine Daten zu Konflikten, Remote, PR, CI
- source_url: repo:src/shared/git/worktree-details.ts@abb81a62a
- source_type: source-code
- publisher: Minimap
- published: 2026-12-13
- retrieved: 2026-12-14
- evidence_class: research-observation
- origin_key: repo:src/shared/git/worktree-details.ts@abb81a62a
- duplicate_of: none
- confidence: high
- status: current
- iteration: ITER-01
- observed: Geprüft am 2026-12-14 @abb81a62a: `WorktreeDetails`, `WorktreeView` (src/shared/git/worktrees.ts) und die Befehlsliste in ADR 0016 nennen weder `merge-tree`, Upstream, `origin`, Push, Pull Request noch CI.
- interpretation: Solche IA-Elemente bräuchten neue Git-Daten oder einen neuen Zweck.
- limitations: Andere Bereiche (verified-delivery) nicht durchsucht.

### E-102
- title: WorktreeTop.vue: Kopf der Worktree-Ansicht
- source_url: repo:src/renderer/src/components/sessions/WorktreeTop.vue@abb81a62a
- source_type: source-code
- publisher: Minimap
- published: 2026-12-12
- retrieved: 2026-12-14
- evidence_class: verified-fact
- origin_key: repo:src/renderer/src/components/sessions/WorktreeTop.vue@abb81a62a
- duplicate_of: E-092
- confidence: high
- status: current
- iteration: ITER-01
- observed: Template-Reihenfolge: `p.trail` („Alle Sessions › Name“), `h1` mit Icon und Name, `div.list-buttons` mit Merge (`:class="{ emphasised: mergeIsNext }"`, `:disabled="!store.offers.merge"`), Explorer (`:disabled="missing"`), Terminal (`:disabled="missing || !store.offers.shell"`), `actionsOf`; dann WorktreeMeta, WorktreeFacts, StatusCounts. Kommentar: „ist ‚Zusammenführen …‘ hervorgehoben, ohne Primärknopf (höchstens einer je Ansicht)“; „Der Fokus landet auf der Überschrift, wenn die Ansicht kommt.“
- interpretation: Gleichrangige Knopfreihe, eine Hervorhebung, H1 als Fokusziel.
- limitations: Code-Lesung, nicht am laufenden Programm; Stand main, implemented-unreleased (E-009).

### E-103
- title: WorktreeItem.vue: Eintrag im Reiter
- source_url: repo:src/renderer/src/components/sessions/WorktreeItem.vue@abb81a62a
- source_type: source-code
- publisher: Minimap
- published: 2026-12-12
- retrieved: 2026-12-14
- evidence_class: verified-fact
- origin_key: repo:src/renderer/src/components/sessions/WorktreeItem.vue@abb81a62a
- duplicate_of: none
- confidence: high
- status: current
- iteration: ITER-01
- observed: „Name mit ⋯, Zustand · Besitzer, `Branch ← Basis`, höchstens zwei Sessions … und ‚+n‘“; `<li class="worktree-item side-row" :tabindex="active ? 0 : -1" :aria-label="label" :aria-current="current ? 'page' : undefined">`; innere Knöpfe `tabindex="-1"`; Knopf „Aufräumen“ mit `:disabled="offer.held"`.
- interpretation: Index-Zeile mit Kurzform des Kopfs; Aktion nur Aufräumen; `li` ohne Rolle.
- limitations: Code-Lesung; implemented-unreleased.

### E-104
- title: WorktreeList.vue: Reiter „Worktrees“
- source_url: repo:src/renderer/src/components/sessions/WorktreeList.vue@abb81a62a
- source_type: source-code
- publisher: Minimap
- published: 2026-12-12
- retrieved: 2026-12-14
- evidence_class: verified-fact
- origin_key: repo:src/renderer/src/components/sessions/WorktreeList.vue@abb81a62a
- duplicate_of: none
- confidence: high
- status: current
- iteration: ITER-01
- observed: „die Anzahl, dann der Hauptordner als schmale Zeile (zählt nicht mit, ohne Menü, Q29), die Worktrees neueste zuerst und darunter ‚Zusammengeführt (n)‘“; „Die Liste ist eine Tab-Stelle: ↑/↓, Pos1/Ende wandern, Enter öffnet die Ansicht, Umschalt+F10 oder die Kontextmenü-Taste das Menü ⋯, ebenso Rechtsklick“.
- interpretation: Index mit Tastaturbedienung; Ordnung nach Anlage.
- limitations: Code-Lesung; implemented-unreleased.

### E-105
- title: WorktreeMainRow.vue: Hauptordner im Reiter
- source_url: repo:src/renderer/src/components/sessions/WorktreeMainRow.vue@abb81a62a
- source_type: source-code
- publisher: Minimap
- published: 2026-12-12
- retrieved: 2026-12-14
- evidence_class: verified-fact
- origin_key: repo:src/renderer/src/components/sessions/WorktreeMainRow.vue@abb81a62a
- duplicate_of: none
- confidence: high
- status: current
- iteration: ITER-01
- observed: „eine schmale Zeile mit Branch und Zahl der Sessions, ohne Menü“; Inhalt: Ordner-Icon, „Hauptordner“, Branch, Zahl (`aria-hidden`), `aria-label` „Hauptordner, <branch>, n Sessions“.
- interpretation: Hauptordner hat im Reiter schon eine eigene, knappe Gestalt.
- limitations: Code-Lesung; implemented-unreleased.

### E-106
- title: worktree-facts.ts: Zustandstext für Reiter und Kopf
- source_url: repo:src/renderer/src/sessions/worktree-facts.ts@abb81a62a
- source_type: source-code
- publisher: Minimap
- published: 2026-12-12
- retrieved: 2026-12-14
- evidence_class: verified-fact
- origin_key: repo:src/renderer/src/sessions/worktree-facts.ts@abb81a62a
- duplicate_of: none
- confidence: high
- status: current
- iteration: ITER-01
- observed: `worktreeStateText`: „bei Commits voraus und erledigtem Ticket ‚Ticket erledigt · n Commits voraus‘ (Q17), dazu ‚Basis n neuer‘ … bei ‚fehlt‘ mit fremder Sperre ‚fehlt · fremd gesperrt‘; zusammengeführt, aber der Hauptordner steht nicht auf der Basis … ‚zusammengeführt in main · Hauptordner auf feature-x‘ … dahinter ‚nicht vorbereitet‘“. WorktreeMeta.vue entfernt `behind` („Ohne ‚Basis n neuer‘: Den Abstand zur Basis nennt die Zeile darunter als ‚n Commits zurück‘“).
- interpretation: Zusammengesetzte Zustandswörter; Abstand zur Basis zweifach benannt.
- limitations: Code-Lesung; implemented-unreleased.

### E-107
- title: worktrees.ts: Rangfolge der Zustände
- source_url: repo:src/shared/git/worktrees.ts@abb81a62a
- source_type: source-code
- publisher: Minimap
- published: 2026-12-12
- retrieved: 2026-12-14
- evidence_class: verified-fact
- origin_key: repo:src/shared/git/worktrees.ts@abb81a62a
- duplicate_of: E-087
- confidence: high
- status: current
- iteration: ITER-01
- observed: Zeilen 128-135: `if (!folder) return { kind: 'missing' }` … `if (changes > 0) return { kind: 'dirty' }` … `if (ahead > 0) return squash ? { kind: 'merged', squash: true } : { kind: 'ahead', commits: ahead }`.
- interpretation: „offene Änderungen“ verdrängt „n Commits voraus“ im Zustandswort.
- limitations: Code-Lesung; implemented-unreleased.

### E-108
- title: worktree-offers.ts: Angebote, Sperrwort, Kopf-Aktionen
- source_url: repo:src/renderer/src/sessions/worktree-offers.ts@abb81a62a
- source_type: source-code
- publisher: Minimap
- published: 2026-12-12
- retrieved: 2026-12-14
- evidence_class: verified-fact
- origin_key: repo:src/renderer/src/sessions/worktree-offers.ts@abb81a62a
- duplicate_of: E-088
- confidence: high
- status: current
- iteration: ITER-01
- observed: „Die eine Regel ‚gesperrt → Name mit Wort‘ für Menü ⋯, Reiter und Kopf der Ansicht“; `withHeld` → „Aufräumen · 1 Session läuft“; `mergeNext`: `state?.kind === 'ahead' && ticketDone(...)`; `headerActions`: „Ein gesperrter Eintrag steht nur da, wenn ein Wort sagt, warum“; Sperrgründe aus `worktreeHolds(running, openShells)` (Sessions, Terminals). Dazu `cleanUpOffer` (shared/git/worktree-cleanup.ts): nur bei `merged`, `elsewhere` ohne Basis im Hauptordner; `removeOffer` (worktree-remove.ts): `REMOVABLE = ['clean', 'ahead']`, bei `merged` nur ohne Basis im Hauptordner.
- interpretation: Der nächste Schritt und sein Sperrgrund sind aus vorhandenen Regeln eindeutig ableitbar.
- limitations: Code-Lesung; implemented-unreleased.

### E-109
- title: worktree-menu-commands.ts: Menü ⋯ und Sichtbarkeit
- source_url: repo:src/shared/worktree-menu-commands.ts@abb81a62a
- source_type: source-code
- publisher: Minimap
- published: 2026-12-12
- retrieved: 2026-12-14
- evidence_class: verified-fact
- origin_key: repo:src/shared/worktree-menu-commands.ts@abb81a62a
- duplicate_of: none
- confidence: high
- status: current
- iteration: ITER-01
- observed: Einträge in Reihenfolge: open-folder, open-terminal, prepare, copy-path, merge (`enabled: mergeable(s) && s.offers.merge`), clean-up (`danger: true`), remove („Nie stumm gesperrt“), remove-entry; `mergeable = present(s) && !s.merged`.
- interpretation: „Zusammenführen …“ ist bei sauber und offene Änderungen aktiv; destruktive Einträge markiert.
- limitations: Code-Lesung; implemented-unreleased.

### E-110
- title: i18n de/environment.ts: Zustands- und Detailwörter
- source_url: repo:src/shared/i18n/de/environment.ts@abb81a62a
- source_type: source-code
- publisher: Minimap
- published: 2026-12-12
- retrieved: 2026-12-14
- evidence_class: verified-fact
- origin_key: repo:src/shared/i18n/de/environment.ts@abb81a62a
- duplicate_of: E-084
- confidence: high
- status: current
- iteration: ITER-01
- observed: states: „sauber“, „offene Änderungen“, „n Commits voraus“, „Ticket erledigt · n Commits voraus“, „Basis n neuer“, „zusammengeführt“, „zusammengeführt (Squash)“, „fehlt“, „fehlt · fremd gesperrt“, „nicht vorbereitet“; details: „Wird gelesen …“, „Worktree unbekannt“, „Git nicht lesbar“, „Commits“, „Geänderte Dateien“, „Offene Änderungen“, „Keine Commits“, „Keine Änderungen“, „n Commits zurück“, „gesperrt“; view: „n beendet“. Englisch entsprechend in en/environment.ts („uncommitted changes“, „base n ahead“ …).
- interpretation: Geschlossener Wortschatz; zwei Wörter für den Basisabstand.
- limitations: Code-Lesung.

### E-111
- title: i18n de/sidebar.ts: Reiter, Menü, Rückfragen
- source_url: repo:src/shared/i18n/de/sidebar.ts@abb81a62a
- source_type: source-code
- publisher: Minimap
- published: 2026-12-12
- retrieved: 2026-12-14
- evidence_class: verified-fact
- origin_key: repo:src/shared/i18n/de/sidebar.ts@abb81a62a
- duplicate_of: none
- confidence: high
- status: current
- iteration: ITER-01
- observed: worktreeList: „Hauptordner“, „Kein Git“, „Keine Worktrees“, „Zusammengeführt (n)“, „ohne Besitzer“, „+n“, held „1 Session läuft“, „1 Terminal offen“; menu „Zusammenführen …“, „Aufräumen“, „Eintrag entfernen …“, „Worktree entfernen …“, „Vorbereiten“; cleanUpDialog failed „Der Hauptordner steht nicht auf der Basis. Nichts wurde entfernt.“
- interpretation: Sperrwörter und Rückfragen vorhanden; Basis im Hauptordner ist ein Aufräum-Kriterium.
- limitations: Code-Lesung.

### E-112
- title: main/git/worktree-details.ts: Details des Hauptordners
- source_url: repo:src/main/git/worktree-details.ts@abb81a62a
- source_type: source-code
- publisher: Minimap
- published: 2026-12-12
- retrieved: 2026-12-14
- evidence_class: verified-fact
- origin_key: repo:src/main/git/worktree-details.ts@abb81a62a
- duplicate_of: none
- confidence: high
- status: current
- iteration: ITER-01
- observed: „Der Hauptordner (Q29): Er hat keine Basis, also nur seinen Commit und was offen ist.“ Rückgabe: `head`, `locked: false`, `ahead: null`, `behind: null`, `commits: null`, `files: null`, `uncommitted: status.files`.
- interpretation: Faktenzeile des Hauptordners zeigt nur HEAD und Ordner.
- limitations: Code-Lesung; implemented-unreleased.

### E-113
- title: Clickdummy Worktrees: Worktree-Ansicht
- source_url: repo:.scratch/worktree-management/prototype/worktrees/clickdummy.html@abb81a62a
- source_type: internal-doc
- publisher: Minimap
- published: 2026-12-10
- retrieved: 2026-12-14
- evidence_class: research-observation
- origin_key: repo:.scratch/worktree-management/prototype/worktrees/clickdummy.html@abb81a62a
- duplicate_of: none
- confidence: high
- status: current
- iteration: ITER-01
- observed: Zeilen 1080-1105: actions Merge, Explorer, Terminal, Aufräumen; `p.wt-view-meta` mit Zustand · Besitzer · Branch ← Basis (Hauptordner nur Branch); `ul.counts`; `div.raster`. Keine Faktenzeile, keine Commit- oder Dateilisten. README: „Ein Klick auf einen Worktree im Reiter öffnet rechts seine Ansicht: seine Sessions, Kopf mit Zustand, Besitzer und Branch, Aktionen und ‚Neue Session‘ in diesem Worktree.“
- interpretation: Die Ansicht war als Session-Ansicht entworfen; Git-Inhalte später angebaut.
- limitations: Prototyp, nicht im Browser geöffnet, nur Quelltext gelesen.

### E-114
- title: GLOSSARY.md: Worktree, Basis, Autopilot
- source_url: repo:GLOSSARY.md@abb81a62a
- source_type: internal-doc
- publisher: Minimap
- published: 2026-12-12
- retrieved: 2026-12-14
- evidence_class: verified-fact
- origin_key: repo:GLOSSARY.md@abb81a62a
- duplicate_of: E-044
- confidence: high
- status: current
- iteration: ITER-01
- observed: Basis: „Der Branch, von dem ein Worktree abzweigt und in den seine Arbeit zurückgeht; ab Werk der im Hauptordner ausgecheckte.“ Autopilot: „Minimap legt je Ticket einen Worktree an und startet darin einen Orchestrator; der Lauf endet in der Prüfspalte, ohne Merge.“
- interpretation: Prüfspalte ist der Einstieg in „Arbeit prüfen“; Hauptordner ist das Ziel der Rückkehr.
- limitations: Glossar beschreibt Absicht.

### E-115
- title: worktree-preselect.ts: ticketDone
- source_url: repo:src/shared/git/worktree-preselect.ts@abb81a62a
- source_type: source-code
- publisher: Minimap
- published: 2026-12-12
- retrieved: 2026-12-14
- evidence_class: verified-fact
- origin_key: repo:src/shared/git/worktree-preselect.ts@abb81a62a
- duplicate_of: none
- confidence: high
- status: current
- iteration: ITER-01
- observed: `export function ticketDone(owner, tickets): boolean { const own = tickets.find(...); return !!own && isClosed(own) }`
- interpretation: Nur „geschlossen“ zählt, nicht „in Prüfung“.
- limitations: Code-Lesung; `isClosed` nicht im Detail gelesen.

### E-116
- title: WorktreeEnded.vue: beendete Sessions unter dem Raster
- source_url: repo:src/renderer/src/components/sessions/WorktreeEnded.vue@abb81a62a
- source_type: source-code
- publisher: Minimap
- published: 2026-12-12
- retrieved: 2026-12-14
- evidence_class: verified-fact
- origin_key: repo:src/renderer/src/components/sessions/WorktreeEnded.vue@abb81a62a
- duplicate_of: none
- confidence: high
- status: current
- iteration: ITER-01
- observed: „Das Raster zeigt wie ‚Alle Sessions‘ nur, was läuft; ein zusammengeführter Worktree hat oft nur noch beendete. Zeilen wie im Session-Baum, das Statuswort im zugänglichen Namen (Q32).“ `<section aria-labelledby>` mit `h2` „n beendet“.
- interpretation: Kompakte Session-Zeilen existieren bereits als Muster.
- limitations: Code-Lesung.

### E-117
- title: NN/g: Progressive Disclosure
- source_url: https://www.nngroup.com/articles/progressive-disclosure/
- source_type: research-publication
- publisher: Nielsen Norman Group
- published: 2006-12-03
- retrieved: 2026-12-14
- evidence_class: research-observation
- origin_key: https://nngroup.com/articles/progressive-disclosure/
- duplicate_of: none
- confidence: medium
- status: current
- iteration: ITER-01
- observed: „Progressive disclosure defers advanced or rarely used features to a secondary screen.“ Sinngemäß: Häufig Gebrauchtes gehört auf die erste Ebene, die Liste soll nicht so lang sein, dass sie den Fokus verwässert.
- interpretation: Stützt einen Stand-Block oben und Werkzeugaktionen eine Ebene tiefer.
- limitations: Gelesen über eine Zusammenfassung des Abrufwerkzeugs; nur der Satz in Anführungszeichen ist wörtlich. Allgemeine Leitlinie, älter als das Zeitfenster, aber zeitlos (Prinzip, keine Fähigkeit).

### E-118
- title: NN/g: Visual Hierarchy in UX
- source_url: https://www.nngroup.com/articles/visual-hierarchy-ux-definition/
- source_type: research-publication
- publisher: Nielsen Norman Group
- published: 2021-01-17
- retrieved: 2026-12-14
- evidence_class: research-observation
- origin_key: https://nngroup.com/articles/visual-hierarchy-ux-definition/
- duplicate_of: none
- confidence: medium
- status: current
- iteration: ITER-01
- observed: Visuelle Hierarchie ordnet Elemente so, dass das Auge sie „in the order of intended importance“ aufnimmt; zu gleichgewichteten Seiten: „Few users will be willing to spend time parsing through this visual clutter.“
- interpretation: Gleichgewichtete Knopfreihe und gestapelte Blöcke widersprechen dem.
- limitations: Zusammenfassung des Abrufwerkzeugs; nur Anführungszeichen wörtlich.

### E-119
- title: NN/g: Button States Communicate Interaction
- source_url: https://www.nngroup.com/articles/button-states-communicate-interaction/
- source_type: research-publication
- publisher: Nielsen Norman Group
- published: 2025-04-25
- retrieved: 2026-12-14
- evidence_class: research-observation
- origin_key: https://nngroup.com/articles/button-states-communicate-interaction/
- duplicate_of: none
- confidence: medium
- status: current
- iteration: ITER-01
- observed: „This state indicates that the button's action is unavailable — the button can't currently be clicked or tapped.“ „Disabled button states should also have the ARIA-disabled: true attribute added to the code. This attribute will allow the button to still receive tab focus but will indicate to screen readers that the button is inactive.“
- interpretation: Gesperrter Knopf mit Sperrwort sollte fokussierbar bleiben. Die Seite sagt nichts dazu, den Grund zu nennen; das Muster „Name · Wort“ ist Minimaps eigenes.
- limitations: Zusammenfassung des Abrufwerkzeugs; Anführungszeichen wörtlich.

### E-120
- title: GitHub Changelog: New pull request Overview page (public preview)
- source_url: https://github.blog/changelog/2026-11-05-new-pull-request-overview-page-in-public-preview/
- source_type: release-notes
- publisher: GitHub
- published: 2026-11-05
- retrieved: 2026-12-14
- evidence_class: verified-fact
- origin_key: https://github.blog/changelog/2026-11-05-new-pull-request-overview-page-in-public-preview
- duplicate_of: E-061
- confidence: high
- status: current
- iteration: ITER-01
- observed: „Today, we’re introducing the Overview page as an opt-in public preview“; „brings merge status and next available actions to the top of the page in a compact readiness summary“; Merge-Box neu gestaltet, „show the same information in less than half the space“; „Address what’s blocking: Take action to move the pull request forward, such as updating your branch.“
- interpretation: Vergleichsprodukt rückt Bereitschaft und nächsten Schritt nach oben; Fähigkeit `partially-available` (opt-in Vorschau), Stand 2026-12-14.
- limitations: Abgerufen über Weiterleitung auf blog.github.com; Zusammenfassung des Abrufwerkzeugs, Anführungszeichen wörtlich; Vorschau, nicht allgemein verfügbar; kein Screenshot ausgewertet.

### E-121
- title: GitHub Changelog: Improved pull request merge experience GA
- source_url: https://github.blog/changelog/2025-03-04-improved-pull-request-merge-experience-is-now-generally-available/
- source_type: release-notes
- publisher: GitHub
- published: 2025-03-04
- retrieved: 2026-12-14
- evidence_class: verified-fact
- origin_key: https://github.blog/changelog/2025-03-04-improved-pull-request-merge-experience-is-now-generally-available
- duplicate_of: E-060
- confidence: high
- status: current
- iteration: ITER-01
- observed: „checks are now grouped by status with failing checks prioritized at the top of the list“.
- interpretation: Sperrendes zuerst; Fähigkeit `available` seit 2025-03-04.
- limitations: Zusammenfassung des Abrufwerkzeugs; die Seite beschreibt die Darstellung der Sperre am Knopf nicht.

### E-122
- title: GitHub Docs: Merging a pull request (Gegenprobe)
- source_url: https://docs.github.com/en/pull-requests/collaborating-with-pull-requests/incorporating-changes-from-a-pull-request/merging-a-pull-request
- source_type: first-party-docs
- publisher: GitHub
- published: unknown
- retrieved: 2026-12-14
- evidence_class: research-observation
- origin_key: https://docs.github.com/en/pull-requests/collaborating-with-pull-requests/incorporating-changes-from-a-pull-request/merging-a-pull-request
- duplicate_of: E-059
- confidence: medium
- status: current
- iteration: ITER-01
- observed: Merge-Steuerung „at the bottom of the pull request“; „You can't merge a draft pull request.“ Die Seite beschreibt keinen gesperrten Zustand und kein Sperrwort am Knopf.
- interpretation: Gegenprobe ohne Befund: Die Doku belegt das Muster „gesperrt mit Grund“ bei GitHub nicht; ältere Lage der Merge-Box unten, die neue Übersicht (E-120) rückt sie nach oben.
- limitations: Zusammenfassung des Abrufwerkzeugs; Seite ohne Datum.

### E-123
- title: W3C WAI-ARIA APG: Breadcrumb Pattern
- source_url: https://www.w3.org/WAI/ARIA/apg/patterns/breadcrumb/
- source_type: first-party-docs
- publisher: W3C WAI
- published: unknown
- retrieved: 2026-12-14
- evidence_class: verified-fact
- origin_key: https://w3.org/WAI/ARIA/apg/patterns/breadcrumb/
- duplicate_of: none
- confidence: high
- status: current
- iteration: ITER-01
- observed: „Breadcrumb trail is contained within a navigation landmark region.“ „The landmark region is labelled via aria-label or aria-labelledby.“ „The link to the current page has aria-current set to page. If the element representing the current page is not a link, aria-current is optional.“
- interpretation: Rückweg der Ansicht ist ein `<p>`, keine benannte Navigation.
- limitations: Zusammenfassung des Abrufwerkzeugs; Anführungszeichen wörtlich.

### E-124
- title: worktree-list.ts: Ordnung und Session-Vorschau im Reiter
- source_url: repo:src/renderer/src/sessions/worktree-list.ts@abb81a62a
- source_type: source-code
- publisher: Minimap
- published: 2026-12-12
- retrieved: 2026-12-14
- evidence_class: verified-fact
- origin_key: repo:src/renderer/src/sessions/worktree-list.ts@abb81a62a
- duplicate_of: none
- confidence: high
- status: current
- iteration: ITER-01
- observed: `worktreeSections`: `toSorted((a, b) => b.since - a.since)`, `open` ohne `merged`, `merged` getrennt; `sessionPreview`: nach `rasterRank(status)` und `lastActivity`, `PREVIEW_SESSIONS`; `sessionsIn` ohne archivierte und ohne entfernte Worktrees.
- interpretation: Reiter ordnet nach Anlage, Sessions nach Dringlichkeit.
- limitations: Code-Lesung.

### E-125
- title: W3C Understanding SC 4.1.3 Status Messages
- source_url: https://www.w3.org/WAI/WCAG22/Understanding/status-messages.html
- source_type: first-party-docs
- publisher: W3C WAI
- published: unknown
- retrieved: 2026-12-14
- evidence_class: verified-fact
- origin_key: https://w3.org/WAI/WCAG22/Understanding/status-messages.html
- duplicate_of: none
- confidence: high
- status: current
- iteration: ITER-01
- observed: „status messages can be programmatically determined through role or properties such that they can be presented to the user by assistive technologies without receiving focus“; Statusmeldung ist eine „change in content that is not a change of context“.
- interpretation: Ein Stand-Block, der sich durch Beobachter-Meldungen ändert, fällt darunter; das Öffnen der Ansicht nicht.
- limitations: Zusammenfassung des Abrufwerkzeugs; Anführungszeichen wörtlich.

### E-126
- title: ADR 0016 Minimap führt git aus, nur für Worktrees
- source_url: repo:docs/adr/0016-git-nur-fuer-worktrees.md@abb81a62a
- source_type: internal-doc
- publisher: Minimap
- published: 2026-12-13
- retrieved: 2026-12-14
- evidence_class: verified-fact
- origin_key: repo:docs/adr/0016-git-nur-fuer-worktrees.md@abb81a62a
- duplicate_of: E-068
- confidence: high
- status: current
- iteration: ITER-01
- observed: "Kein Commit, kein Merge, kein Push, kein Rebase: Zusammenführen tut der Nutzer oder eine Session, die er startet."; "aufräumen (`worktree remove` ohne `--force`, `branch -d` ...)"; "Neue Git-Befehle für einen neuen Zweck brauchen ein neues ADR."; Ansicht: "Sie läuft nur, wenn die Ansicht offen ist und der Beobachter eine Änderung meldet, nie in einem eigenen Abstand"; `--no-ext-diff`, `--no-textconv`, `--literal-pathspecs`; kein `fetch` in der Liste.
- interpretation: Grenze und Schutz von Aktionen sind im ADR festgelegt, nicht im Layout; Remote-Zustand ist ausgeschlossen.
- limitations: Beschreibt Entscheidung; Umsetzung per Code geprüft nur stichprobenartig.

### E-127
- title: git-worktree Dokumentation, remove und lock
- source_url: https://git-scm.com/docs/git-worktree
- source_type: first-party-docs
- publisher: Git project
- published: unknown
- retrieved: 2026-12-14
- evidence_class: verified-fact
- origin_key: https://git-scm.com/docs/git-worktree
- duplicate_of: none
- confidence: high
- status: current
- iteration: ITER-01
- observed: "Only clean worktrees (no untracked files and no modification in tracked files) can be removed. Unclean worktrees or ones with submodules can be removed with `--force`. The main worktree cannot be removed."
- interpretation: Ignorierte Dateien machen einen Worktree nicht unsauber; sie gehen beim Entfernen ohne Warnung von Git verloren.
- limitations: Aussage zu ignorierten Dateien ist Schluss aus dem Schweigen der Doku plus Minimaps Rückfrage (E-129); aktuelle Doku, Git-Version nicht angegeben.

### E-128
- title: Ticket 26 nicht verfolgte Dateien beim Entfernen
- source_url: tracker:worktree-management/26
- source_type: issue-tracker
- publisher: Minimap
- published: 2026-12-13
- retrieved: 2026-12-14
- evidence_class: verified-fact
- origin_key: tracker:worktree-management/26
- duplicate_of: none
- confidence: high
- status: current
- iteration: ITER-01
- observed: "Mit `status.showUntrackedFiles=no` ... löschen Aufräumen, „Worktree entfernen …“ und „Erneut versuchen“ nicht verfolgte Dateien ohne Warnung." (behoben, stage verify); "Git bietet weiterhin keine atomare Prüfung gegen einen externen Schreibzugriff nach dem letzten Status."
- interpretation: Datenverlust-Pfad ist geschlossen, ein Zeitfenster bleibt.
- limitations: stage verify, nicht von Hand mit Apple Git geprüft.

### E-129
- title: WorktreeCleanUpDialog und ignoredPreview
- source_url: repo:src/renderer/src/components/dialogs/WorktreeCleanUpDialog.vue@abb81a62a
- source_type: source-code
- publisher: Minimap
- published: 2026-12-13
- retrieved: 2026-12-14
- evidence_class: verified-fact
- origin_key: repo:src/renderer/src/components/dialogs/WorktreeCleanUpDialog.vue@abb81a62a
- duplicate_of: none
- confidence: high
- status: current
- iteration: ITER-01
- observed: Z. 36 `preview ... { branch; ignored: string[]; untracked: string[] }`; Z. 85-86 `ignoredPreview(... [...preview.value.untracked, ...preview.value.ignored])`; Z. 170-171 `<dt>{{ words.ignored }}</dt>` mit `ignored: 'Geht verloren'` (src/shared/i18n/de/sidebar.ts Z. 9); src/renderer/src/sessions/worktree-cleanup.ts Z. 21-24 "Die ersten ignorierten Dateien und wie viele danach noch kommen."
- interpretation: Die Rückfrage nennt ignorierte Dateien nur gekürzt; der Verlust ist sichtbar, aber leicht zu überlesen.
- limitations: Wert von IGNORED_SHOWN nicht gelesen.

### E-130
- title: worktree-offers.ts mergeNext und gemeinsame Regeln von Menü und Kopf
- source_url: repo:src/renderer/src/sessions/worktree-offers.ts@abb81a62a
- source_type: source-code
- publisher: Minimap
- published: 2026-12-13
- retrieved: 2026-12-14
- evidence_class: verified-fact
- origin_key: repo:src/renderer/src/sessions/worktree-offers.ts@abb81a62a
- duplicate_of: E-088
- confidence: high
- status: current
- iteration: ITER-01
- observed: Z. 71-77 "/** Ticket erledigt, Commits nicht zusammengeführt (Q17): „Zusammenführen …“ ist der nächste Schritt. */ export function mergeNext(...) { return worktree.state?.kind === 'ahead' && ticketDone(worktree.owner, tickets) }"; genutzt in WorktreeTop.vue Z. 75; `heldOf`, `heldLabels`, `headerActions`, `worktreeMenuState`.
- interpretation: Ein „nächster Schritt“ existiert schon und stützt sich nur auf Zustand + Ticket-Status.
- limitations: keine.

### E-131
- title: worktree-cleanup.ts / worktree-remove.ts frische Prüfung im Hauptprozess
- source_url: repo:src/main/git/worktree-cleanup.ts@abb81a62a
- source_type: source-code
- publisher: Minimap
- published: 2026-12-13
- retrieved: 2026-12-14
- evidence_class: verified-fact
- origin_key: repo:src/main/git/worktree-cleanup.ts@abb81a62a
- duplicate_of: none
- confidence: high
- status: current
- iteration: ITER-01
- observed: Z. 3 "Alles beginnt mit einem frischen `git worktree list`"; Z. 141-142 "Der Zustand des Worktrees wie im Beobachter (`stateOf`), aber frisch gezählt: ohne gemerkte Zahlen. export async function freshState("; worktree-remove.ts Z. 39 `const state = await freshState(...)`; Ticket 18: `stopIfFree` beendet nur frisch geprüft freie Sessions.
- interpretation: Aktionen hängen nicht an der (möglicherweise alten) Anzeige.
- limitations: Nur Kopf- und Grep-Stellen gelesen.

### E-132
- title: Ticket 10 Worktree zusammenführen über eine Session
- source_url: tracker:worktree-management/10
- source_type: issue-tracker
- publisher: Minimap
- published: 2026-12-11
- retrieved: 2026-12-14
- evidence_class: verified-fact
- origin_key: tracker:worktree-management/10
- duplicate_of: none
- confidence: high
- status: current
- iteration: ITER-01
- observed: "„Zusammenführen …“ im Reiter „Worktrees“ öffnet die Vorlagenauswahl mit der neuen eingebauten Vorlage „Worktree zusammenführen“, die eine Session im Worktree startet; Minimap selbst merged nie."; Vorlage: "Stand des Basis-Branches übernehmen, Konflikte lösen, prüfen, dann lokal mergen oder einen PR öffnen".
- interpretation: Das Versprechen hängt an der Vorlagenauswahl als Zwischenschritt.
- limitations: stage verify, unveröffentlicht.

### E-133
- title: Backlog verified-delivery (Integration, PR/CI-Status) nicht gebaut
- source_url: tracker:verified-delivery/01
- source_type: issue-tracker
- publisher: Minimap
- published: unknown
- retrieved: 2026-12-14
- evidence_class: research-observation
- origin_key: tracker:verified-delivery/01
- duplicate_of: none
- confidence: medium
- status: current
- iteration: ITER-01
- observed: `ls .scratch/verified-delivery/issues` @abb81a62a zeigt nur `01-umfang-klaeren.md`; Paket nennt verified-delivery als zugehöriges Backlog (Integration, PR/CI-Status).
- interpretation: Prüf-, PR- und CI-Status sind `planned`, nicht `released`; ein Bereitschaftsurteil hat heute keine Grundlage dafür.
- limitations: Ticketinhalt nicht gelesen, nur Ordnerinhalt.

### E-134
- title: worktree-watch.ts Beobachter mit Abfrage-Takt
- source_url: repo:src/main/git/worktree-watch.ts@abb81a62a
- source_type: source-code
- publisher: Minimap
- published: 2026-12-13
- retrieved: 2026-12-14
- evidence_class: verified-fact
- origin_key: repo:src/main/git/worktree-watch.ts@abb81a62a
- duplicate_of: none
- confidence: high
- status: current
- iteration: ITER-01
- observed: Z. 2-3 "je Fenster einer Umgebung ein `poll`, wie die Statusleiste (ADR 0017)"; Z. 50-56 "das nächste Nachsehen fünf Sekunden nach dem Ende des vorigen; ohne Änderung nach fünf Sekunden alle zehn, nach dreißig alle zwanzig"; `const CHECK_MS = 5_000`; `const PARALLEL = 4`; Z. 294 `followReflog(..., () => poller?.now())`.
- interpretation: Der Zustand im Reiter ist abgefragt mit wachsendem Abstand, Reflog holt vor.
- limitations: keine.

### E-135
- title: worktree-triggers.ts Reflog-Wächter
- source_url: repo:src/main/git/worktree-triggers.ts@abb81a62a
- source_type: source-code
- publisher: Minimap
- published: 2026-12-13
- retrieved: 2026-12-14
- evidence_class: verified-fact
- origin_key: repo:src/main/git/worktree-triggers.ts@abb81a62a
- duplicate_of: none
- confidence: high
- status: current
- iteration: ITER-01
- observed: "Ein Wächter über genau diese Dateien ersetzt kein Nachsehen, er holt es nur vor."; "Nicht beobachtet werden `index`, `objects`, `refs` und Sperrdateien"; "Ist `.git` kein Ordner ... beobachtet er nichts: Dann bleibt es beim Abfrage-Takt."
- interpretation: Neue offene Dateien ohne Commit erscheinen erst im nächsten Takt.
- limitations: keine.

### E-136
- title: use-worktree-details.ts und main worktree-details.ts
- source_url: repo:src/renderer/src/composables/use-worktree-details.ts@abb81a62a
- source_type: source-code
- publisher: Minimap
- published: 2026-12-13
- retrieved: 2026-12-14
- evidence_class: verified-fact
- origin_key: repo:src/renderer/src/composables/use-worktree-details.ts@abb81a62a
- duplicate_of: none
- confidence: high
- status: current
- iteration: ITER-01
- observed: "liest beim Öffnen und immer dann neu, wenn ein Beobachter eine Änderung meldet, nie in einem eigenen Abstand ... Verborgen (Vollbild, Seite) liest sie nicht; wieder sichtbar liest sie neu."; src/main/git/worktree-details.ts: "Was Git zu einem Teil nicht lesbar sagt, fehlt einzeln (`null`)".
- interpretation: Details folgen dem Takt des Beobachters; Teile können fehlen.
- limitations: keine.

### E-137
- title: Atlassian KB Squash-Merge zeigt weiter Unterschiede
- source_url: https://support.atlassian.com/bitbucket-data-center/kb/bitbucket-server-data-center-shows-diff-between-branches-even-after-they-are-merged-using-squash-commit/
- source_type: first-party-docs
- publisher: Atlassian
- published: unknown
- retrieved: 2026-12-14
- evidence_class: verified-fact
- origin_key: support.atlassian.com/bitbucket-data-center/kb/bitbucket-server-data-center-shows-diff-between-branches-even-after-they-are-merged-using-squash-commit
- duplicate_of: none
- confidence: medium
- status: current
- iteration: ITER-01
- observed: "When a feature branch is merged to the target branch using squash commit, comparing the two branches post the squash commit merge still shows the diffs." "This is an expected behaviour when using squash merge strategy."
- interpretation: Ahead-Zählungen sind nach Squash und ohne aktuelle Basis kein verlässliches Bereitschaftssignal; auch etablierte Werkzeuge zeigen das.
- limitations: Anderes Produkt (Bitbucket), Datum unbekannt; Minimap erkennt Squash zusätzlich per Dateivergleich gegen die lokale Basis.

### E-138
- title: SessionOverview.vue Kacheln bleiben unsichtbar samt Terminal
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
- observed: Z. 4-6 "Hinter Vollbild und Seiten bleibt sie stehen, nur unsichtbar: So behält das Raster seinen Stand, und die Kacheln samt Terminals behalten Platz und Größe."; Z. 101 "In der Ansicht eines Worktrees bleiben die Kacheln der anderen nur unsichtbar, samt Terminal."; Stil `.raster > .filtered-out { display: none; }` mit Kommentar "Nur unsichtbar: Die Kachel bleibt im Raster, ihr Terminal angehängt."
- interpretation: Gemountete, verborgene Terminals sind Absicht.
- limitations: keine (gleicher Ursprung wie E-004, hier mit Stil-Zeilen).

### E-139
- title: TerminalPane.vue Terminal zieht per Teleport um
- source_url: repo:src/renderer/src/components/terminal/TerminalPane.vue@abb81a62a
- source_type: source-code
- publisher: Minimap
- published: 2026-12-13
- retrieved: 2026-12-14
- evidence_class: verified-fact
- origin_key: repo:src/renderer/src/components/terminal/TerminalPane.vue@abb81a62a
- duplicate_of: E-096
- confidence: high
- status: current
- iteration: ITER-01
- observed: "Dasselbe Terminal zieht zwischen Kachel und Vollbild um und hat an beiden Orten dieselbe, volle Größe."; Z. 478 `<Teleport :to="target" :disabled="!target">`.
- interpretation: Das Terminal lebt an der Kachel; wer die Kachel aushängt, hängt das Terminal aus.
- limitations: Folgen eines Remounts nicht getestet.

### E-140
- title: Commit terminal/24 Anhängen wartet auf das Ende eines vorigen attach
- source_url: repo:5a5eb08d2@abb81a62a
- source_type: source-code
- publisher: Minimap
- published: 2026-12-08
- retrieved: 2026-12-14
- evidence_class: verified-fact
- origin_key: repo:5a5eb08d2@abb81a62a
- duplicate_of: none
- confidence: medium
- status: current
- iteration: ITER-01
- observed: Commit-Titel "terminal/24: Endendes attach läuft nach Grenze als verloren, Anhängen wartet auf das Ende, Zeitgeber stoppt beim Trennen" (src/main/terminals.ts, src/main/ipc/routes/terminal.ts).
- interpretation: Attach/Detach-Wechsel waren schon eine Fehlerquelle; häufigere Remounts belasten diesen Pfad.
- limitations: Nur Titel und Dateiliste gelesen.

### E-141
- title: WorktreeItem.vue Zeile, zugänglicher Name, Knöpfe nur Maus
- source_url: repo:src/renderer/src/components/sessions/WorktreeItem.vue@abb81a62a
- source_type: source-code
- publisher: Minimap
- published: 2026-12-11
- retrieved: 2026-12-14
- evidence_class: verified-fact
- origin_key: repo:src/renderer/src/components/sessions/WorktreeItem.vue@abb81a62a
- duplicate_of: E-103
- confidence: high
- status: current
- iteration: ITER-01
- observed: Z. 7-8 "Knöpfe darin sind nur für die Maus (`tabindex="-1"`), die Tastatur erreicht alles über Enter und das Menü."; Z. 64-67 `label = [name, state, ownerText, branch ← base].join(', ')`; Z. 85-91 `<li ... :tabindex="active ? 0 : -1" :aria-label="label" :aria-current=...>`; Z. 136 Statuspunkt `aria-hidden="true"`; Z. 153 Knopf Aufräumen `tabindex="-1"`.
- interpretation: Tastaturweg zu Aktionen ist das Menü; zugänglicher Name ohne nächsten Schritt.
- limitations: Mit Screenreader nicht geprüft.

### E-142
- title: WorktreeList.vue Tastenmodell
- source_url: repo:src/renderer/src/components/sessions/WorktreeList.vue@abb81a62a
- source_type: source-code
- publisher: Minimap
- published: 2026-12-13
- retrieved: 2026-12-14
- evidence_class: verified-fact
- origin_key: repo:src/renderer/src/components/sessions/WorktreeList.vue@abb81a62a
- duplicate_of: E-104
- confidence: high
- status: current
- iteration: ITER-01
- observed: "↑/↓, Pos1/Ende, Enter und das Menü, nur am Eintrag selbst, nicht an Knöpfen darin."; `if (event.key === 'ContextMenu' || (event.key === 'F10' && event.shiftKey)) return 'menu'`; "Das Menü am Eintrag; der Hauptordner hat keins (Q29)."; Menü-Einträge mit `heldLabels`.
- interpretation: Etabliertes roving-tabindex-Modell; Menü trägt alle Aktionen.
- limitations: keine.

### E-143
- title: WAI-ARIA APG Developing a Keyboard Interface
- source_url: https://www.w3.org/WAI/ARIA/apg/practices/keyboard-interface/
- source_type: first-party-docs
- publisher: W3C WAI
- published: unknown
- retrieved: 2026-12-14
- evidence_class: verified-fact
- origin_key: https://www.w3.org/WAI/ARIA/apg/practices/keyboard-interface
- duplicate_of: none
- confidence: high
- status: current
- iteration: ITER-01
- observed: "the element that is to be included in the tab sequence has `tabindex="0"`" ... "all other focusable elements contained in the composite have `tabindex="-1"`"; "The keyboard experience is more predictable when similar pages have similar focus movement patterns."
- interpretation: Das heutige Modell entspricht der Empfehlung; Änderungen sollten es erhalten.
- limitations: Leitfaden, keine Norm.

### E-144
- title: PRODUCT.md Status immer auch als Wort (lead-minted)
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
- observed: wie E-011: "Status is always also a word, never color alone."
- interpretation: Grundsatz, an dem jedes neue Rangmittel gemessen wird.
- limitations: Ursprung identisch mit E-011 (lead-minted); hier nur zur Verknüpfung, zählt nicht doppelt.

### E-145
- title: Tickets 09/16 in verify, keine Release-Tags (lead-minted E-007..E-009)
- source_url: repo:.scratch/worktree-management/issues/16-worktree-ansicht-details.md@abb81a62a
- source_type: issue-tracker
- publisher: Minimap
- published: 2026-12-11
- retrieved: 2026-12-14
- evidence_class: verified-fact
- origin_key: repo:.scratch/worktree-management/issues/16-worktree-ansicht-details.md@abb81a62a
- duplicate_of: E-007
- confidence: high
- status: current
- iteration: ITER-01
- observed: "stage: verify" (E-007, E-008); "git tag liefert keine Tags" (E-009).
- interpretation: implemented-unreleased; Gewohnheit besteht nur bei wenigen Nutzern.
- limitations: Nutzerzahl unbekannt.

### E-146
- title: Tests, die an Worktree-Komponenten hängen
- source_url: repo:tests@abb81a62a
- source_type: product-inspection
- publisher: Minimap
- published: 2026-12-13
- retrieved: 2026-12-14
- evidence_class: research-observation
- origin_key: repo:tests@abb81a62a
- duplicate_of: none
- confidence: medium
- status: current
- iteration: ITER-01
- observed: `grep -rl "WorktreeList|WorktreeTop|WorktreeItem|WorktreeDetails|worktree-offers|sidebar-worktree-list" tests | wc -l` → 7; E2E-Treffer: tests/e2e/fake/23-worktrees.e2e.mjs, 24-board-worktrees.e2e.mjs, 25-worktree-aufraeumen.e2e.mjs.
- interpretation: Umbau berührt E2E-Fälle zu Aufräumen und Squash.
- limitations: Grep nach Namen; Tests, die über Texte selektieren, nicht gezählt. Inspektion am Stand abb81a62a, 2026-12-14.

### E-147
- title: Spec Worktree Management Q17, Q29, Q30, Q31, Q36
- source_url: repo:.scratch/worktree-management/spec.md@abb81a62a
- source_type: internal-doc
- publisher: Minimap
- published: 2026-12-11
- retrieved: 2026-12-14
- evidence_class: verified-fact
- origin_key: repo:.scratch/worktree-management/spec.md@abb81a62a
- duplicate_of: E-003
- confidence: high
- status: current
- iteration: ITER-01
- observed: Z. 78 "Ein Worktree mit offenen Änderungen wird nie gelöscht. ... Minimap löscht nichts von selbst und fragt nicht von selbst nach."; Z. 81 "Keine Sammelaktion (Q31): kein „Alle aufräumen …“."; Z. 80 "Branches löscht Minimap hier nie."
- interpretation: Grundsätze, die ein „nächster Schritt“ nicht aufweichen darf (insbesondere „fragt nicht von selbst nach“).
- limitations: Gleicher Ursprung wie E-003; zählt nicht als zweite unabhängige Quelle.

### E-148
- title: worktree-details.ts fileTarget / startsProgram
- source_url: repo:src/renderer/src/sessions/worktree-details.ts@abb81a62a
- source_type: source-code
- publisher: Minimap
- published: 2026-12-13
- retrieved: 2026-12-14
- evidence_class: verified-fact
- origin_key: repo:src/renderer/src/sessions/worktree-details.ts@abb81a62a
- duplicate_of: none
- confidence: high
- status: current
- iteration: ITER-01
- observed: "ein Worktree daneben ... ein Dokument mit dem Programm des Systems und alles, was ein Programm starten könnte (Programmcode, `startsProgram` nach dem Namen), nur lesend in der Vorschau des Worktrees"
- interpretation: Bestehender Schutz beim Öffnen von Dateien aus fremdem Branch.
- limitations: keine.

### E-149
- title: Conductor Docs, Review and merge guide (Gegenprobe zu E-048)
- source_url: https://www.conductor.build/docs/guides/review-and-merge
- source_type: first-party-docs
- publisher: Conductor
- published: unknown
- retrieved: 2026-12-14
- evidence_class: research-observation
- origin_key: https://www.conductor.build/docs/guides/review-and-merge
- duplicate_of: E-047
- confidence: medium
- status: current
- iteration: ITER-01
- observed: Die Seite nennt Aktionen „Review“, „Create PR“, „Merge when the PR is approved, checks are green, comments are handled, and todos are complete“ und „Treat unresolved comments, failing checks, and open todos as blockers until you intentionally clear them.“ Ein Knopf oben rechts oder ein nach Zustand wechselnder nächster Schritt kommt nicht vor.
- interpretation: Der aktuelle Leitfaden bestätigt den Knopf „next action“ aus 0.8.1 (2025-08-25) nicht.
- limitations: Fehlen in der Doku belegt nicht, dass der Knopf fehlt; App nicht inspiziert; Seite ohne Datum.

### E-150
- title: worktree-remove.ts: „Worktree entfernen …“ auch bei Commits voraus
- source_url: repo:src/shared/git/worktree-remove.ts@abb81a62a
- source_type: source-code
- publisher: Minimap
- published: 2026-12-13
- retrieved: 2026-12-14
- evidence_class: verified-fact
- origin_key: repo:src/shared/git/worktree-remove.ts@abb81a62a
- duplicate_of: none
- confidence: high
- status: current
- iteration: ITER-01
- observed: Z. 36: `const REMOVABLE: readonly WorktreeState['kind'][] = ['clean', 'ahead']`; Z. 60-66 `removeOffer` gibt für diese Zustände `offered` oder `blocked` zurück.
- interpretation: Bei „n Commits voraus“ gibt es zwei Lebenszyklus-Wege (zurückführen oder verwerfen).
- limitations: Nur Code gelesen.

### E-151
- title: testingcatalog: Cursor wird Grok Build, Agents Window in open beta
- source_url: https://testingcatalog.com/cursor-becomes-grok-build-with-a-rewritten-agents-window
- source_type: independent-review
- publisher: TestingCatalog
- published: 2026-11-30
- retrieved: 2026-12-14
- evidence_class: verified-fact
- origin_key: https://testingcatalog.com/cursor-becomes-grok-build-with-a-rewritten-agents-window
- duplicate_of: none
- confidence: medium
- status: current
- iteration: ITER-01
- observed: zitiert die Ankündigung „Today, Cursor becomes Grok Build.“ und „The new Agents Window is in open beta today, with a broader rollout over the coming weeks.“; Worktrees werden nicht erwähnt.
- interpretation: „Grok Build (ehemals Cursor)“ in F-085 stimmt, hat im Dossier aber keine Quelle; das neue Agents Window ist eine offene Beta ohne Anmeldung, also `partially-available`.
- limitations: Sekundärquelle, die die Herstellerankündigung zitiert; die Herstellerseite wurde nicht abgerufen, daher ist `origin_key` hier der Artikel und nicht die Ankündigung.
