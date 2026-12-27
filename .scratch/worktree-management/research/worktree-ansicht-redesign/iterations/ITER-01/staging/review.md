---
id: STG-ITER-01-review
type: staging
title: "Staging ITER-01: review"
status: complete
agent: review
iteration: ITER-01
attempt: 1
tags: []
---

# Staging ITER-01: review

## Scope covered
- Questions: Q-review-01, Q-review-02, Q-review-03, R01, R02, R03, R04, R05, R06, R07
- Queries:
  - R02 | staging | iterations/ITER-01/staging/{problem,solutions,product-fit,feasibility,ux,risk}.md (Scope covered, Findings, Notes) | 2026-12-14 | read 6, relevant 6 | answered
  - R02 | draft | dossier.md (ganz); evidence-register.md (Kopfzeilen E-001..E-148, duplicate_of) | 2026-12-14 | read 2, relevant 2 | answered
  - Q-review-03 | skill | references/evidence-policy.md §3, §4, §4a, §6; references/research-record.md §4a, §7; references/discovery-methods.md (evidence level); SKILL.md (Schrittfolge) | 2026-12-14 | read 4, relevant 4 | answered
  - R03 | repo | src/shared/git/worktrees.ts Z. 128-136 (worktreeState) @abb81a62a | 2026-12-14 | read 1, relevant 1 | answered
  - R03 | repo | src/renderer/src/sessions/worktree-offers.ts Z. 60-140 (mergeNext, headerActions, heldLabels, worktreeOffers) @abb81a62a | 2026-12-14 | read 1, relevant 1 | answered
  - R03 | repo | src/shared/worktree-menu-commands.ts Z. 45, 67 (mergeable) @abb81a62a | 2026-12-14 | read 1, relevant 1 | answered
  - R03 | repo | src/shared/git/worktree-remove.ts Z. 36-66 (REMOVABLE, removeOffer) @abb81a62a | 2026-12-14 | read 1, relevant 1 | answered
  - R03 | repo | src/main/git/worktree-watch.ts Z. 48-60 (CHECK_MS); grep "fetch" src/main/ports/git-cli.ts; grep "Primärknopf|höchstens einer" WorktreeTop.vue | 2026-12-14 | read 3, relevant 3 | answered
  - R03 | repo | grep ticketDone worktree-preselect.ts; role/state WorktreeDetails.vue; "merged nie|Q17|Q31" spec.md; filtered-out SessionOverview.vue; shown stores/worktree-details.ts; ignored WorktreeCleanUpDialog.vue; freshState main/git/worktree-cleanup.ts; tabindex/label WorktreeItem.vue, WorktreeList.vue | 2026-12-14 | read 9, relevant 9 | answered
  - R03 | git | git show --shortstat 30a4e1a61; git diff --shortstat 30a4e1a61^ fc747861e; git show --shortstat d9447363d; grep "stage:|Status:" issues/{09,16,18,20,22,24} | 2026-12-14 | read 4, relevant 4 | answered
  - R03 | repo | grep "UX-Review" issues/18, issues/24 | 2026-12-14 | read 2, relevant 1 | answered
  - Q-review-03 | web fetch | https://www.conductor.build/changelog/0.8.1-suggested-git-actions | 2026-12-14 | read 1, relevant 1 | answered
  - Q-review-03 | web fetch | https://www.conductor.build/docs/guides/review-and-merge | 2026-12-14 | read 1, relevant 1 | answered (Gegenprobe zu E-048)
  - Q-review-03 | web fetch | https://www.conductor.build/docs/workflow | 2026-12-14 | read 1, relevant 1 | answered (Weiterleitung auf /docs/concepts/workflow)
  - Q-review-03 | web fetch | https://blog.github.com/changelog/2026-11-05-new-pull-request-overview-page-in-public-preview/ | 2026-12-14 | read 1, relevant 1 | answered
  - Q-review-03 | web fetch | https://worktrunk.dev/list/ | 2026-12-14 | read 1, relevant 1 | answered
  - Q-review-03 | web fetch | https://code.claude.com/docs/en/desktop (Zeichen 0-100000) | 2026-12-14 | read 1, relevant 1 | answered
  - Q-review-01 | web fetch | https://github.com/anthropics/claude-code/issues/26725 | 2026-12-14 | read 1, relevant 1 | answered
  - Q-review-01 | web fetch | https://news.ycombinator.com/item?id=46925489 | 2026-12-14 | read 1, relevant 1 | answered
  - Q-review-01 | web fetch | https://news.ycombinator.com/item?id=47948600 | 2026-12-14 | read 1, relevant 1 | answered
  - Q-review-01 | web fetch | https://www.producthunt.com/p/vibecoding/running-3-4-claude-code-codex-sessions-at-once-what-breaks-first-for-you | 2026-12-14 | read 1, relevant 1 | answered
  - R07 | web search | Grok Build Cursor renamed xAI agents window | 2026-12-14 | read 0 (Trefferliste), relevant 1 | answered
  - R07 | web fetch | https://testingcatalog.com/cursor-becomes-grok-build-with-a-rewritten-agents-window | 2026-12-14 | read 1, relevant 1 | answered
- Sources read: 6 Staging-Dateien, Dossier-Entwurf, Register-Entwurf, 4 Skill-Referenzen, rund 17 Repo-Dateien und 3 Commits @abb81a62a, 11 Webseiten (Conductor 3, GitHub 1, worktrunk 1, Claude Code Docs 1, GitHub-Issue 1, HN 2, Product Hunt 1, testingcatalog 1)
- Negative results: Der aktuelle Conductor-Leitfaden „Review and merge“ nennt keinen Knopf oben rechts und keinen nach Zustand wechselnden nächsten Schritt (2026-12-14); die Tickets 18 und 24 nennen für den UX-Review vom 2026-12-11 weder Person noch Rolle; der Product-Hunt-Thread (E-043) spricht nicht davon, welcher Worktree zu welcher Aufgabe gehört; keine Staging-Datei enthält einen Beleg außer dem PO, dass jemand eine Detailansicht je Worktree öffnet, um zu prüfen oder zu steuern.
- Stop: answered; 1 Websuche, 12 Webabrufe, 30 gelesene Quellen (Repo, Entwürfe, Web), rund 25 Minuten. Nicht im Wortlaut nachgeprüfte Repo-Befunde stehen unter `not significant`.

