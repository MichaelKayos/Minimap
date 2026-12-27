---
id: STG-ITER-01-problem
type: staging
title: "Staging ITER-01: problem"
status: complete
agent: problem
iteration: ITER-01
attempt: 1
tags: []
---

# Staging ITER-01: problem

## Scope covered
- Questions: Q-problem-01, Q-problem-02, Q-problem-03, Q-problem-04, S01, S02, S03, S04, S05, S06, S07, S08, S09 (S05 in Q-problem-01, S04 in Q-problem-03, S07 eigene Gegensuche)
- Queries:
  - Q-problem-02 | repo | .scratch/worktree-management/issues/*.md, Abschnitte "## Comments" (awk) | 2026-12-14 | read 26, relevant 6 | answered
  - Q-problem-02 | repo | .scratch/worktree-management/prototype/worktrees/README.md | 2026-12-14 | read 1, relevant 1 | answered
  - Q-problem-02 | repo | .scratch/worktree-management/spec.md Z. 57-112; research/best-practices-2026-12-09.md §5-6; research/seitenleiste-ux-2026-12-10.md §1.1 | 2026-12-14 | read 3, relevant 2 | answered
  - Q-problem-02 | repo | grep "UX-Review" über *.md (Suche nach dem Review-Dokument vom 2026-12-11) | 2026-12-14 | read 10, relevant 4 | answered
  - Q-problem-02 | repo | .scratch/always-on-agents/spec.md, .scratch/verified-delivery/spec.md (grep worktree/Prüfspalte) | 2026-12-14 | read 2, relevant 2 | answered
  - Q-problem-02 | internal-doc | C:/Projects/Minimap/docs/research/Minimap-Product-Research-Report-2026-12-10.md (grep worktree) | 2026-12-14 | read 1, relevant 1 | answered
  - Q-problem-03 | web search | reviewing parallel agent worktrees bottleneck review diffs merge cleanup developers 2026 | 2026-12-14 | read 0, relevant 0 (nur Trefferliste) | saturated
  - Q-problem-03 | web search | site:news.ycombinator.com git worktrees claude code parallel agents review merge pain | 2026-12-14 | read 0, relevant 0 | no result
  - Q-problem-03 | web search | github issue claude code worktree "main checkout" review changes before merge worktree cleanup | 2026-12-14 | read 0, relevant 0 | no result
  - Q-problem-03 | GitHub (gh) | anthropics/claude-code: "worktree merge back", "worktree cleanup", "worktree diff review", "worktree main branch" (sort reactions) | 2026-12-14 | read 4, relevant 4 | answered
  - Q-problem-03 | HN Algolia | query "worktrees agents review" comments seit 2024-12 | 2026-12-14 | read 20, relevant 5 | answered
  - Q-problem-03 | HN Algolia | "worktree main checkout", "worktrees review bottleneck", "worktree cleanup merged branches", "worktree test locally dev server" | 2026-12-14 | read 40, relevant 7 | answered
  - Q-problem-03 | web fetch | pub.towardsai.net "I ran 4 Claude Code agents in parallel, the bottleneck was me" | 2026-12-14 | read 0, relevant 0 | blocked
  - Q-problem-03 | web fetch | forum.cursor.com/t/.../160928 | 2026-12-14 | read 1, relevant 1 | answered
  - Q-problem-03 | web search | reddit ClaudeAI worktrees parallel agents "review" overwhelmed lose track which worktree merged | 2026-12-14 | read 3, relevant 3 | answered
  - Q-problem-03 | web search | "which branches" "already merged" worktrees claude code agents lost track | 2026-12-14 | read 4, relevant 4 | answered
  - Q-problem-03 | GitHub (gh) | max-sixty/worktrunk: "list status merged", "remove merged", "review diff" | 2026-12-14 | read 2, relevant 1 | answered
  - Q-problem-03 | GitHub (gh) | global "worktree merged cleanup stale" | 2026-12-14 | read 0, relevant 0 | no result
  - Q-problem-01 | web fetch | conductor.build/docs/workflow; code.claude.com/docs/en/desktop; learn.chatgpt.com/docs/environments/git-worktrees | 2026-12-14 | read 3, relevant 3 | answered
  - Q-problem-04 | web search | Conductor "Spotlight" testing workspace changes root repository | 2026-12-14 | read 1, relevant 1 | answered
  - S07 | HN Algolia + web | Gegensuche: Nutzer, die Review nicht im Agenten-Werkzeug machen (PR, IDE) oder Review nicht als Engpass sehen (aus den HN-Abfragen oben) | 2026-12-14 | read 3, relevant 3 | answered
- Sources read: 26 Tickets, Spec, Prototyp-README, 2 frühere Recherchen, 2 Nachbar-Specs, Produktrecherche-Bericht, Evidence-Register; 6 GitHub-Issues (anthropics/claude-code 26725, 115436, 38287, 71135; max-sixty/worktrunk 948, 4637), 14 HN-Kommentare im Volltext, Cursor-Forum, Product-Hunt-Thread, 2 dev.to-Artikel, Mergify-Blog, 4 Herstellerdokus (Conductor Workflow, Conductor Spotlight, Claude Code Desktop, Codex Worktrees)
- Negative results: keine Reddit-Threads über die Websuche erreichbar; kein HN-Treffer mit `site:`-Filter; keine Nutzeräußerung außer dem PO zur Unordnung der Minimap-Worktree-Ansicht in Tickets, Kommentaren, README oder Recherchen; das Dokument des UX-Reviews vom 2026-12-11 liegt nicht im Repo (nur Verweise in Tickets 17-25); worktrunk #4637 vom Autor als Fehlmeldung zurückgezogen (nicht verwendet).
- Stop: answered; Budget: 9 Websuchen + 9 Abfragen über gh/HN-API (zusammen 18 von 25), 29 Quellen gelesen (von 30), etwa 20 Minuten.

## Findings

### PROBLEM-F01 Die Arbeitsfolge nach einem Agentenlauf: prüfen, entscheiden, zurückführen, aufräumen
- kind: problem
- statement: [signal] Ist ein Agent in seinem Worktree fertig, folgen die Jobs in fester Reihenfolge: (1) laufen lassen und testen, (2) Diff lesen und Nacharbeit anstoßen, (3) entscheiden und zurückführen (lokaler Merge oder PR), (4) Worktree und Branch aufräumen. JTBD: „Wenn ein Agent in seinem Worktree fertig ist, möchte ich sehen, was er seit der Abzweigung getan hat und ob es zurück in die Basis darf, damit ich es zusammenführe und den Worktree danach ohne Verlust loswerde.“ Problem: Entwickler mit mehreren parallelen Agenten tun sich schwer, diese Folge je Worktree durchzuhalten, wenn mehrere Worktrees gleichzeitig in verschiedenen Schritten stehen, weil (Annahme) kein Ort Schritt und nächsten Schritt je Worktree zeigt; Folge: Review-Rückstau, vergessene oder falsch aufgeräumte Worktrees (siehe F02, F03).
- evidence: PROBLEM-E01, PROBLEM-E02, PROBLEM-E03, PROBLEM-E04, PROBLEM-E05
- confidence: medium
- notes: answers: Q-problem-01, S05, S01; assumption: A-01 supports; related: PROBLEM-F02, PROBLEM-F03; frequency: recurring (2 unabhängige Nutzerberichte auf dev.to plus 3 Herstellerdokus, die dieselbe Folge abbilden; 2 Kanäle); segments: Einzelentwickler und kleine Teams mit 3+ parallelen Agenten, lokal oder per PR; cost: unknown (keine Zahl in den Quellen für die Folge selbst). Die Reihenfolge Testen → Diff → Checks → PR/Merge → Archivieren steht wörtlich bei Conductor; Claude Desktop und Codex bilden dieselben Schritte ab. „Sessions beobachten“ kommt in keiner Folge als eigener Schritt vor, nur als Auslöser („getting pinged as they finish“, PROBLEM-E19).

### PROBLEM-F02 Review ist der Engpass, nicht das Schreiben
- kind: problem
- statement: [signal] Wer viele Agenten parallel laufen lässt, nennt das Prüfen der Diffs den Engpass; die Reihenfolge des Prüfens und Zusammenführens ist unklar, Arbeit bleibt halb geprüft liegen. Problem: Entwickler mit parallelen Agenten tun sich schwer, fertige Arbeit zu beurteilen, wenn mehrere Branches gleichzeitig fertig werden, weil das Lesen von Diffs nicht mit der Zahl der Agenten skaliert ([inference]); Folge: Zeitverlust und Rückstau.
- evidence: PROBLEM-E06, PROBLEM-E07, PROBLEM-E08, PROBLEM-E09
- confidence: medium
- notes: answers: Q-problem-03, Q-problem-01, S02, S03; assumption: A-01 supports; related: PROBLEM-F01, PROBLEM-F06; frequency: recurring (4 Origins in 2 Kanälen: 3 HN-Kommentare, 1 Cursor-Forum); segments: Einzelentwickler mit vielen parallelen Läufen; cost: „took a lot of time“ und „#1 bottleneck“ (PROBLEM-E06), keine Minutenangaben; der Bericht mit Zeitangaben (towardsai) war nicht erreichbar. Zwei der vier Origins bewerben eigene Werkzeuge (Tenex, CLI im Cursor-Forum).

### PROBLEM-F03 Ob ein Worktree fertig, zusammengeführt oder noch in Arbeit ist, ist nicht ablesbar; Aufräumen wird mühsam oder riskant
- kind: problem
- statement: [signal] Nutzer wissen oft nicht, welche Worktrees zusammengeführt, verwaist oder noch aktiv sind; sie entdecken alte Worktrees zufällig, räumen jeden einzeln von Hand auf, oder verlieren Arbeit, weil ein Aufräumen den Zustand falsch einschätzt. JTBD: „Wenn sich Worktrees angesammelt haben, möchte ich sehen, welche fertig und zurückgeführt sind, damit ich nur diese ohne Verlust entferne.“ Problem: Entwickler mit vielen Agent-Worktrees tun sich schwer, den Lebenszyklus abzuschließen, wenn Läufe enden, weil Werkzeuge den Zustand (zusammengeführt vs. verloren vs. gerade gestartet) nicht unterscheiden oder nicht zeigen; Folge: Plattenverbrauch, verlorene Commits und verlorene offene Änderungen.
- evidence: PROBLEM-E10, PROBLEM-E11, PROBLEM-E12, PROBLEM-E13, PROBLEM-E14
- confidence: high
- notes: answers: Q-problem-03, Q-problem-01, S02, S03; assumption: A-01 supports; assumption: A-06 supports; related: PROBLEM-F05; frequency: recurring (5 Origins in 2 Kanälen: 4 GitHub-Issues, 1 Firmenblog; #26725 mit 17 Kommentaren zählt als ein repeated-signal); segments: Nutzer von Claude Code CLI/Desktop und worktrunk, macOS, Linux, Windows; cost: „13 abandoned worktrees holding 13.8 GB“, „113 of 114 worktrees … 3.0 GB“ bei „22–36 worktrees/month“, „Lost 2 commits“, 29 Worktrees mit offenen Änderungen gelöscht. Der worktrunk-Maintainer nennt die Kernschwierigkeit: „how does it discriminate between a worktree that finished vs just started?“

### PROBLEM-F04 Den Überblick verlieren: welcher Worktree gehört zu welcher Aufgabe, welcher läuft noch
- kind: problem
- statement: [signal] Ab etwa drei bis vier parallelen Agenten verlieren Nutzer den Überblick, welcher Worktree zu welcher Aufgabe gehört und welcher Branch noch unterwegs, fertig oder blockiert ist; sie führen dafür Listen außerhalb der Werkzeuge.
- evidence: PROBLEM-E02, PROBLEM-E16, PROBLEM-E32
- confidence: medium
- notes: answers: Q-problem-03, S02, S06; assumption: A-04 neutral; related: PROBLEM-F01, PROBLEM-F07; frequency: recurring (3 Origins in 3 Kanälen: dev.to, HN, Product Hunt); segments: Nutzer mit mehr als 3-4 parallelen Läufen; cost: unknown (nur „bookkeeping overhead that compounds“). Zwei Origins bewerben eigene Werkzeuge (harness, PMDesk); der Product-Hunt-Thread betrifft vor allem blockierte Sessions, nicht Worktrees.

### PROBLEM-F05 Wünsche nach Aktionen am Ende des Lebenszyklus (Zurückführen, Sammel-Aufräumen)
- kind: user-need
- statement: [signal] Die geäußerten Wünsche gelten Aktionen am Ende des Lebenszyklus: ein „Merge back“ mit Konfliktlösung und Checks, ein Befehl, der alle zusammengeführten Worktrees aufräumt, ein `claude --cleanup`. Keiner der gefundenen Wünsche verlangt eine Ansicht oder Informationsarchitektur; was die Nutzer tun wollten, war fertige Arbeit sicher zurückzubringen und den Rest loszuwerden.
- evidence: PROBLEM-E15, PROBLEM-E11, PROBLEM-E10
- confidence: medium
- notes: answers: S09, Q-problem-03; assumption: A-08 neutral; related: PROBLEM-F03, PROBLEM-F01; request: „Merge back“-Aktion (#115436), `wt prune` für integrierte Branches (#948), `claude --cleanup` (#26725); problem: PROBLEM-F03. Minimap entschied gegen Merge durch die App (Q4) und gegen Sammelaktion (Q31); diese Wünsche sind Belege zum Problem, nicht zur Lösung.

### PROBLEM-F06 Gegensignal: Teams, die im PR-Werkzeug oder in der IDE prüfen
- kind: segment
- statement: [signal] Ein Teil der Nutzer prüft und führt nicht im Agenten-Werkzeug zusammen, sondern im PR auf GitHub oder in der IDE; für sie ist eine Prüfansicht im Werkzeug zweitrangig, und ein Nutzer mit 10-20 Conductor-Worktrees sieht den Engpass nicht im Review. Die Hersteller selbst führen den letzten Schritt über PR und Auto-Merge auf GitHub.
- evidence: PROBLEM-E17, PROBLEM-E18, PROBLEM-E19, PROBLEM-E04
- confidence: medium
- notes: answers: S07, S06, Q-problem-01; assumption: A-01 contradicts; contradicts: PROBLEM-F02; frequency: recurring (3 unabhängige HN-Origins plus Herstellerdoku; 2 Kanäle); segments: PR-basierte Teams mit CI und Cloud-Agenten (Devin), IDE-zentrierte Nutzer; Minimap selbst hat keine Diff-Ansicht im Sinne eines Reviews (ADR 0016, kein Git-Interface), die Änderungen sieht der Nutzer laut verified-delivery „nur außerhalb der App“ (PROBLEM-E29). Für die Zielgruppe „lokal mit Claude Code, Autopilot ohne Merge“ gilt das Gegensignal schwächer, weil dort kein PR automatisch entsteht ([inference]).

### PROBLEM-F07 Heutige Umgehungen und ihre Kosten
- kind: workaround
- statement: [signal] Nutzer behelfen sich mit: einem zweiten Agenten als Prüfer, Prüfen des Diffs gegen den angesagten Umfang, Zusammenführen nacheinander statt parallel, einer Aufgabenliste außerhalb der Werkzeuge, eigenen Skripten zum Aufräumen (Schleifen über `git worktree remove --force`) und selbst gebauten Werkzeugen (harness, Tenex, termic, autowt, Skills). Die Aufräum-Skripte sind selbst eine Verlustquelle.
- evidence: PROBLEM-E06, PROBLEM-E09, PROBLEM-E02, PROBLEM-E10, PROBLEM-E14, PROBLEM-E16
- confidence: medium
- notes: answers: S04, Q-problem-03; related: PROBLEM-F03, PROBLEM-F04; frequency: recurring (6 Origins in 4 Kanälen); cost: die Kommentare in #26725 warnen, die Force-Schleife nur als letzten Schritt zu nehmen; der Mergify-Fall verlor so offene Änderungen in 29 Worktrees.

### PROBLEM-F08 Intern: Der UX-Review vom 11.12. fand mehrfach „nächster Schritt oder Grund nicht sichtbar“; behoben wurde einzeln im Kopf
- kind: problem
- statement: [observation] Mindestens vier Tickets aus dem UX-Review vom 2026-12-11 betreffen einen fehlenden oder unsichtbaren nächsten Schritt in der Worktree-Ansicht und im Reiter: bei „fehlt“ standen im Kopf „nur gesperrte Knöpfe“ (24), was das Aufräumen sperrt, war nicht sichtbar (18), es gab keinen Rückweg aus der Ansicht (22), Fehler und Zustand kamen verzögert oder unsichtbar (21). Jede Lösung fügte dem Kopf eine Aktion, ein Wort oder einen Zustandsteil hinzu („Eintrag entfernen …“, „Aufräumen · 1 Session läuft“, „Vorbereiten“, „Basis n neuer“, „Ticket erledigt · n Commits voraus“, „Alle Sessions › Name“).
- evidence: PROBLEM-E24, PROBLEM-E25, PROBLEM-E26, PROBLEM-E27
- confidence: high
- notes: answers: Q-problem-02; assumption: A-06 supports; assumption: A-02 supports; related: PROBLEM-F09; frequency: occasional (1 Kanal: interner Review, 4 Tickets; keine externe Nutzerstimme); segments: der PO als täglicher Nutzer und Reviewer; cost: unknown. Das Review-Dokument selbst liegt nicht im Repo, nur die Befundnummern in den Tickets.

### PROBLEM-F09 Intern: Die Ansicht ist durch Anbauen entstanden
- kind: other
- statement: [inference] Die Ansicht begann als gefiltertes Session-Raster mit Kopf (Q28) und bekam danach je Ticket Teile dazu: zweite Faktenzeile und drei Listen unter dem Raster (Q35, Ticket 16), Aktionen und Zustandsteile aus 17, 18, 20, 22 und 24. Kein Ticket legte eine Rangfolge der Teile fest. Das stützt die Ursache in A-02 (Blöcke ohne Rang) als Entstehungsgeschichte, belegt aber nicht, dass Nutzer daran scheitern.
- evidence: E-003, E-007, PROBLEM-E24, PROBLEM-E25, PROBLEM-E27
- confidence: medium
- notes: answers: Q-problem-02; assumption: A-02 supports; related: PROBLEM-F08; topic: Entstehung der Unordnung

### PROBLEM-F10 Intern: Die Unordnung ist nur vom PO berichtet
- kind: problem
- statement: [observation] Außer den Antworten des PO vom 2026-12-14 („Zu viel, keine Ordnung“, „Nächster Schritt unklar“, „Hauptordner passt nicht“) steht in Tickets, Kommentaren, Prototyp-README und Recherchen des Bereichs keine Aussage, dass die Ansicht ungeordnet sei oder der nächste Schritt unklar; Runde 3 des Clickdummys wurde „vom Nutzer … abgenommen“. Die Kommentare der Tickets 09 und 16 enthalten nur Bau- und Prüfstand. JTBD (PO): „Wenn ich die Ansicht eines Worktrees öffne, möchte ich sehen, was passiert ist und was als Nächstes zu tun ist, damit ich entscheide, ob die Arbeit zurück darf.“
- evidence: PROBLEM-E31, E-002
- confidence: medium
- notes: answers: Q-problem-02, S01, S07; assumption: A-02 neutral; assumption: A-06 neutral; frequency: isolated (1 Origin: PO, Antworten aus vorgegebenen Optionen); segments: PO als täglicher Nutzer; cost: unknown. Die Ansicht ist implemented-unreleased (keine Release-Tags, E-009), es gibt also keine Nutzer außerhalb des Teams, die hätten berichten können.

### PROBLEM-F11 Intern: Der Autopilot erzeugt den Prüf-Rückstau, den die Ansicht abarbeiten soll
- kind: problem
- statement: [observation] Ein Autopilot-Lauf endet mit dem Ticket in der Prüfspalte; „Worktree und Branch bleiben, kein Merge, kein Aufräumen“. Je fertigem Ticket entsteht also ein Worktree, den der Nutzer prüfen, zurückführen und aufräumen muss; was sich geändert hat, sieht er laut verified-delivery „nur außerhalb der App (Git, IDE, CI)“. Die Produktrecherche nennt als Lücke, dass „Session-, Ticket-, Worktree- und Abnahmezustand … auseinanderfallen“ können, und sieht für die Worktree-Ansicht „Integrations- und Aufräumaktion“ vor.
- evidence: PROBLEM-E28, PROBLEM-E29, PROBLEM-E30
- confidence: high
- notes: answers: Q-problem-02, Q-problem-01, S02; assumption: A-01 supports; related: PROBLEM-F01, PROBLEM-F02; frequency: occasional (3 interne Dokumente, ein Kanal); segments: Nutzer des Autopiloten (always-on-agents, planned); cost: unknown. Das Problem wächst mit der Zahl der Autopilot-Läufe ([inference]); Autopilot ist `planned`, Stand abb81a62a.

### PROBLEM-F12 Der Haupt-Checkout ist Ziel der Zusammenführung und Ort zum Testen, nicht ein weiterer Worktree
- kind: problem
- statement: [signal] Für Nutzer paralleler Agenten ist der Haupt-Checkout (a) der Ort, in den geprüfte Branches zurückgehen und der dafür sauber bleiben soll, (b) der Ort, an dem die App läuft und getestet wird, oft nur ein Worktree zur Zeit („You can only test one at a time“), weil ein Branch nur an einer Stelle ausgecheckt sein darf und schwere Stacks, Ports und Dienste nur einmal laufen, und (c) für kleine Aufgaben ein Arbeitsort ohne Worktree. Hersteller bauen dafür eigene Wege zurück in den Haupt-Checkout (Conductor Spotlight, Codex Handoff). Problem: Entwickler tun sich schwer, die Arbeit eines Worktrees realistisch zu testen, wenn die Umgebung nur einmal laufen kann, weil nur der Haupt-Checkout sie trägt; Folge: Testen nacheinander über den Haupt-Checkout.
- evidence: PROBLEM-E20, PROBLEM-E05, PROBLEM-E21, PROBLEM-E02, PROBLEM-E03, PROBLEM-E22, PROBLEM-E23
- confidence: medium
- notes: answers: Q-problem-04, S06; assumption: A-03 supports; related: PROBLEM-F13; frequency: recurring (5 unabhängige Nutzer-Origins in 2 Kanälen, HN und dev.to, plus 2 Herstellerdokus); segments: Projekte mit Dev-Server, Datenbank oder festen Ports; cost: unknown. Capabilities: Conductor Spotlight testing `available` (experimentell laut Doku, gelesen 2026-12-14), Codex Handoff `available` (Doku gelesen 2026-12-14, ohne Datum).

### PROBLEM-F13 Intern: Minimap behandelt den Hauptordner schon als Basis-Träger, zeigt ihn aber wie einen Worktree mit fehlenden Teilen
- kind: problem
- statement: [observation] In Minimap ist der Hauptordner bereits das Maß für den Lebenszyklus: „Aufräumen“ nur, wenn die Basis im Hauptordner ausgecheckt ist, sonst „zusammengeführt in <basis> · Hauptordner auf <branch>“ (Q39); die Basis ist „ab Werk der im Hauptordner ausgecheckte“ Branch (Glossar). Die Ansicht des Hauptordners ist dagegen dieselbe Ansicht „mit den Sessions, die im Hauptordner arbeiten“ und zeigt nur die offenen Änderungen, weil er keine Basis hat (Q29, E-005). Das stützt A-03: Der Hauptordner ist ein anderes Objekt (Ziel und Testort), nicht ein Worktree ohne Commits.
- evidence: E-003, E-005, PROBLEM-E33
- confidence: medium
- notes: answers: Q-problem-04, Q-problem-02; assumption: A-03 supports; related: PROBLEM-F12; frequency: isolated (interne Dokumente; extern siehe PROBLEM-F12); segments: alle Nutzer mit Worktrees; cost: unknown

### PROBLEM-F14 Bereitschaft, Aufwand zu investieren oder zu wechseln
- kind: other
- statement: [signal] Nutzer investieren sichtbar Aufwand: Sie bauen eigene Werkzeuge für Worktree-Status und Review (harness, Tenex, termic, autowt, Review-Skills) und schreiben Aufräum-Skripte; andere geben Worktrees ganz auf zugunsten mehrerer Checkouts oder Cloud-Agenten mit PR. Zahlungsbereitschaft für eine Minimap-Funktion ist nicht belegt.
- evidence: PROBLEM-E16, PROBLEM-E08, PROBLEM-E21, PROBLEM-E22, PROBLEM-E17, PROBLEM-E06
- confidence: low
- notes: answers: S08; related: PROBLEM-F07; topic: willingness-to-pay; frequency: recurring (6 Origins, 2 Kanäle); Selbstbau-Werkzeuge sind zugleich Werbung, daher low.

## Evidence candidates

### PROBLEM-E01
- title: Conductor Docs: Workflow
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
- observed: Schritte in dieser Reihenfolge: „Use the terminal, Run button, or Spotlight testing to verify the workspace before it becomes a pull request.“; „Open the Diff Viewer with Command + Shift + D.“; Checks-Reiter „inspect git status, CI, deployments, comments, and todos before you merge.“; „Merge when the PR is approved, checks are green, comments are resolved, and todos are complete.“; „Archive finished workspaces so your sidebar stays focused.“
- interpretation: Ein Hersteller modelliert den Lebenszyklus als Folge Verifizieren → Review → Checks → PR → Merge → Archivieren.
- limitations: Herstellerdoku, kein Nutzerbeleg; ohne Datum; Wiedergabe über ein Abrufwerkzeug.

### PROBLEM-E02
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

### PROBLEM-E03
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

### PROBLEM-E04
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

### PROBLEM-E05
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

### PROBLEM-E06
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

### PROBLEM-E07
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

### PROBLEM-E08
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

### PROBLEM-E09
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

### PROBLEM-E10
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

### PROBLEM-E11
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

### PROBLEM-E12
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

### PROBLEM-E13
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

### PROBLEM-E14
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

### PROBLEM-E15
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

### PROBLEM-E16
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

### PROBLEM-E17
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

### PROBLEM-E18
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

### PROBLEM-E19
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

### PROBLEM-E20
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

### PROBLEM-E21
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

### PROBLEM-E22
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

### PROBLEM-E23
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

### PROBLEM-E24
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

### PROBLEM-E25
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

### PROBLEM-E26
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

### PROBLEM-E27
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

### PROBLEM-E28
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

### PROBLEM-E29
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

### PROBLEM-E30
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

### PROBLEM-E31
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

### PROBLEM-E32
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

### PROBLEM-E33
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

## Assumptions spotted
- [hypothesis] A-01: In the worktree view users mainly want to judge whether the work may go back and take the next step; watching sessions is secondary. - supported by PROBLEM-F01, PROBLEM-F02, PROBLEM-F03, PROBLEM-F11; contradicted for PR- und IDE-zentrierte Nutzer by PROBLEM-F06
- [hypothesis] A-02: The disorder comes from independent blocks stacked without rank; ordering by state and next step fixes it. - Entstehung gestützt by PROBLEM-F08, PROBLEM-F09; dass Nutzer daran scheitern, nur vom PO berichtet (PROBLEM-F10)
- [hypothesis] A-03: The main folder is a different object than a worktree and needs its own shape. - supported by PROBLEM-F12, PROBLEM-F13
- [hypothesis] A-04: Tab and view should follow one object model: tab = index, view = detail. - nur indirekt berührt by PROBLEM-F04 (Überblick über viele Worktrees ist ein eigener Job)
- [hypothesis] A-06: Showing the next step or its blocking reason as a primary element is wanted and stays calm, without explanatory sentences. - Bedarf gestützt by PROBLEM-F03, PROBLEM-F08; „bleibt ruhig“ nicht geprüft
- [hypothesis] A-08: The new IA keeps "Minimap never merges itself" and confirmations before destructive actions. - extern gewünscht wird Merge-Back (PROBLEM-F05), zugleich zeigen Verlustfälle den Wert von Rückfragen (PROBLEM-F03)
- [hypothesis] new: Der Job „prüfen“ braucht in der Ansicht mindestens „was hat sich seit der Abzweigung geändert“ und „ist es schon in der Basis“, auch ohne Diff-Viewer (ADR 0016). - kind: desirability - importance: high - evidence: PROBLEM-F03, PROBLEM-F11
- [hypothesis] new: Mit dem Autopiloten stehen mehrere Worktrees gleichzeitig im Schritt „prüfen“; die Ansicht muss dann auch die Reihenfolge des Prüfens und Zurückführens tragen, nicht nur einen Worktree. - kind: usability - importance: medium - evidence: PROBLEM-F02, PROBLEM-F11
- [hypothesis] new: Testen der Worktree-Arbeit geschieht oft im Hauptordner (eine App-Instanz); die Hauptordner-Ansicht könnte zeigen, welcher Branch dort gerade ausgecheckt ist und ob das die Basis ist. - kind: usability - importance: medium - evidence: PROBLEM-F12, PROBLEM-F13

## Open questions
- Wie oft öffnet der PO (und andere Nutzer) die Worktree-Ansicht, und mit welchem Ziel (prüfen, zurückführen, aufräumen, Session starten)? - would be answered by: kurzes Interview oder Tagebuch über eine Woche mit dem PO und einem weiteren Nutzer
- Prüfen Minimap-Nutzer die Diffs eines Worktrees in Minimap, in der IDE oder im PR? - would be answered by: Interview; Beobachtung eines Autopilot-Durchgangs
- Was stand genau im UX-Review vom 2026-12-11 (Befunde 1-21)? - would be answered by: das Review-Dokument (nicht im Repo gefunden)
- Testen Nutzer Worktree-Arbeit im Hauptordner (Branch dort auschecken) oder im Worktree selbst? - would be answered by: Interview; Ports und Vorbereitung je Worktree (Ticket 06/07) prüfen
- Kosten in Zeit pro Review und Zurückführung - would be answered by: der nicht erreichbare towardsai-Bericht oder eigene Messung

## Sources unavailable
- https://pub.towardsai.net/i-ran-4-claude-code-agents-in-parallel-the-bottleneck-was-me-f596bc7f393e: blocked (HTTP 403)
- Reddit (r/ClaudeAI, r/ChatGPTCoding): über die Websuche keine Threads gefunden, nicht direkt abgerufen
- UX-Review-Dokument vom 2026-12-11: nicht im Repo (nur Verweise in Tickets 17-25)