## Findings

### REVIEW-F01 „Arbeit prüfen“ heißt in den externen Belegen Diffs lesen, das zeigt die Ansicht nicht
- kind: other
- statement: [inference] Die externen Belege für den Zweck „Arbeit prüfen“ (F-001, F-002) meinen Inhalte prüfen: die App laufen lassen und testen, Diffs lesen, Nacharbeit anstoßen; die Ansicht soll aber keinen Diff je Datei zeigen (ADR 0016, F-052), und Diff, Nachweise und PR/CI liegen bei Verified Delivery (planned, F-054); was die Ansicht aus vorhandenen Daten leisten kann, ist ein Urteil über den Stand (fertig, schon in der Basis, Basis weitergelaufen, Ticket in Prüfung oder erledigt; F-012, F-013); für „Lebenszyklus steuern“ sind die Belege stärker (F-003 mit fünf Herkünften, F-011, F-015; intern F-008, planned); dass Nutzer für einen der Zwecke eine Detailansicht statt einer Liste öffnen, belegt außer dem PO niemand (F-011: kein Wunsch nach einer Ansicht; F-084 [unknown]), F-014 ist ein wiederkehrendes Gegensignal.
- evidence: REVIEW-E10, REVIEW-E11, E-017, E-021, E-068, E-079
- confidence: medium
- notes: answers: Q-review-01; assumption: A-01 neutral; assumption: A-09 contradicts; Vorschlag an den Lead: den Zweck im Dossier „Stand beurteilen“ nennen, damit die IA nicht über das Wort „prüfen“ zum Diff-Werkzeug wächst; A-01 bleibt `some`, gestützt ist der Teil „steuern“, nicht der Rang über Sessions.

### REVIEW-F02 Für den Rang „Prüfung und Schritt über den Sessions“ gibt es keine Stimme außer dem PO, die Vorbilder zeigen eher die Session als Hauptinhalt
- kind: assumption
- statement: [inference] Alle gefundenen Vorbilder (Conductor, Claude Code Desktop, Codex) bauen die Detailansicht um die Unterhaltung des Agenten und stellen Prüfung und Lebenszyklus daneben (F-016, F-018, F-022, REVIEW-E06); das ist der einzige externe Hinweis darauf, was Nutzer in der Detailansicht zuerst sehen, und er spricht eher für die Session als Hauptinhalt; der Entwurf führt es als A-13 und Widerspruch („kein Vorbild“), nicht als Gegenhinweis zu A-01.
- evidence: REVIEW-E06, E-045, E-057
- confidence: medium
- notes: answers: Q-review-01, R01; assumption: A-01 contradicts; assumption: A-13 supports; Bias-Hit confirmation: Gegenhinweis aus Vorbildern zu schwach gewichtet.

### REVIEW-F03 Die IA ist bisher eine Ordnung vorhandener Daten; vier Stellen ziehen Richtung Git-Oberfläche
- kind: risk
- statement: [inference] Die Empfehlungen F-034, F-036, F-038, F-039 und F-069 nutzen nur Daten, die heute gelesen werden (F-059, F-060, F-061), und ihre Schritte starten eine Session oder öffnen dieselben Rückfragen (F-051, F-071, REVIEW-E07); kein Kandidat zeigt Diff je Datei, Konfliktvorschau, PR/CI oder einen Knopf, der neu `git` ausführt; Drift-Stellen, die eine Abgrenzung im Umfang brauchen: (1) der Zweckname „prüfen“ und A-09 (REVIEW-F01), (2) F-012 (f) „Konfliktrisiko“, gezeigt werden darf nur „n Commits zurück“ (F-059 a), (3) A-12 und der Vergleich mit Vorbildern, deren Bereitschaft auf CI und Checks beruht (F-020, F-024; neues ADR nach F-059 b), (4) RISK-F05 „voraus gegenüber main (lokal)“, ein Remote-Abgleich bräuchte `git fetch`, das ADR 0016 nicht erlaubt (REVIEW-E09).
- evidence: REVIEW-E07, REVIEW-E09, E-068, E-089, E-101
- confidence: high
- notes: answers: Q-review-02; assumption: A-05 supports; assumption: A-08 supports; Empfehlung an den Lead: im Proposed scope eine Liste „nicht im Umfang“ (Diff je Datei, Konfliktvorschau, Remote-, PR- und CI-Stand, Urteilswörter wie „bereit“).

### REVIEW-F04 Die Hauptordner-Ansicht mit Worktree-Liste wiederholt den Reiter
- kind: other
- statement: [inference] F-036 Teil (4) gibt dem Hauptordner eine kompakte Liste der abzweigenden Worktrees mit Zustandswort; das ist der Inhalt des Reiters „Worktrees“ und widerspricht F-038 und A-04 (Reiter = Index, Ansicht = Detail, „nur im Reiter: Gruppierung und Anzahl“); der Entwurf führt diesen Widerspruch nicht auf.
- evidence: E-103, E-104
- confidence: medium
- notes: answers: Q-review-02, R04; assumption: A-04 contradicts; assumption: A-11 neutral; contradicts: F-038.

### REVIEW-F05 „Genau ein Schritt je Zustand“ ist eine Produktentscheidung, keine Beobachtung
- kind: assumption
- statement: [inference] Bei „n Commits voraus“ bietet der Code heute zwei Lebenszyklus-Wege, „Zusammenführen …“ (`mergeable`: nicht fehlend, nicht zusammengeführt) und „Worktree entfernen …“ (`REMOVABLE = ['clean', 'ahead']`), bei „sauber“ ebenso; F-013 („je Zustand genau einen Schritt“, high) wählt also zwischen Zurückführen und Verwerfen und setzt eine neue Regel (A-17), kein vorhandenes Verhalten.
- evidence: REVIEW-E07, REVIEW-E08
- confidence: high
- notes: answers: Q-review-03, R04; assumption: A-17 supports; contradicts: F-013; related: F-028, F-031.

### REVIEW-F06 Ob Minimap-Nutzer außer dem PO die Ansicht für Prüfen und Steuern öffnen, ist offen
- kind: other
- statement: [unknown] Es gibt keinen Beleg, ob jemand außer dem PO die Worktree-Ansicht öffnet, wofür und wie oft; die Funktion ist nicht veröffentlicht (E-009), Nutzerforschung fehlt in docs.paths.
- evidence: none
- confidence: unknown
- notes: answers: Q-review-01; searched: Suchlogs der Staging-Dateien problem, ux, product-fit und dossier.md, 2026-12-14, no relevant result.

### REVIEW-F07 Konfidenzen und Wettbewerbsfakten: meist tragfähig, vier zu hoch, Einzelanbieter-Befunde über dem Anker
- kind: other
- statement: [inference] Alle [fact]-Aussagen über Wettbewerber stützen sich auf Herstellerdoku oder Changelogs, die Zitate stimmen in allen Stichproben (E-012/E-045, E-048, E-061, E-058, E-055, E-021, E-030); datiert sind aber nur Changelogs und Issues, die Dokuseiten tragen `published: unknown` und gelten nach evidence-policy §6 für schnell veränderliche Fähigkeitsaussagen als stale, sofern der Lead sie nicht mit dem Abrufdatum als geprüft führt; nach §4 zählen Doku und Changelog eines Anbieters als eine Herkunft, so dass F-016 (nur Conductor), F-019 (nur OpenAI) und F-020 (nur GitHub) den `high`-Anker (zwei unabhängige Herkünfte) nicht erfüllen und auf medium gehören; zu hoch sind außerdem F-004, F-013, F-017 und F-024; E-048 (2025-08-25) und E-060 (2025-03-04) liegen außerhalb von 365 Tagen, nur bei E-048 ändert die Nachprüfung die Aussage (REVIEW-E02).
- evidence: REVIEW-E01, REVIEW-E02, REVIEW-E03, REVIEW-E04, REVIEW-E05, REVIEW-E06, REVIEW-E13, REVIEW-E14
- confidence: high
- notes: answers: Q-review-03, R03; Befunde, die nur auf Dateien des eigenen Repos ruhen (F-028, F-029, F-060, F-061, F-073, F-074), haben ein und denselben Herausgeber; ob Code, Spec und ADR als unabhängige Herkünfte zählen, entscheidet der Lead nach §4 (die Primärquelle selbst ist hier unstrittig).

### REVIEW-F08 Bias-Prüfung über alle Perspektiven
- kind: other
- statement: [inference] Treffer: Confirmation bei A-01 (REVIEW-F02) und F-005 (interne Expertenprüfung als Problembeleg); Recency bei F-020/F-024 (neueste GitHub-Preview trägt ein Muster) und F-085; Selection bei F-001, F-002, F-004 (englische Community-Quellen, mehrere Selbstvermarkter, im Staging genannt, im Dossier nicht); Marketing claims bei F-001 (Herstellerfolge als Nutzerjob) und F-017; Duplicate evidence bei E-012 = E-045 ohne `duplicate_of` (kein Finding zählt beide); Outdated information bei E-048, E-060, E-018; Overgeneralization bei F-021 („überall“, GitKraken ohne Markierung), F-004 („ab drei bis vier“), F-013 („genau einen Schritt“); keine Treffer: Solution-first (F-069 und die Erklärungen (a)/(b) liegen vor), Survivorship gering (F-083), Unfounded effort (F-065 mit Vergleichscommits, nachgeprüft); Experimentdesign: noch keine Experimente, die vorgeschlagenen Tests (5-Sekunden-Test, Clickdummy mit zwei Varianten, Durchgang mit 3-5 Nutzern) dürfen nicht nur mit dem PO laufen und müssen „findet man den Schritt“ (usability) von „will man ihn oben“ (desirability) trennen.
- evidence: REVIEW-E01, REVIEW-E02, REVIEW-E03, REVIEW-E13, REVIEW-E14, E-064
- confidence: medium
- notes: answers: R01.

### REVIEW-F09 Vier Widersprüche fehlen im Entwurf
- kind: other
- statement: [observation] Im Abschnitt Contradictions des Entwurfs sind erklärt oder aufgelöst: F-001/F-002 vs F-014 (erklärt, Segment-Spaltung, für Minimap offen), F-016/F-018/F-022 vs A-01/A-07 (erklärt als A-13), F-049 vs F-039 (aufgelöst), F-031 vs F-073/F-024 (aufgelöst), F-042 vs UX-Annahme (aufgelöst), F-074 und F-050 vs Paket (aufgelöst), F-039 vs F-056/F-064 (erklärt), Unordnung (a) vs (b) (offen mit Test); nicht aufgeführt und offen sind: F-013 vs F-028/F-031 (ein Schritt gegen zwei angebotene Wege, REVIEW-F05), F-036 Teil (4) vs F-038/A-04 (REVIEW-F04), Offene Frage 1 von verified-delivery vs ADR 0016 zu Ticket 16 (nur in den Notes von PRODUCT-FIT-F09, betrifft F-054/A-16), F-017 (Knopf oben rechts, 2025) vs aktueller Conductor-Leitfaden ohne diesen Knopf (REVIEW-E02).
- evidence: REVIEW-E02, REVIEW-E07, REVIEW-E08, E-079, E-068
- confidence: high
- notes: answers: R04.

### REVIEW-F10 Abdeckung und Release-Stand: Grenzen, die das Dossier nennen muss
- kind: other
- statement: [observation] Keine Perspektive ist fehlgeschlagen, market und value liefen ohne Auslöser nicht (im Entwurf vermerkt); offen als [unknown] sind F-080, F-084, F-085 und REVIEW-F06; Limitations steht laut SKILL.md erst in Schritt 15 an und muss dann nennen: einzige Herkunft des Problems in Minimap ist der PO (F-007), keine Nutzerforschung, Herstellerdoku ohne Inspektion der Apps, englische Community-Quellen mit Selbstvermarktern, Cursor/Grok Build nicht geprüft, veraltete Conductor-Quelle (F-017); zum Release-Stand: F-008 beschreibt den Autopiloten im Präsens, obwohl er `planned` ist; Conductor Spotlight (laut Doku experimentell) und das Agents Window von Grok Build (open beta ohne Anmeldung, REVIEW-E12) gehören wie die opt-in Previews von GitHub zu `partially-available`; die Minimap-Teile sind durchgehend richtig `implemented-unreleased` (E-009).
- evidence: REVIEW-E12, REVIEW-E04, E-009, E-039
- confidence: high
- notes: answers: R06, R07.

## Evidence candidates

### REVIEW-E01
- title: Conductor Docs, /docs/workflow leitet auf /docs/concepts/workflow weiter
- source_url: https://www.conductor.build/docs/workflow
- source_type: first-party-docs
- publisher: Conductor
- published: unknown
- retrieved: 2026-12-14
- evidence_class: research-observation
- origin_key: https://conductor.build/docs/concepts/workflow
- duplicate_of: E-045
- confidence: high
- status: current
- iteration: ITER-01
- observed: Abruf von /docs/workflow liefert die Seite „Workflow“ mit Pfad `/docs/concepts/workflow`; Schritte: „Break down the problem“, „Create one workspace per shippable unit“, „Run agents independently“, „Verify, review, and resolve conflicts“, „Open the PR, merge, and archive“.
- interpretation: E-012 und E-045 sind dieselbe Herkunft; im Register fehlt `duplicate_of` bei einem der beiden.
- limitations: Seite ohne Datum.

### REVIEW-E02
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

### REVIEW-E03
- title: Conductor Changelog 0.8.1, Suggested git actions (Nachprüfung)
- source_url: https://www.conductor.build/changelog/0.8.1-suggested-git-actions
- source_type: release-notes
- publisher: Conductor
- published: 2025-08-25
- retrieved: 2026-12-14
- evidence_class: verified-fact
- origin_key: https://www.conductor.build/changelog/0.8.1-suggested-git-actions
- duplicate_of: E-048
- confidence: medium
- status: current
- iteration: ITER-01
- observed: „Click the button in the top right to take the next action.“ Datum August 25, 2025.
- interpretation: Zitat in E-048 stimmt; die Quelle liegt 476 Tage vor der Iteration, außerhalb von `research.time_window_days` (365).
- limitations: Kein neuerer Beleg für den Fortbestand gefunden (REVIEW-E02); nach evidence-policy §6 ist E-048 ohne erfolgreiche Nachprüfung `stale`.

### REVIEW-E04
- title: GitHub Changelog 2026-11-05, Overview page (Nachprüfung)
- source_url: https://blog.github.com/changelog/2026-11-05-new-pull-request-overview-page-in-public-preview/
- source_type: release-notes
- publisher: GitHub
- published: 2026-11-05
- retrieved: 2026-12-14
- evidence_class: verified-fact
- origin_key: https://blog.github.com/changelog/2026-11-05-new-pull-request-overview-page-in-public-preview/
- duplicate_of: E-061
- confidence: high
- status: current
- iteration: ITER-01
- observed: „we're introducing the Overview page as an opt-in public preview“; „It brings merge status and next available actions to the top of the page“; „the same information in less than half the space“.
- interpretation: E-061 korrekt zitiert; Stand `partially-available` im Entwurf richtig.
- limitations: Nachprüfung, keine neue Zählung.

### REVIEW-E05
- title: worktrunk Docs, wt list (Nachprüfung)
- source_url: https://worktrunk.dev/list/
- source_type: first-party-docs
- publisher: worktrunk
- published: unknown
- retrieved: 2026-12-14
- evidence_class: verified-fact
- origin_key: https://worktrunk.dev/list/
- duplicate_of: E-058
- confidence: high
- status: current
- iteration: ITER-01
- observed: „The line carries the same cells as the worktree's row in `wt list`.“; `^` „Primary worktree (the repo's home worktree)“; `_` „Same commit, clean — safe to delete, row dimmed“.
- interpretation: E-058 korrekt zitiert (F-021, F-023, F-027).
- limitations: Seite ohne Datum.

### REVIEW-E06
- title: Claude Code Docs, Desktop (Nachprüfung)
- source_url: https://code.claude.com/docs/en/desktop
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
- observed: „The session details panel is a set of cards beside the chat that show where the session runs, what it changed, what it's running, and its context usage.“; „Merge when ready: turns on GitHub's auto-merge for the PR“; „Auto-archive after PR merge or close“; „By default, Worktree is off and Claude works in the project folder itself.“
- interpretation: E-015/E-055 korrekt; Prüfangaben stehen neben dem Chat, nicht oben (für F-024 und REVIEW-F02).
- limitations: Nur die ersten 100 000 Zeichen gelesen; Seite ohne Datum.

### REVIEW-E07
- title: worktree-offers.ts und worktree-menu-commands.ts: mergeNext und mergeable (Nachprüfung)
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
- observed: Z. 72-77: `return worktree.state?.kind === 'ahead' && ticketDone(worktree.owner, tickets)`; `src/shared/worktree-menu-commands.ts` Z. 45: `mergeable = (s) => present(s) && !s.merged`, Z. 67: `enabled: (s) => mergeable(s) && s.offers.merge`; Z. 64-69 `heldLabels`, Z. 112-119 `headerActions`.
- interpretation: Bestätigt F-073 (kein Konflikt-, Test- oder CI-Einfluss), F-031 („Zusammenführen …“ auch bei sauber und offenen Änderungen aktiv) und F-047.
- limitations: Nur Code gelesen, nicht am laufenden Programm.

### REVIEW-E08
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

### REVIEW-E09
- title: worktree-watch.ts: Takt, kein fetch (Nachprüfung)
- source_url: repo:src/main/git/worktree-watch.ts@abb81a62a
- source_type: source-code
- publisher: Minimap
- published: 2026-12-13
- retrieved: 2026-12-14
- evidence_class: verified-fact
- origin_key: repo:src/main/git/worktree-watch.ts@abb81a62a
- duplicate_of: E-134
- confidence: high
- status: current
- iteration: ITER-01
- observed: Z. 50-57: „das nächste Nachsehen fünf Sekunden nach dem Ende des vorigen; ohne Änderung nach fünf Sekunden alle zehn, nach dreißig alle zwanzig (`poll`)“, `const CHECK_MS = 5_000`; grep „fetch“ in `src/main/ports/git-cli.ts` ohne Treffer; `src/shared/git/worktrees.ts` Z. 131 `if (changes > 0) return { kind: 'dirty' }` vor der Prüfung von `ahead`.
- interpretation: Bestätigt F-074 und F-029.
- limitations: worktrees.ts (E-087) hier nur mitgeprüft.

### REVIEW-E10
- title: anthropics/claude-code #26725 (Nachprüfung)
- source_url: https://github.com/anthropics/claude-code/issues/26725
- source_type: issue-tracker
- publisher: GitHub (anthropics/claude-code)
- published: 2026-02-18
- retrieved: 2026-12-14
- evidence_class: repeated-signal
- origin_key: https://github.com/anthropics/claude-code/issues/26725
- duplicate_of: E-021
- confidence: high
- status: current
- iteration: ITER-01
- observed: Titel „Stale worktrees are never cleaned up“, offen; Kommentare: „I cleaned up 13 abandoned worktrees holding 13.8 GB today on a single project“ (2026-08-13), „we cleaned up 113 of 114 worktrees under `.claude/worktrees/`, 3.0 GB“ (2026-09-05); 17 Kommentare.
- interpretation: E-021 korrekt; der Schmerz betrifft Aufräumen ohne sichtbaren Zustand („steuern“), nicht eine Detailansicht.
- limitations: Nutzer eines Werkzeugs ohne Zustandsanzeige.

### REVIEW-E11
- title: HN-Kommentar 46925489 (Nachprüfung)
- source_url: https://news.ycombinator.com/item?id=46925489
- source_type: community-discussion
- publisher: Hacker News
- published: unknown
- retrieved: 2026-12-14
- evidence_class: direct-user-statement
- origin_key: https://news.ycombinator.com/item?id=46925489
- duplicate_of: E-030
- confidence: medium
- status: current
- iteration: ITER-01
- observed: „I use conductor with git worktrees and will literally have 10 or 20 running at a time“; „the bottleneck has literally become the company doesn't have enough stuff to give me.“
- interpretation: E-030 korrekt; Gegensignal zu F-002, sagt aber nichts darüber, wo dieser Nutzer prüft.
- limitations: Seite zeigt nur „10 months ago“; das Registerdatum 2026-02-07 passt dazu. Ein Nutzer.

### REVIEW-E12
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

### REVIEW-E13
- title: HN-Kommentar 47948600 (Nachprüfung zu F-004)
- source_url: https://news.ycombinator.com/item?id=47948600
- source_type: community-discussion
- publisher: Hacker News
- published: 2026-04-29
- retrieved: 2026-12-14
- evidence_class: direct-user-statement
- origin_key: https://news.ycombinator.com/item?id=47948600
- duplicate_of: E-027
- confidence: low
- status: current
- iteration: ITER-01
- observed: „Totally agreed, and that's exactly why I built harness!“; „If you use just raw worktrees you can get lost super quickly because there's just things happening all over the place“.
- interpretation: Stützt „Überblick verlieren“, aber vom Autor eines Werkzeugs, ohne Zahl paralleler Agenten.
- limitations: Eigenwerbung; Datum aus dem Register.

### REVIEW-E14
- title: Product Hunt: Running 3-4 Claude Code / Codex sessions at once (Nachprüfung zu F-004)
- source_url: https://www.producthunt.com/p/vibecoding/running-3-4-claude-code-codex-sessions-at-once-what-breaks-first-for-you
- source_type: community-discussion
- publisher: Product Hunt
- published: unknown
- retrieved: 2026-12-14
- evidence_class: direct-user-statement
- origin_key: https://www.producthunt.com/p/vibecoding/running-3-4-claude-code-codex-sessions-at-once-what-breaks-first-for-you
- duplicate_of: E-043
- confidence: low
- status: current
- iteration: ITER-01
- observed: Eröffnungsbeitrag: „It's losing track of which terminal is blocked on a permission prompt“; „My current setup is a mix of git worktrees, a markdown file per task, and a lot of tab-checking.“ Kein Beitrag spricht davon, welcher Worktree zu welcher Aufgabe gehört.
- interpretation: Der Schmerz ist die blockierte Session, nicht die Zuordnung Worktree–Aufgabe; „3-4“ steht nur im Titel.
- limitations: Autor baut nach eigener Angabe ein Werkzeug (PMDesk); Seite zeigt nur „2mo ago“.

## Assumptions spotted
- [hypothesis] A-01: In der Ansicht eines Worktrees wollen Nutzer vor allem beurteilen, ob die Arbeit zurück darf, und den nächsten Schritt tun; Sessions überwachen ist zweitrangig. - contradicted by REVIEW-F01, REVIEW-F02
- [hypothesis] A-03: Der Hauptordner ist in der IA ein anderes Objekt als ein Worktree und braucht eine eigene Gestalt. - supported by F-021, F-010
- [hypothesis] A-04: Reiter und Ansicht folgen einem Objektmodell, Reiter als Index, Ansicht als Detail. - contradicted by REVIEW-F04
- [hypothesis] A-05: Die neue IA kommt mit den heute gelesenen Git-Daten aus, ohne neue Befehle. - supported by REVIEW-F03
- [hypothesis] A-06: Den nächsten Schritt oder seinen Sperrgrund als Hauptelement zu zeigen, ist gewollt und bleibt ruhig. - untested by REVIEW-F07
- [hypothesis] A-08: Die neue IA hält „Minimap merged nie selbst“ und Rückfragen vor zerstörenden Aktionen ein. - supported by REVIEW-F03
- [hypothesis] A-09: „Prüfen“ braucht mindestens „was hat sich seit der Abzweigung geändert“ und „ist es schon in der Basis“, auch ohne Diff je Datei. - contradicted by REVIEW-F01
- [hypothesis] A-13: Eine Ansicht mit mehreren Sessions je Worktree lässt sich so ordnen, dass Prüfung und Schritt oben stehen. - untested by REVIEW-F02
- [hypothesis] A-17: „Zusammenführen …“ soll bei offenen Änderungen oder ohne Commits nicht der nächste Schritt sein; das ist eine neue Produktregel. - supported by REVIEW-F05
- [hypothesis] new: Was der PO als Unordnung erlebt, erleben andere Nutzer der Zielgruppe ebenso (n = 1, Produkt unveröffentlicht). - kind: desirability - importance: high - evidence: none
- [hypothesis] new: Der Prüfrückstau, den die Ansicht ordnen soll, entsteht vor allem durch den Autopiloten (planned); ohne ihn ist die Zahl gleichzeitig zu prüfender Worktrees klein. - kind: viability - importance: medium - evidence: none

## Open questions
- Öffnen Nutzer außer dem PO die Worktree-Ansicht, und wofür (Stand beurteilen, zurückführen, aufräumen, Session ansehen)? (REVIEW-F06, A-01) - would be answered by: 3-5 Kontextinterviews mit Nutzern außerhalb des Teams, nicht vom PO ausgewählt, oder lokales Einstiegsprotokoll
- Zeigt Conductor im aktuellen Release noch einen nach Zustand wechselnden Knopf an fester Stelle? (F-017, F-024) - would be answered by: Changelog-Einträge der letzten 365 Tage oder Inspektion der App (FU-01)
- Welcher Weg ist bei „n Commits voraus“ und offenem Ticket der hervorgehobene: keiner, Zusammenführen oder Entfernen? (REVIEW-F05, A-17) - would be answered by: Entscheidung des PO im Clickdummy
- Braucht die Hauptordner-Ansicht eine Worktree-Liste, wenn der Reiter daneben steht? (REVIEW-F04) - would be answered by: Clickdummy-Variante mit und ohne Liste
- Welche Riskiest assumptions haben noch keinen Test: A-13 und A-18 (A-18 nur als Technikfrage)? - would be answered by: Experimentplanung in Schritt 11

## Sources unavailable
None.

## Verdicts
- F-001 (PROBLEM-F01): revise - Die Herstellerdokus E-012/E-045, E-015, E-016 beschreiben eine empfohlene Folge, keine Nutzerbeobachtung, und zählen nicht zum [signal]; das Signal ruht auf zwei dev.to-Herkünften ohne Datum (E-013, E-014); [signal] und medium halten, im Text sagen, dass die Reihenfolge von Herstellern vorgegeben ist; „Diff lesen“ siehe REVIEW-F01 - checks: Marketing, Selection, Duplicate (E-012 = E-045, REVIEW-E01); E-012 re-opened
- F-002 (PROBLEM-F02): approve - vier Herkünfte, zwei Selbstvermarkter in den Notes; wirkt für Minimap nur mittelbar, weil die Ansicht keinen Diff zeigt (REVIEW-F01) - checks: Selection; Gegensignal E-030 re-opened (REVIEW-E11)
- F-003 (PROBLEM-F03): approve - fünf unabhängige Herkünfte, #26725 nachgeprüft (REVIEW-E10); stützt „Lebenszyklus steuern“, nicht die Form „Detailansicht“ - checks: E-021 re-opened
- F-004 (PROBLEM-F04): revise - auf low: E-043 handelt von blockierten Sessions, nicht von der Zuordnung Worktree–Aufgabe, „3-4“ steht nur im Titel (REVIEW-E14); E-027 ist Eigenwerbung (REVIEW-E13); es bleibt eine medium-Quelle (E-013); „ab drei bis vier“ streichen - checks: Overgeneralization, Selection, Marketing; E-027, E-043 re-opened
- F-005 (PROBLEM-F08): revise - Beobachtung stimmt (Tickets 18, 24 nennen den UX-Review), aber es ist eine interne Expertenprüfung ohne genannte Person, kein Nutzerbeleg, und die Befunde sind in 18/20/22/24 umgesetzt; im Text so sagen; zählt nicht zum Problembeleg für A-02 - checks: Confirmation; issues/18, issues/24 re-opened
- F-007 (PROBLEM-F10): approve - einzige Herkunft PO richtig benannt; muss unter Limitations stehen (REVIEW-F10) - checks: Suchlog problem gelesen
- F-008 (PROBLEM-F11): revise - Präsens „Ein Autopilot-Lauf endet …“ beschreibt eine geplante Fähigkeit; Stand `planned` mit Basis repo:.scratch/always-on-agents/spec.md@abb81a62a in den Satz; high gilt für den Inhalt der Spec, nicht für heutiges Verhalten - checks: Released vs planned (REVIEW-F10)
- F-009 (PROBLEM-F12): revise - Inhalt bleibt medium; Conductor Spotlight testing ist laut Doku experimentell und gehört zu `partially-available`, nicht `available` - checks: R07; Stand aus PROBLEM-F12 notes, Seite nicht erneut geöffnet
- F-010 (PROBLEM-F13, UX-F14, PRODUCT-FIT-F06): approve - Code und Spec stimmen überein; der Hauptprozess liefert für den Hauptordner nur Status - checks: WorktreeDetails.vue re-opened
- F-011 (PROBLEM-F05): approve - trägt Q-review-01: kein geäußerter Wunsch nach einer Ansicht - checks: E-021 re-opened
- F-012 (UX-F08): revise - „(f) … Konfliktrisiko“ als „n Commits zurück“ fassen; eine Konfliktvorschau gibt es nicht und sie bräuchte einen neuen Befehl (F-059 a) - checks: Git-Drift (REVIEW-F03)
- F-013 (UX-F10): revise - auf medium und als Vorschlag kennzeichnen: der Code bietet bei „voraus“ und „sauber“ zwei Wege (REVIEW-E07, REVIEW-E08); die Fälle „sauber“ und „n voraus, Ticket offen“ fehlen im Dossier-Satz; Verweis auf A-17 - checks: Overgeneralization; worktree-remove.ts, worktree-menu-commands.ts re-opened
- F-014 (PROBLEM-F06): approve - drei Nutzerherkünfte; E-030 sagt „Engpass ist fehlende Arbeit“, nicht „prüft im PR“, das im Text so lassen - checks: E-030 re-opened (REVIEW-E11)
- F-016 (SOLUTIONS-F01): revise - auf medium: Doku und Changelog von Conductor sind eine Herkunft (evidence-policy §4), `high` verlangt zwei unabhängige; Inhalt stimmt (REVIEW-E01) - checks: Duplicate, Independence; E-045 re-opened
- F-017 (SOLUTIONS-F02, SOLUTIONS-F03): revise - auf low: der „Knopf oben rechts“ ruht nur auf 0.8.1 vom 2025-08-25, außerhalb des Zeitfensters (REVIEW-E03), der aktuelle Leitfaden nennt ihn nicht (REVIEW-E02); im Text „Stand 2025-08, Fortbestand nicht belegt“; E-048 als stale führen - checks: Outdated information, Recency, Marketing; E-048, E-047 re-opened
- F-018 (SOLUTIONS-F04): approve - eine Herstellerquelle, medium passt, Zitate stimmen (REVIEW-E06) - checks: E-055 re-opened
- F-019 (SOLUTIONS-F05): revise - auf medium: zwei Seiten derselben OpenAI-Doku sind eine Herkunft (evidence-policy §4) - checks: Independence; not re-checked: Inhalt von E-057 nicht strittig, nur der Zählfehler
- F-020 (SOLUTIONS-F06, UX-F13): revise - auf medium: nur GitHub-Quellen, eine Herkunft (§4); Zitate und Preview-Stand stimmen (REVIEW-E04); E-060 liegt außerhalb des Zeitfensters - checks: Independence, Outdated (gering), Recency; E-061 re-opened
- F-021 (SOLUTIONS-F07): revise - Finding high bleibt (mehrere Anbieter, Zitate stimmen, REVIEW-E05, REVIEW-E06), aber der Mustersatz im Dossier („Haupt-Checkout ist überall ein eigenes Objekt“) überzieht: GitKraken beschreibt keine Markierung (E-064); fassen als „bei sechs von sieben geprüften Werkzeugen“ - checks: Overgeneralization; E-058, E-055 re-opened
- F-022 (SOLUTIONS-F14): approve - als Abweichung ehrlich formuliert; zusätzlich als Gegenhinweis zu A-01 lesen (REVIEW-F02) - checks: Confirmation; E-055 re-opened
- F-023 (SOLUTIONS-F08): approve - mehrere Anbieter, worktrunk-Zitat stimmt (REVIEW-E05) - checks: E-058 re-opened
- F-024 (SOLUTIONS-F09): revise - auf low: von den „mindestens zwei“ Vorbildern ruht Conductor auf veralteter Quelle (F-017), GitHub auf einer opt-in Preview, Claude Code Desktop zeigt PR/CI in einer Karte neben dem Chat, nicht oben (REVIEW-E06); als Musterbeleg für A-06 schwach - checks: Outdated, Recency, Marketing; E-048, E-061, E-055 re-opened
- F-026 (SOLUTIONS-F11): approve - drei Anbieter - checks: E-045, E-055 re-opened
- F-028 (UX-F01, UX-F02): approve - Code in den Stichproben bestätigt (REVIEW-E07, REVIEW-E08, REVIEW-E09) - checks: worktree-offers.ts, worktree-remove.ts, worktrees.ts re-opened
- F-029 (UX-F04): approve - `worktreeState` Z. 131 bestätigt (REVIEW-E09) - checks: worktrees.ts re-opened
- F-031 (UX-F06): approve - `mergeable` und `mergeNext` bestätigt (REVIEW-E07) - checks: re-opened
- F-033 (UX-F09): approve - `ticketDone` liest nur das Ticket des Besitzers, keine Prüfspalte - checks: worktree-preselect.ts re-opened
- F-034 (UX-F11): approve - nur vorhandene Daten, keine Git-Drift (REVIEW-F03); Teil (2) hängt an A-17 (REVIEW-F05) - checks: Solution-first geprüft, F-069 als Alternative vorhanden
- F-035 (UX-F12): approve - Kommentar WorktreeTop.vue Z. 11 bestätigt - checks: re-opened
- F-036 (UX-F15): revise - Teil (4) „kompakte Liste der Worktrees“ als [hypothesis] markieren und den Widerspruch zu F-038/A-04 unter Contradictions aufnehmen (REVIEW-F04); Doppelung mit der Statusleiste (ADR 0017) bleibt offen - checks: R04
- F-038 (UX-F17): approve - mit F-062 vereinbar (nur `WorktreeView`-Felder je Zeile) - checks: stores/worktree-details.ts re-opened
- F-039 (UX-F18): approve - Empfehlung, hängt an A-19 und A-15; Gegenhinweis REVIEW-F02 beachten - checks: Confirmation (gering); filtered-out in SessionOverview.vue re-opened
- F-040 (UX-F19): approve - korrekt [hypothesis] low, einzige Quelle PO - checks: §4a eingehalten
- F-041 (UX-F20): approve - korrekt [hypothesis] low - checks: §4a eingehalten
- F-044 (UX-F23, RISK-F15): approve - `role="status"`, `role="alert"` und `state?.kind` bestätigt - checks: WorktreeDetails.vue re-opened
- F-049 (PRODUCT-FIT-F02): approve - Spannung richtig benannt, im Entwurf aufgelöst - checks: none hit
- F-051 (PRODUCT-FIT-F05): approve - Q4, Q17, Q31 wörtlich bestätigt - checks: spec.md re-opened
- F-052 (PRODUCT-FIT-F03): approve - trägt Q-review-02; um die Drift-Stellen aus REVIEW-F03 ergänzen - checks: E-068 über drei Perspektiven übereinstimmend, git-cli.ts re-opened
- F-054 (PRODUCT-FIT-F09): approve - Widerspruch verified-delivery Offene Frage 1 gegen ADR 0016 unter Contradictions aufnehmen (REVIEW-F09) - checks: R04
- F-056 (PRODUCT-FIT-F07, FEASIBILITY-F05, RISK-F07): approve - `.filtered-out` bestätigt - checks: SessionOverview.vue re-opened
- F-057 (PRODUCT-FIT-F13): approve - alle sechs Tickets `stage: verify`, `Status: ready-for-agent` bestätigt - checks: issues re-opened
- F-059 (FEASIBILITY-F03): approve - Negativbefund mit geprüften Orten und Commit; grep fetch ohne Treffer bestätigt - checks: git-cli.ts re-opened
- F-060 (FEASIBILITY-F01): approve - checks: worktrees.ts, worktree-offers.ts re-opened
- F-061 (FEASIBILITY-F02): approve - mehrere Dateien und ADR stimmen überein; Folge aus REVIEW-F05: die Funktion braucht eine Regel für „voraus“ mit zwei Wegen - checks: re-opened
- F-062 (FEASIBILITY-F04): approve - `shown` hält genau einen Worktree - checks: stores/worktree-details.ts re-opened
- F-064 (FEASIBILITY-F07, RISK-F07): approve - medium, Spike F-068 vorgeschlagen - checks: filtered-out re-opened; Slot-Logik nicht erneut gelesen, Verdict hängt nicht daran
- F-065 (FEASIBILITY-F08): approve - Vergleichscommits bestätigt (16 Dateien +1747/−18; 23 Dateien +1245/−81), low passt - checks: Unfounded effort geprüft; git re-run
- F-070 (RISK-F01): approve - `ignoredPreview` und `ignored` in der Rückfrage bestätigt - checks: WorktreeCleanUpDialog.vue re-opened
- F-071 (RISK-F02): approve - `freshState` im Hauptprozess bestätigt - checks: main/git/worktree-cleanup.ts re-opened
- F-073 (RISK-F04): approve - `mergeNext` bestätigt (REVIEW-E07) - checks: re-opened
- F-074 (RISK-F05): approve - Takt und kein fetch bestätigt (REVIEW-E09) - checks: re-opened
- F-076 (RISK-F08, RISK-F09): approve - roving tabindex, `tabindex="-1"` und zugänglicher Name „Name, Zustand, Besitzer, Branch ← Basis“ bestätigt - checks: WorktreeItem.vue re-opened
- F-085 (SOLUTIONS-F15): revise - „Grok Build (ehemals Cursor)“ braucht eine Quelle: Umbenennung am 2026-11-30 belegt, neues Agents Window open beta, `partially-available` (REVIEW-E12); da Cursor unter `competitors.known` steht, die Lücke unter Limitations nennen - checks: R07, Coverage; testingcatalog re-opened
- not significant: F-006, F-015, F-025, F-027, F-030, F-032, F-037, F-042, F-043, F-045, F-046, F-047, F-048, F-050, F-053, F-055, F-058, F-063, F-066, F-067, F-068, F-069, F-072, F-075, F-077, F-078, F-079, F-080, F-081, F-082, F-083, F-084

## Follow-up requests
- FU-01: target solutions - about F-017 - Zeigt Conductor in einem Release der letzten 365 Tage (Changelog ab 2025-12-14 oder aktuelle Doku) einen nach Zustand wechselnden Knopf für den nächsten Schritt an fester Stelle, und welche Aktion in welchem Zustand? - why: F-024 ist der einzige externe Musterbeleg für A-06; bestätigt Conductor den Knopf nicht, ruht das Muster nur auf einer GitHub-Preview; nicht blockierend, die Senkung auf low gilt auch ohne Antwort.

## Approval
- approval: approved
