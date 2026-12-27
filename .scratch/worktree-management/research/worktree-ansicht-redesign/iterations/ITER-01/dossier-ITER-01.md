---
id: worktree-ansicht-redesign-dossier
type: dossier
title: "Research dossier: Redesign der Worktree-Ansicht"
status: in-review
item_ref: pasted-2026-12-14
item_title: Redesign der Worktree-Ansicht
tracker: other
iteration: ITER-01
mode: standard
researched_on: 2026-12-14
product: Minimap
repository_commit: abb81a62a7d3563d9e97d9415859f3e27e331cb3
recommendation: reshape
confidence: low
writeback: proposed
requires_po_review: true
previous_iteration: none
tags: []
---

# Redesign der Worktree-Ansicht

## Summary

- Recommendation: reshape — confidence low
- Why: Außerhalb von Minimap ist wiederkehrend belegt, dass Nutzer paralleler Agenten nicht ablesen können, ob ein Worktree fertig, zurückgeführt oder noch aktiv ist, und dass Aufräumen Arbeit kostet (F-003). In Minimap stapelt die Ansicht neun gleichrangige Blöcke, verdeckt Commits im Zustandswort und zeigt den Hauptordner als Worktree mit Lücken (F-028, F-029, F-010). Der nächste Schritt und sein Sperrgrund lassen sich aus vorhandenen Daten ableiten, ohne neue Git-Befehle (F-061). Eine eigene Seite gefährdet aber die Terminals der Kacheln (F-064), deshalb führt eine neue Rangfolge in der bestehenden Ansicht mit Faktenwörtern statt Urteil (F-073). Riskanteste Annahme ist A-22: Ob andere Nutzer die Unordnung so erleben wie der PO und Stand und Schritt über den Sessions wollen, ist offen; die Vorbilder sprechen eher für die Session als Hauptinhalt (F-087). EXP-01 und EXP-02 prüfen das am Clickdummy.

## The item as written

```text
ich möchte nun an der worktree ansicht arbeiten und die view grundsätzlich redesignen, lass uns dazu auf einen neuen worktree gehen und mit dem ui-clickdummy skill und dem feature-research skill eine solide informations architektur aufbauen
```

## Framing

- Problem hypothesis: [hypothesis] Wer mit Agenten in mehreren Worktrees arbeitet, öffnet die Ansicht eines Worktrees, um zu beurteilen, ob dessen Arbeit zurück in die Basis darf, und um den nächsten Schritt seines Lebenszyklus zu tun. Die heutige Ansicht stapelt Kopf, Faktenzeile, Session-Raster und drei Listen ohne Rangfolge; das Urteil und der nächste Schritt sind nicht abzulesen, und der Hauptordner wirkt als Worktree mit fehlenden Teilen (E-001, E-002, E-004, E-005, E-006).
- Target users: [hypothesis] Entwickler, die mit Minimap mehrere Claude-Code-Sessions in Worktrees eines Ordners laufen lassen, einschließlich Autopilot-Läufen (E-011).
- Desired outcome: [hypothesis] In der Ansicht eines Worktrees ist ohne Suchen erkennbar, in welchem Abschnitt seines Wegs er steht, was seit der Abzweigung passiert ist und welcher Schritt als Nächstes ansteht oder warum er gesperrt ist; der Reiter und die Ansicht folgen einer gemeinsamen Ordnung; der Hauptordner hat eine eigene, passende Gestalt (E-002).
- Proposed solution (candidate, from the epic): Grundsätzliches Redesign von Ansicht und Reiter mit einer neuen Informationsarchitektur, erprobt in einem Clickdummy.
- Already covered: Reiter „Worktrees“ und Worktree-Ansicht mit Kopf, Faktenzeile, Raster, Commits, geänderten Dateien und offenen Änderungen sind gebaut, Status implemented-unreleased, Tickets 09 und 16 in der Prüfspalte (E-003, E-007, E-008, E-009). Die Recherche zielt auf die Ordnung dieser Inhalte, nicht auf neue Git-Daten.
- Research questions:
  - Q-problem-01: Welche Aufgaben haben Entwickler, wenn sie die Arbeit eines Agenten in einem Worktree oder Branch ansehen (prüfen, zusammenführen, aufräumen), und in welcher Reihenfolge? (A-01)
  - Q-problem-02: Welche Belege für Unordnung oder unklaren nächsten Schritt stehen in Tickets, Kommentaren und früheren Recherchen des Bereichs? (A-02, A-06)
  - Q-problem-03: Welche Schmerzen berichten Nutzer paralleler Agenten-Werkzeuge beim Prüfen und Abschließen von Worktrees? (A-01)
  - Q-problem-04: Welche Rolle spielt der Hauptordner für diese Nutzer neben den Worktrees? (A-03)
  - Q-solutions-01: Wie ordnen vergleichbare Werkzeuge die Detailansicht eines Worktrees oder Branches mit Agentenarbeit (Reihenfolge, Hauptinhalt, nächste Aktion)? (A-01, A-02)
  - Q-solutions-02: Wie zeigen sie Lebenszyklus, Bereitschaft zum Zusammenführen und Sperrgründe? (A-06)
  - Q-solutions-03: Wie behandeln sie den Haupt-Checkout neben den Worktrees? (A-03)
  - Q-solutions-04: Welche Muster nutzen sie für Liste und Detail (Seitenleiste zu Ansicht)? (A-04)
  - Q-product-fit-01: Wie passt eine neue IA zu den Grundsätzen in PRODUCT.md und den Glossarbegriffen? (A-06, A-08)
  - Q-product-fit-02: Welche bestehenden oder geplanten Teile überschneiden sich (Alle Sessions, Session-Kopf, Ticket-Details, Verified Delivery, Autopilot, Workspace)? (A-04, A-07)
  - Q-product-fit-03: Welche Entscheidungen der Spec (Q11, Q28-Q32, Q35-Q39) würde das Redesign ändern? (A-02)
  - Q-feasibility-01: Welche Daten liegen heute im Renderer zum Worktree vor, und lässt sich daraus der nächste Schritt und sein Sperrgrund ohne neue Git-Befehle ableiten? (A-05)
  - Q-feasibility-02: Was kostet es, die Ansicht aus dem Modus des Session-Rasters zu lösen, wenn Kacheln samt Terminal gemountet bleiben müssen? (A-07)
  - Q-feasibility-03: Wie groß ist der Umbau von Ansicht und Reiter (Komponenten, Tests, E2E)? (A-05)
  - Q-ux-01: Welche Inhalte zeigen Ansicht und Reiter heute je Zustand (läuft, offene Änderungen, n voraus, zusammengeführt, Squash, fehlt, nicht vorbereitet, Hauptordner), in welcher Reihenfolge und Gewichtung? (A-02)
  - Q-ux-02: Welche Informationen braucht „Arbeit prüfen“ und welche „Lebenszyklus steuern“ je Zustand, und was ist Rauschen? (A-01, A-06)
  - Q-ux-03: Wie lässt sich der nächste Schritt oder sein Sperrgrund zeigen, ohne erklärende Sätze? (A-06)
  - Q-ux-04: Welche eigene Gestalt braucht der Hauptordner? (A-03)
  - Q-ux-05: Wie hängen Reiter und Ansicht zusammen (Navigation, Tastatur, Zugänglichkeit)? (A-04)
  - Q-ux-06: Wo stehen die Sessions in einer Ansicht, deren Hauptzweck Prüfen und Steuern ist? (A-07)
  - Q-risk-01: Welche Risiken bringt es, Aufräumen, Entfernen und Zusammenführen prominenter zu zeigen? (A-08)
  - Q-risk-02: Welche Risiken entstehen, wenn ein veralteter Git-Stand als Entscheidungsgrundlage oben steht? (A-05, A-06)
  - Q-risk-03: Welche Risiken für Gewohnheit, Regression und Zugänglichkeit bringt der Umbau? (A-07)
  - Q-review-01: Tragen die Belege die Zwecke „prüfen“ und „steuern“ über die Aussage des PO hinaus? (A-01)
  - Q-review-02: Ist die vorgeschlagene IA eine Ordnung der vorhandenen Daten, oder schleicht sich eine Git-Oberfläche ein? (A-05, A-08)

## Product context

- Repository: C:/Projects/Minimap (lokal), branch main, commit abb81a62a7d3563d9e97d9415859f3e27e331cb3 [fact] (E-009)
- Related capabilities (release status from enum release_status, references/research-record.md section 4a):

| Capability | Release status | Basis | Evidence |
|---|---|---|---|
| Worktree-Ansicht als gefiltertes Session-Raster mit Kopf (Q28) | implemented-unreleased | repo:src/renderer/src/components/sessions/SessionOverview.vue@abb81a62a, keine Release-Tags | [fact] (E-004, E-009) |
| Faktenzeile, Commits, geänderte Dateien, offene Änderungen (Q35) | implemented-unreleased | repo:src/renderer/src/components/sessions/WorktreeDetails.vue@abb81a62a, Ticket 16 stage verify | [fact] (E-005, E-006, E-007) |
| Reiter „Worktrees“ mit Hauptordner-Zeile, Menü, Abschnitt „Zusammengeführt“ (Q11, Q29-Q32) | implemented-unreleased | repo:.scratch/worktree-management/issues/09-reiter-worktrees.md@abb81a62a, stage verify | [fact] (E-008) |

- Related backlog items: worktree-management/09 (Reiter, verify), /16 (Details, verify), /17, /18, /20, /21, /22, /24 (Zustände, Sperrgründe, Wege; alle stage verify); verified-delivery (Integration, PR- und CI-Status); always-on-agents (Autopilot legt Worktrees an).
- Existing research: .scratch/worktree-management/research/best-practices-2026-12-09.md, .scratch/worktree-management/research/seitenleiste-ux-2026-12-10.md (E-010), C:/Projects/Minimap/docs/research/Minimap-Product-Research-Report-2026-12-10.md (nur im Haupt-Checkout, nicht versioniert).

## Users and problem

- Jobs to be done: Wenn ein Agent in seinem Worktree fertig ist, möchte ich sehen, was er seit der Abzweigung getan hat und ob es zurück in die Basis darf, damit ich es zusammenführe und den Worktree danach ohne Verlust loswerde [signal] (F-001, E-012, E-013). Wenn sich Worktrees angesammelt haben, möchte ich sehen, welche fertig und zurückgeführt sind, damit ich nur diese entferne [signal] (F-003, E-021, E-022).
- Segmente: Entwickler mit mehreren parallelen Agenten, die im Agenten-Werkzeug prüfen und zurückführen [signal] (F-001, F-002); Nutzer, die im PR-Werkzeug oder in der IDE prüfen und für die eine Prüfansicht zweitrangig ist [signal] (F-014, E-028); Autopilot-Nutzer, bei denen je fertigem Ticket ein Worktree zum Prüfen entsteht [observation] (F-008, E-039; Autopilot planned).
- Pains: Zustand fertig, zusammengeführt oder aktiv nicht ablesbar, Aufräumen mühsam oder verlustreich [signal] (F-003); Review als Engpass [signal] (F-002); Überblick über Worktree und Aufgabe geht verloren [signal] (F-004). In Minimap selbst: nächster Schritt und Sperrgrund wiederholt unsichtbar, einzeln im Kopf nachgebessert [observation] (F-005); Unordnung nur vom PO berichtet [observation] (F-007, E-002).
- Workarounds today: zweiter Agent als Prüfer, Zusammenführen nacheinander, Listen außerhalb, eigene Aufräum-Skripte, Selbstbau-Werkzeuge [signal] (F-015, E-025, E-027).
- Haupt-Checkout: Ziel der Zusammenführung, Testort, Arbeitsort für kleine Aufgaben [signal] (F-009); in Minimap Träger der Basis, aber als Worktree mit Lücken gezeigt [observation] (F-010).
- Frequency and severity: Verlust- und Aufräumfälle wiederkehrend in mehreren unabhängigen Quellen [signal] (F-003); Häufigkeit, mit der Minimap-Nutzer die Ansicht öffnen, und Zeitkosten je Review [unknown] (search log: ITER-01/staging/problem.md).

## Prior art and alternatives

| Alternative | How it solves the problem | Capability state | As of | Evidence |
|---|---|---|---|---|
| Conductor | Detail um den Chat, Git-Panel „Uncommitted“/„Committed“, Reiter „Checks“ als letzte Prüfrunde, ein Knopf oben rechts für den nächsten Schritt (Stand 2025-08, Fortbestand nicht belegt), Merge im Produkt, Seitenleiste gruppiert nach backlog/in progress/in review/done, Archiv für fertige Workspaces | available | 2026-12-14 | [fact] (F-016, F-017, F-023, F-026, E-045, E-046, E-048, E-049, E-051) |
| Claude Code Desktop | Chat in der Mitte, Kartenleiste mit Ort, Änderungen, PR mit CI, „Merge when ready“, Auto-Archiv nach PR-Merge | available | 2026-12-14 | [fact] (F-018, E-055) |
| OpenAI Codex App | Review-Pane mit Umfängen (Unstaged, Staged, Commit, Branch, Last turn); „Local“ als Vordergrund, „Worktree“ als Hintergrund, „Handoff“ | available | 2026-12-14 | [fact] (F-019, E-056, E-057) |
| GitHub PR-Seite | Merge-Box mit fehlschlagenden Checks zuerst; Merge-Status oben; Übersicht mit Bereitschaft und nächsten Aktionen zuerst | partially-available | 2026-12-14 | [fact] (F-020, E-060, E-061, E-062) |
| worktrunk | dichte Listenzeile mit Statussymbolen, uncommitted, voraus/zurück, CI; Statuszeile mit denselben Zellen wie die Zeile; Primary worktree mit `^` | available | 2026-12-14 | [fact] (F-021, F-023, F-027, E-058) |
| GitHub Desktop | Liste „Main worktree“ und „Linked worktrees“, Haupt-Worktree nicht löschbar | available | 2026-12-14 | [fact] (F-021, E-065) |
| VS Code, GitKraken | „Current folder“ gegenüber „New worktree“; Branch und Ordner je Eintrag | available | 2026-12-14 | [fact] (F-021, E-063, E-064) |
| Conductor Spotlight | Arbeit eines Workspaces im Haupt-Checkout testen, laut Doku experimentell | partially-available | 2026-12-14 | [fact] (F-009, E-031) |
| Grok Build (ehemals Cursor), Agents Window | open beta, Detailansicht nicht untersucht | partially-available | 2026-12-14 | [fact] (F-085, E-151) |
| Manuell (Terminal plus PR-Seite), Graphite, Linear/Jira | nicht geprüft | unknown | 2026-12-14 | [unknown] (F-085) |

- Muster: Bereitschaft und nächster Schritt oben oder an fester Stelle, schwach belegt [inference] (F-024); Listenzeile = Identität und Zustand, Details erst im Detail [fact] (F-023); Änderungen getrennt nach nicht committet und committet [fact] (F-025); erledigte verlassen die aktive Liste [fact] (F-026); Haupt-Checkout ist bei sechs von sieben geprüften Werkzeugen ein eigenes Objekt [fact] (F-021).
- Abweichungen: Vorbilder zeigen Zustand meist als Symbol [fact] (F-027), merge selbst und bauen das Detail um eine Unterhaltung [inference] (F-022, F-087).

## Market and trends

Not run in standard mode: kein Auslöser (keine neue Marktkategorie, keine Regulierung, keine Paritätsbehauptung).

## Product fit

- Vision and strategy fit: Stufe, nächster Schritt oder Sperrgrund als Wort setzen „where am I needed?“ und „always also in words“ fort [inference] (F-048, E-066); Spannung mit „What needs you comes first“, wenn Sessions tiefer rücken [inference] (F-049).
- Leitplanken: merged nie, Rückfrage vor Zerstörendem, fragt nicht von selbst, keine Sammelaktion [observation] (F-051); Git-Interface-Drift bei Diff je Datei, Commit, Konfliktvorschau, PR/CI oder Knöpfen, die `git` ausführen [inference] (F-052).
- Begriffe: Glossar, Katalog und Tickets weichen ab, Session-Status heißt „frei“, kein Begriff für Stufe [observation] (F-050).
- Overlaps: Variante von „Alle Sessions“ [observation] (F-056); Verified Delivery und GitHub planen Prüfen, Diff, PR/CI [inference] (F-054); Autopilot erwartet Läufe in der Ansicht [observation] (F-058); Workspace kaum [observation] (F-053); Wege über Session-Kopf ja, Ticket-Hinweis nein [observation] (F-042).
- Dependencies: Abnahme der Tickets 09, 16, 18, 20, 22, 24 [observation] (F-057); revidierte Spec-Entscheidungen Q28, Q29, Q35, Runde 3, Q32 [inference] (F-055).

## Feasibility

- Architecture impact: Renderer-Komponenten der Ansicht und des Reiters, eine neue reine Funktion „nächster Schritt“ unter `src/renderer/src/sessions/`, i18n de/en; kein Hauptprozess, kein IPC, kein ADR, solange die IA ohne Konfliktvorschau, Remote und PR/CI auskommt [inference] (F-060, F-061, F-059, F-066).
- Effort: l — basis: worktree-management/09 (16 Dateien, +1747) und /16 (23 Dateien, +1245) als Vergleich; mit Lösen vom Raster eher xl (F-065, E-097, E-099).
- Technical risks: Terminals hängen an Kachel-Slots, eine eigene Seite verlangt Umbau der Slot-Zuordnung [inference] (F-064, F-068); Details nur für den gezeigten Worktree, der Reiter kann keine Commit-Zahlen zeigen [observation] (F-062); `SessionOverview.vue` nahe an der Zeilengrenze [observation] (F-063).
- Quality characteristics affected (ISO/IEC 25010:2023): interaction capability (Rangordnung, Sperrwort), reliability (nur bei eigener Seite: Terminal-Resize, verlorener Slot), maintainability (eine zentrale Schritt-Regel statt verteilter), performance efficiency unverändert, security und safety unverändert bei denselben Rückfragen [inference] (F-067).

## UX and workflow

- Current workflow: Öffnen über Reiter, „+n“, Menü ⋯ oder Worktree-Chip im Session-Kopf [observation] (F-042); in der Ansicht neun gleichrangige Blöcke, die Prüfinhalte unter dem Raster [observation] (F-028); das Urteil verbindet vier Stellen [inference] (F-046).
- Inhaltsinventar je Zustand (Stand abb81a62a, nur am Code geprüft) [observation] (F-028, E-102, E-103, E-108):

| Element | sauber | offene Änd. | n voraus | Ticket erl. + voraus | zusammengef. | zus. anderswo | Squash | fehlt | nicht vorbereitet | Hauptordner |
|---|---|---|---|---|---|---|---|---|---|---|
| Zustandswort (Meta) | „sauber“ | „offene Änderungen“ (verdeckt Commits voraus) | „n Commits voraus“ | „Ticket erledigt · n Commits voraus“ | „zusammengeführt“ | „zusammengeführt in main · Hauptordner auf x“ | „zusammengeführt (Squash)“ | „fehlt“ (rot) | „… · nicht vorbereitet“ | nur Branch |
| „Zusammenführen …“ | aktiv | aktiv | aktiv | hervorgehoben | nein | nein | nein | nein | wie Zustand | nein |
| Explorer / Terminal | ja | ja | ja | ja | ja | ja | ja | gesperrt ohne Wort | ja | ja |
| Lebenszyklus-Knopf | „Worktree entfernen …“ | keiner | „Worktree entfernen …“ | dto. | „Aufräumen“ oder gesperrt mit Wort | „Worktree entfernen …“ | „Aufräumen“ | „Eintrag entfernen …“ | „Vorbereiten“ | keiner |
| Faktenzeile | Commit · Zeit · n zurück · Ordner | dto. | dto. | dto. | dto. | dto. | dto. | Ordner | dto. | Commit · Ordner |
| Commits / Dateien | „Keine Commits“ | Listen | Listen | Listen | Listen | Listen | Listen | je nach Lesen | wie Zustand | fehlen |
| Offene Änderungen | „Keine Änderungen“ | Liste | leer | leer | leer | leer | leer | fehlt | wie Zustand | Liste |
| Raster + „Neue Session“ | ja | ja | ja | ja | ja | ja | ja | Start gesperrt | ja | ja, ohne Worktree |
| Reiter: Zeile | plus „Basis n neuer“ | dto. | dto. | dto. | unter „Zusammengeführt (n)“ | dto. | dto. | rot | Zusatz | schmale Zeile |
| Reiter: Knopf | keiner | keiner | keiner | keiner | „Aufräumen“ | keiner | „Aufräumen“ | keiner | keiner | keiner |

- Befunde am Bestand: Zustandswort verdeckt Commits voraus [observation] (F-029); zwei Wörter für denselben Abstand [observation] (F-030); nächster Schritt nur in einem Fall hervorgehoben, Werkzeuge gleichrangig [observation] (F-031); gesperrte Knöpfe teils ohne Wort und nicht fokussierbar [observation] (F-032); Prüfspalte ohne Wort [observation] (F-033); Reiter und Ansicht in zwei Ordnungen [observation] (F-037); ein Primärknopf je Ansicht, heute „Neue Session“ [observation] (F-035).
- Proposed workflow change: Block „Stand und nächster Schritt“ unter dem Namen [recommendation] (F-034); Sessions als Teil des Stands, „braucht dich“ vor dem Lebenszyklus-Schritt [recommendation] (F-039); Hauptordner als Ziel mit abzweigenden Worktrees [recommendation] (F-036); Reiter als Index mit denselben Feldern wie der Stand-Block [recommendation] (F-038); eine Regel „gesperrt → Name · Wort“ für alles [observation] (F-047).
- Usability concerns: unbekannter Zustand braucht eigenen Ausdruck [observation] (F-044); Barrierefreiheit (Rollen, `aria-disabled`, Live-Region, `nav`) [inference] (F-045); Wunsch nach Prüfen und Steuern und Ruhe des Schritts nur Hypothesen [hypothesis] (F-040, F-041).

## Risks

- Security: keine neue Angriffsfläche ohne neue Git-Befehle, Remote-Abfragen oder Dateiziele mit Systemprogramm [inference] (F-079).
- Privacy: Autorennamen aus Commits werden schon heute lokal gezeigt; Vorschriften nicht geprüft [unknown] (F-080).
- Trust and AI control: „Zusammenführen“ als Primärknopf kann wie ein Merge durch Minimap wirken [inference] (F-072); der Schritt startet einen Agenten mit Schreibrechten auf die Basis [inference] (F-081); „bereit“ verspräche eine Prüfung, die es nicht gibt [fact] (F-073); Zustand misst gegen die lokale Basis und hinkt bis 20 s [fact] (F-074, F-075).
- Datenverlust: Schutz liegt im Hauptprozess und bleibt [fact] (F-071); ein hervorgehobenes Aufräumen gefährdet ignorierte Dateien wie `.env` [inference] (F-070); beim Hauptordner darf kein Lebenszyklus-Schritt erscheinen [inference] (F-078).
- Legal and compliance: [unknown] (F-080).
- Adoption: Gewohnheitsrisiko klein, Regressionsrisiko in sieben Testdateien [inference] (F-077); Tastaturmodell des Reiters verlangt, dass jeder Schritt auch im Menü und im Namen der Zeile steht [fact] (F-076); eigene Seite gefährdet gemountete Terminals [inference] (F-064).

## Value and metrics

Not run in standard mode: kein Auslöser (kein Preis-, Paket- oder Geschäftsziel im Auftrag).

## Findings

Zusammengeführt aus sechs Perspektiven (problem, solutions, product-fit, feasibility, ux, risk). Wo mehrere Perspektiven dasselbe sagten, steht ihre Herkunft in Klammern.

### problem

- F-001 [signal] Nach einem Agentenlauf folgen die Aufgaben in einer Reihenfolge: laufen lassen und testen, Diff lesen und Nacharbeit anstoßen, entscheiden und zurückführen (lokaler Merge oder PR), Worktree und Branch aufräumen; schwer wird es, wenn mehrere Worktrees gleichzeitig in verschiedenen Schritten stehen. Die Reihenfolge geben vor allem Hersteller vor (E-045, E-015, E-016); das Nutzersignal ruht auf zwei Herkünften ohne Datum (E-013, E-014). „Diff lesen“ zeigt die Ansicht nicht (F-086). Konfidenz medium. (problem; revidiert nach Review)
- F-002 [signal] Wer viele Agenten parallel laufen lässt, nennt das Prüfen der Diffs den Engpass, nicht das Schreiben; Arbeit bleibt halb geprüft liegen (E-017, E-018, E-019, E-020). Konfidenz medium. (problem)
- F-003 [signal] Ob ein Worktree fertig, zusammengeführt, verwaist oder noch aktiv ist, ist in heutigen Werkzeugen nicht ablesbar; Folgen sind von Hand aufgeräumte Worktrees, belegter Plattenplatz (13,8 GB, 3,0 GB) und verlorene Commits und offene Änderungen (29 gelöschte Worktrees) (E-021, E-022, E-023, E-024, E-025). Konfidenz high. (problem)
- F-004 [signal] Bei mehreren parallelen Agenten verlieren Nutzer den Überblick, welcher Worktree zu welcher Aufgabe gehört und ob er läuft, fertig oder blockiert ist; sie führen Listen außerhalb der Werkzeuge. Tragend ist eine Quelle (E-013); E-027 ist Eigenwerbung, E-043 handelt von blockierten Sessions (E-013, E-027, E-043). Konfidenz low. (problem; revidiert nach Review)
- F-005 [observation] Eine interne Expertenprüfung (UX-Review vom 2026-12-11, ohne genannte Person, Dokument nicht im Repo) fand in mindestens vier Tickets (18, 21, 22, 24) einen fehlenden oder unsichtbaren nächsten Schritt oder Sperrgrund; die Befunde sind in 18, 20, 22, 24 umgesetzt, jede Lösung fügte dem Kopf eine Aktion, ein Wort oder einen Zustandsteil hinzu. Das ist kein Nutzerbeleg und zählt nicht als Problembeleg für A-02 (E-035, E-036, E-037, E-038). Konfidenz medium. (problem; revidiert nach Review)
- F-006 [inference] Die Ansicht ist durch Anbau entstanden: Sie begann als gefiltertes Session-Raster (Q28, auch im ersten Clickdummy), Commits und Dateilisten kamen mit Ticket 16 unter das Raster, Aktionen und Zustandsteile aus 17, 18, 20, 22, 24 in den Kopf; kein Ticket legte eine Rangfolge fest. Das erklärt die Unordnung, belegt aber nicht, dass Nutzer daran scheitern (E-003, E-007, E-035, E-036, E-038, E-113, E-086). Konfidenz medium. (problem, ux, product-fit)
- F-007 [observation] Dass die Ansicht ungeordnet und der nächste Schritt unklar sei, berichtet nur der PO (E-002); Tickets, Kommentare, Prototyp-README und Recherchen des Bereichs sagen es nicht, Runde 3 des Clickdummys wurde abgenommen (E-042, E-002). Konfidenz medium. (problem)
- F-008 [observation] Laut Spec des Autopiloten (Stand planned, kein Wächter im Code; repo:.scratch/always-on-agents/spec.md@abb81a62a) soll ein Lauf mit Ticket in der Prüfspalte enden, Worktree und Branch bleiben, ohne Merge; je fertigem Ticket entstünde ein Worktree, den der Nutzer prüfen, zurückführen und aufräumen muss. Die Konfidenz gilt für den Inhalt der Spec, nicht für heutiges Verhalten (E-039, E-040, E-041). Konfidenz high. (problem; revidiert nach Review)
- F-009 [signal] Der Haupt-Checkout ist für Nutzer paralleler Agenten das Ziel der Zusammenführung, der Ort zum Testen (oft nur ein Worktree zur Zeit) und für kleine Aufgaben ein Arbeitsort ohne Worktree; Hersteller bauen eigene Wege zurück in den Haupt-Checkout (Conductor Spotlight, laut Doku experimentell, also partially-available; Codex Handoff) (E-031, E-016, E-032, E-013, E-014, E-033, E-034). Konfidenz medium. (problem; revidiert nach Review)
- F-010 [observation] Minimap behandelt den Hauptordner schon als Träger der Basis (Q39, Glossar), zeigt ihn aber als Worktree mit Lücken: dieselbe Ansicht mit H1 „Hauptordner“, nur Explorer und Terminal, Meta nur Branch, Faktenzeile nur Commit und Ordner, nur „Offene Änderungen“; im Reiter ist er dagegen schon eine eigene schmale Zeile ohne Menü (E-003, E-005, E-044, E-112, E-105, E-069, E-074). Konfidenz high. (problem, ux, product-fit)

### user-need

- F-011 [signal] Geäußerte Wünsche gelten Aktionen am Ende des Lebenszyklus (Merge back mit Konfliktlösung, Sammel-Aufräumen, `claude --cleanup`); keiner verlangt ausdrücklich eine Ansicht (E-026, E-022, E-021). Konfidenz medium. (problem)
- F-012 [inference] „Arbeit prüfen“ braucht: (a) ob eine Session noch arbeitet oder dich braucht, (b) den Stand des Tickets (Prüfspalte, erledigt), (c) Commits seit der Abzweigung, (d) geänderte Dateien mit Zeilen, (e) ob etwas nicht committet ist, (f) ob die Basis weitergelaufen ist, gezeigt nur als „n Commits zurück“ (eine Konfliktvorschau gibt es nicht und bräuchte einen neuen Befehl, F-059); Rauschen dafür sind HEAD-Hash, Ordnerpfad, „Pfad kopieren“, Statuszähler, Shell-Kacheln und gleichrangige Knöpfe Explorer/Terminal. Alles liegt vor, (c) bis (e) aber unter dem Raster (E-114, E-115, E-005, E-006, E-003, E-117). Konfidenz medium. (ux; revidiert nach Review)
- F-013 [recommendation] Vorschlag: „Lebenszyklus steuern“ bekommt je Zustand genau einen hervorgehobenen Schritt: nicht vorbereitet → „Vorbereiten“; n voraus und Ticket erledigt → „Zusammenführen …“; n voraus mit offenem Ticket und sauber → keiner hervorgehoben, beide Wege („Zusammenführen …“, „Worktree entfernen …“) eine Ebene tiefer; zusammengeführt mit Basis im Hauptordner → „Aufräumen“; zusammengeführt anderswo → „Worktree entfernen …“; Squash → „Aufräumen“; fehlt → „Eintrag entfernen …“; fehlt · fremd gesperrt, offene Änderungen → keiner. Der Code bietet heute bei „voraus“ und „sauber“ zwei Wege (E-088, E-150), die Auswahl ist also eine neue Produktregel (A-17). Einziger Sperrgrund der Regeln sind laufende Sessions und offene Terminals (E-108, E-109, E-107, E-003). Konfidenz medium. (ux; revidiert nach Review)

### segment

- F-014 [signal] Gegensignal: Ein Teil der Nutzer prüft und führt im PR-Werkzeug oder in der IDE zusammen; für sie ist eine Prüfansicht im Agenten-Werkzeug zweitrangig, ein Nutzer mit 10–20 Conductor-Worktrees sieht den Engpass nicht im Review (E-028, E-029, E-030, E-015). Konfidenz medium. (problem)

### workaround

- F-015 [signal] Umgehungen heute: zweiter Agent als Prüfer, Zusammenführen nacheinander, Aufgabenliste außerhalb, eigene Aufräum-Skripte mit `git worktree remove --force` (selbst eine Verlustquelle) und selbst gebaute Werkzeuge (E-017, E-020, E-013, E-021, E-025, E-027). Konfidenz medium. (problem)

### prior-art

- F-016 [fact] Conductor baut die Detailansicht um den Chat; daneben ein Git-Panel mit „Uncommitted“/„Committed“ (seit 0.33.4), Diff Viewer und seit 0.31.1 einen Reiter „Checks“ als letzte Prüfrunde vor dem Merge (Git-Status, PR, CI, Kommentare, Todos); Doku und Changelog sind eine Herkunft (E-045, E-046, E-052, E-053, E-054). Konfidenz medium. (solutions; revidiert nach Review)
- F-017 [fact] Conductor zeigte im Release 0.8.1 (2025-08-25, außerhalb des Zeitfensters) den nächsten Schritt als einen Knopf oben rechts; der aktuelle Leitfaden „Review and merge“ nennt ihn nicht, sein Fortbestand ist nicht belegt (E-048, E-149). Seit 0.73.0 merged Conductor im Produkt, offene Todos blockieren das Mergen (0.73.1) (E-049, E-047, E-046). Konfidenz low. (solutions; revidiert nach Review)
- F-018 [fact] Claude Code Desktop zeigt je Session Chat in der Mitte und daneben Karten (Ort, Änderungen mit `+n −m`, PR mit CI-Status, „Merge when ready“); Sessions archivieren sich auf Wunsch nach PR-Merge (E-055, E-015). Konfidenz medium. (solutions)
- F-019 [fact] Die Codex-App hat ein Review-Pane mit Umfängen „Unstaged“, „Staged“, „Commit“, „Branch“, „Last turn“ und nennt den Haupt-Checkout „Local“ (Vordergrund) gegenüber „Worktree“ (Hintergrund), mit „Handoff“ zwischen beiden; zwei Seiten derselben Doku sind eine Herkunft (E-056, E-057, E-016). Konfidenz medium. (solutions; revidiert nach Review)
- F-020 [fact] GitHub stellt Bereitschaft und nächste Aktionen nach oben: Merge-Box mit fehlschlagenden Checks zuerst (GA 2025-03-04, außerhalb des Zeitfensters), Merge-Status oben (Preview 2026-03-05) und eine Übersichtsseite (opt-in Preview seit 2026-11-05, partially-available), die „merge status and next available actions to the top“ bringt, in „less than half the space“; alles eine Herkunft (E-060, E-061, E-062, E-059, E-120, E-121, E-122). Konfidenz medium. (solutions, ux; revidiert nach Review)
- F-021 [fact] Bei sechs von sieben geprüften Werkzeugen ist der Haupt-Checkout sichtbar von Worktrees getrennt: GitHub Desktop „Main worktree“ (nicht löschbar), worktrunk `^` „Primary worktree“, Codex „Local“, VS Code „Current folder“, Claude Code Desktop „in the project folder itself“; Conductor führt ihn nicht als Workspace; GitKraken beschreibt keine Markierung (E-065, E-058, E-056, E-063, E-055, E-045, E-064). Konfidenz high. (solutions; revidiert nach Review)
- F-022 [inference] Der Kandidat „Ansicht nach Stufe und nächstem Schritt, Hauptordner eigen, Reiter als Index“ liegt im Muster von Conductor, GitHub und Claude Code Desktop; anders ist der Objektzuschnitt: Dort ist die Detailansicht um eine Unterhaltung gebaut, Minimap bündelt mehrere Sessions je Worktree, für „Prüfung oben, Sessions darunter“ gibt es kein direktes Vorbild; die Vorbilder enden im eigenen Merge, Minimap nicht (E-046, E-048, E-055, E-061). Konfidenz medium. (solutions)

### ux

- F-023 [fact] Listenzeilen tragen bei Vorbildern Identität und Zustandszeichen, Diff, Checks und Blocker erst die Detailansicht; worktrunk zeigt im Kopf „the same cells as the worktree's row“, Conductor gruppiert nach backlog, in progress, in review, done (E-058, E-050, E-051, E-065, E-064). Konfidenz high. (solutions)
- F-024 [inference] Bereitschaft und nächster Schritt als oberstes Element sind als Muster schwach belegt: Conductor ruht auf einer veralteten Quelle (F-017), GitHub auf einer opt-in Preview (F-020), Claude Code Desktop zeigt PR und CI in einer Karte neben dem Chat, nicht oben; ob das in Minimap ruhig bleibt, belegt keine Quelle (E-048, E-149, E-061, E-062, E-055). Konfidenz low. (solutions; revidiert nach Review)
- F-025 [fact] Vorbilder trennen Änderungen in „noch nicht committet“ und „committet/Branch“ (Conductor, Codex, Claude Code Desktop, worktrunk) (E-052, E-057, E-055, E-058). Konfidenz high. (solutions)
- F-026 [fact] Erledigte Worktrees verlassen bei Vorbildern die aktive Liste (Conductor Archiv, Claude Code Desktop Auto-Archiv nach PR-Merge, Codex hält 15 mit Snapshot); Minimap hat dafür „Zusammengeführt (n)“ (E-045, E-055, E-056). Konfidenz high. (solutions)
- F-027 [fact] Vorbilder zeigen Zustand meist als Symbol oder Farbe (worktrunk, Conductor-Seitenleiste, Metadaten erst beim Hover); übertragbar sind das Abdunkeln erledigter Zeilen und gleiche Felder in Zeile und Kopf, nicht die Symbolsprache (E-058, E-050). Konfidenz medium. (solutions)
- F-028 [observation] Die heutige Ansicht stapelt neun gleichrangige Blöcke: Rückweg, H1 mit gleich gewichteter Knopfreihe, Meta-Zeile, Faktenzeile (schwächste Farbe), Statuszähler, Raster (flächenmäßig dominierend), Commits, Geänderte Dateien, Offene Änderungen, dann „n beendet“; die Inhalte zum Prüfen stehen unter dem Raster. Tabelle je Zustand unter „UX and workflow“ (E-102, E-103, E-105, E-106, E-107, E-108, E-109, E-110, E-111, E-112, E-116, E-004, E-005, E-006). Konfidenz high. (ux)
- F-029 [observation] `worktreeState` gibt bei offenen Änderungen immer „offene Änderungen“ zurück, bevor es Commits voraus prüft; ein Worktree mit 5 Commits und einer nicht committeten Datei heißt in Reiter und Kopf nur „offene Änderungen“ (E-107, E-106, E-005). Konfidenz high. (ux)
- F-030 [observation] Der Abstand zur weitergelaufenen Basis heißt im Reiter „Basis n neuer“, in der Ansicht „n Commits zurück“ (E-106, E-006, E-110). Konfidenz high. (ux)
- F-031 [observation] Die Knopfreihe der Ansicht beginnt mit „Zusammenführen …“, dann Explorer und Terminal, dann die Lebenszyklus-Aktion, alle gleich gewichtet; hervorgehoben wird nur „Zusammenführen …“ und nur bei erledigtem Ticket mit Commits voraus (`mergeNext`); „Aufräumen“, „Vorbereiten“, „Eintrag entfernen …“ stehen hinter den Öffnen-Knöpfen; „Zusammenführen …“ ist auch bei „sauber“ ohne Commits und bei „offene Änderungen“ aktiv (E-102, E-108, E-109, E-118). Konfidenz high. (ux)
- F-032 [observation] Das Muster „Name · Wort“ („Aufräumen · 1 Session läuft“) gilt für Vorbereiten, Aufräumen und Worktree entfernen; Explorer, Terminal (bei „fehlt“) und „Zusammenführen …“ sperren ohne Wort, mit nativem `disabled`, also nicht fokussierbar (E-108, E-109, E-102, E-103, E-119). Konfidenz medium. (ux)
- F-033 [observation] Reiter und Ansicht kennen vom Ticket nur „erledigt“ (`ticketDone`); ein Ticket in der Prüfspalte, der Endpunkt eines Autopilot-Laufs und Einstieg in „Arbeit prüfen“, erzeugt kein Wort; die Angabe liegt im Workflow-Store, nicht in Git (E-114, E-115, E-106). Konfidenz medium. (ux)
- F-034 [recommendation] Unter dem Namen ein Block „Stand und nächster Schritt“ ohne Satz: (1) das ganze Zustandswort mit allen Teilen („3 Commits voraus · 1 offene Änderung · Basis 2 neuer“), (2) genau ein hervorgehobener Schritt, gesperrt mit Wort, oder keiner, (3) Explorer, Terminal, Pfad kopieren und die übrigen Menüeinträge leise eine Ebene tiefer, dieselben wie im Reiter; gesperrte Knöpfe mit `aria-disabled` (E-117, E-118, E-119, E-108, E-120). Konfidenz medium. (ux)
- F-035 [observation] `WorktreeTop.vue` erlaubt höchstens einen Primärknopf je Ansicht, und das ist die Karte „Neue Session“; ein Lebenszyklus-Schritt als Hauptelement verlangt, dass „Neue Session“ zurücktritt oder der Schritt eine eigene, nicht primäre Hervorhebung bekommt (E-102, E-004). Konfidenz high. (ux)
- F-036 [recommendation] Der Hauptordner zeigt, wofür er da ist: ausgecheckter Branch und ob er die Basis ist („Hauptordner auf x“), seine offenen Änderungen und die Sessions, die dort arbeiten; kein Worktree-Zustand, keine Lebenszyklus-Knöpfe; alles aus heute gelesenen Daten (E-112, E-108, E-003, E-111). [hypothesis] Eine zusätzliche kompakte Liste der abzweigenden Worktrees wiederholte den Reiter und widerspricht F-038 und A-04 (siehe Contradictions, F-089). Konfidenz medium. (ux; revidiert nach Review)
- F-037 [observation] Reiter und Ansicht folgen zwei Ordnungen: Der Reiter ordnet nach Anlage und teilt in offen und „Zusammengeführt (n)“, die Ansicht nach Bausteinen; im Reiter fehlt „Zusammenführen …“, in der Ansicht „Basis n neuer“; Index und Detail teilen weder Felder noch Reihenfolge (E-103, E-104, E-124, E-102, E-010). Konfidenz high. (ux)
- F-038 [recommendation] Jede Reiterzeile zeigt dieselben Felder in derselben Reihenfolge wie der Stand-Block der Ansicht, kürzer; nur in der Ansicht leben Commits, Dateien, offene Änderungen, Sessions im Detail, beendete Sessions und Fakten (Ordner, Commit); nur im Reiter die Gruppierung und die Anzahl (E-103, E-104, E-102, E-123). Konfidenz medium. (ux)
- F-039 [recommendation] Sessions bleiben in der Ansicht als Teil des Stands: eine kompakte Zeile je laufender Session mit Statuswort, dringendste zuerst; „braucht dich“ führt vor dem Lebenszyklus-Schritt; „Neue Session hier“ sekundär; das volle Raster bleibt über „Alle Sessions“ erreichbar (E-004, E-116, E-108, E-124). Konfidenz medium. (ux)
- F-040 [hypothesis] Entwickler öffnen die Worktree-Ansicht vor allem, um zu beurteilen, ob die Arbeit zurück darf, und den nächsten Schritt zu tun; einzige direkte Quelle ist die vorgeprägte Auswahl des PO (E-002, E-011). Konfidenz low. (ux)
- F-041 [hypothesis] Ein einzelner hervorgehobener Schritt mit Sperrwort wird als ruhig erlebt, solange er nur in Ansicht und Reiterzeile steht, nie als Meldung (E-011, E-108). Konfidenz low. (ux)
- F-042 [observation] Wege in die Ansicht: Zeile oder „+n“ im Reiter, Menü ⋯ per Rechtsklick oder Umschalt+F10, und seit Ticket 22 der Worktree-Chip im Session-Kopf; der Hinweis „im Worktree <Name>“ auf Karte und in den Ticket-Details ist ein `<span>` ohne Weg (E-104, E-103, E-003, E-114, E-077, E-071, E-078). Konfidenz medium. (ux, product-fit)
- F-043 [inference] Neue Konzepte braucht die IA nicht; die Last liegt im Lesen zusammengesetzter Zustandswörter, und ein sichtbarer nächster Schritt macht ihre Bedeutung ohne Erklärsatz lernbar (E-104, E-110, E-114, E-010). Konfidenz medium. (ux)
- F-044 [observation] Die Ansicht kennt Lesen, Lesefehler, unbekannten Zustand und das Verschwinden des Worktrees; ein Zustand kann fehlen (`state` null), Details einzeln `null`; eine IA mit Zustand als oberstem Element braucht einen eigenen Ausdruck für „Zustand unbekannt“, sonst zeigt sie einen falschen Schritt oder springt (E-005, E-110, E-111, E-004, E-108, E-134, E-136). Konfidenz high. (ux, risk)
- F-045 [inference] Barrierefreiheit (WCAG 2.2 AA, am Code): Zustand immer als Wort (1.4.1 erfüllt); Reiterzeilen sind interaktive `<li>` ohne Rolle (4.1.2 teilweise); gesperrte Knöpfe mit `disabled` sind nicht fokussierbar, ihr Wort ist per Tastatur in der Ansicht nicht erreichbar; der Rückweg ist keine benannte `nav`; ein Stand-Block, dessen Schritt sich bei einer Beobachter-Meldung ändert, braucht eine ruhige Live-Region (4.1.3) (E-102, E-103, E-005, E-116, E-119, E-125, E-123). Konfidenz medium. (ux)
- F-046 [inference] Für das Urteil muss man heute vier Stellen verbinden: Zustandswort (Meta), Abstand zur Basis (Faktenzeile), Commits und Dateien (unter dem Raster, oft unter dem Falz) und laufende Sessions (Raster oder Zähler) (E-006, E-005, E-117, E-118). Konfidenz medium. (ux)
- F-047 [observation] Für Aktionen gibt es eine gemeinsame Regel in Menü ⋯, Reiter und Kopf („gesperrt → Name mit Wort“, `heldLabels`, `headerActions`); die neue IA kann sie unverändert für den nächsten Schritt übernehmen (E-108, E-102, E-004, E-011). Konfidenz high. (ux)

### product-fit

- F-048 [inference] Das Ziel (Stufe, nächster Schritt oder Sperrgrund ohne Suchen lesbar) setzt die Grundsätze aus PRODUCT.md fort („where am I needed?“, „always also in words“); „Aufräumen · 1 Session läuft“ (Ticket 18) ist ein gebautes Vorbild, Ticket 16 verlangt „Keine erklärenden Sätze“ (E-066, E-070, E-074). Konfidenz medium. (product-fit)
- F-049 [inference] Spannung: „What needs you comes first“ gilt für jede Ansicht, und „braucht dich“ ist ein Status von Sessions; die Worktree-Ansicht blendet `InboxAttentionLinks` heute aus. Rücken Sessions tiefer, darf „braucht dich“ nicht unter Git-Inhalten verschwinden (E-066, E-075, E-080). Konfidenz medium. (product-fit)
- F-050 [observation] Begriffe weichen ab: Das Glossar nennt fünf Zustandswörter, der Katalog hat zusätzlich „zusammengeführt (Squash)“ und „nicht vorbereitet“, Tickets 18 und 24 bringen zusammengesetzte Formen; das Statuswort einer Session heißt „frei“, nicht „bereit“; für „Stufe des Lebenszyklus“ gibt es keinen Begriff (E-067, E-084, E-070, E-072, E-083). Konfidenz high. (product-fit)
- F-051 [observation] Leitplanken: „Minimap merged nie selbst“ (Q4), Aufräumen nur mit Rückfrage, „fragt nicht von selbst nach“ (Q17), keine Sammelaktion (Q31), kein `--force` außer eng begrenzt (Q42, ADR 0016); ein hervorgehobener Schritt passt, solange er eine Session startet oder eine Rückfrage öffnet und nie von selbst auffordert (E-069, E-068). Konfidenz high. (product-fit)
- F-052 [inference] Zum Git-Interface würde das Redesign mit Diff je Datei, Vormerken, Commit, Konfliktvorschau oder Rebase aus der Ansicht, Knöpfen, die `git` ausführen statt eine Session zu starten, und PR/CI-Status; eine Gliederung nach Commits widerspräche außerdem Q1 (Git als eine Umsetzung unter mehreren, Ticket 14) (E-068, E-069, E-066, E-082). Konfidenz medium. (product-fit)
- F-053 [observation] Workspace und App-Rahmen überschneiden sich kaum: Kein Ticket unter app-rahmen hat die Worktree-Ansicht zum Gegenstand; Rückweg und Fokus beim Öffnen einer Session aus der Ansicht sind abzustimmen (E-085, E-066). Konfidenz low. (product-fit)
- F-054 [inference] „Arbeit prüfen“ greift in den Umfang von Verified Delivery vor (planned: Änderungen gegen die Basis, Diff je Datei, Konflikte, PR-Link, US01 „Prüfen“) und von GitHub (PR/CI); das Redesign sollte festlegen, was es selbst zeigt (Listen, Zahlen, Stand zur Basis) und was Verified Delivery bleibt (Diff, Nachweise, Abnahme, PR/CI) (E-079, E-082, E-068, E-074). Konfidenz medium. (product-fit)
- F-055 [inference] Ein Redesign revidiert Q28, Q35, Q29 und, bei einer gemeinsamen Ordnung von Reiter und Ansicht, „Aufbau des Reiters“ Runde 3 und Q32; neu platziert, inhaltlich unverändert: Q11, Q30, Q36–Q39, Q40; unberührt bleiben müssen Q4, Q16, Q17, Q27, Q31 (E-069, E-086). Konfidenz medium. (product-fit)

### dependency

- F-056 [observation] Die Worktree-Ansicht ist ein Modus von „Alle Sessions“: `RasterTop` tauscht den Kopf, `SessionOverview` zeigt dasselbe Raster ohne Tabellenmodus, blendet Kacheln anderer Worktrees mit `display: none` samt Terminal aus; die Terminals gehören nicht den Kacheln, sondern werden aus `EnvironmentTerminals.vue` per Teleport in die Slots der Kacheln gehängt (E-075, E-076, E-093, E-094, E-095, E-138, E-139). Konfidenz high. (product-fit, feasibility, risk)
- F-057 [observation] Abnahmekriterien der Tickets 09, 16, 18, 20, 22 und 24 (dazu 10/11) hängen am Kopf und Aufbau der heutigen Ansicht; alle stehen auf `ready-for-agent` mit `stage: verify`, Handprüfung und E2E teils offen (E-073, E-074, E-070, E-071, E-072). Konfidenz high. (product-fit)
- F-058 [observation] Die Autopilot-Spec erwartet Läufe in der Worktree-Ansicht und Aufgeben über „Aufräumen“ im Reiter; im Code gibt es keinen Wächter (planned), die Spec nennt Worktrees noch „nicht gebaut“, obwohl 04, 06, 07, 12 in verify stehen (E-080, E-081). Konfidenz medium. (product-fit)
- F-059 [observation] Nicht vorhanden sind (a) eine Konfliktvorschau gegen die Basis (neuer Lesebefehl), (b) Remote-Stand, PR und CI (neuer Zweck, neues ADR, Verified Delivery), (c) der Abstand des Hauptordners zu `origin`; Commits, Dateien mit Zeilen, offene Änderungen, voraus/zurück und Zeit des neuesten Commits sind vorhanden (E-089, E-091, E-101). Konfidenz high. (feasibility)

### feasibility

- F-060 [observation] Der Renderer hat je Worktree Zustand als Wort, Besitzer, Branch, Basis, `since`, `behind`, `head`, `offBase`, `unprepared`, `lockedByOther`, dazu die Angebote (`cleanUp`, `remove`, `prepare`, Sperrwort `held`) und `mergeNext` (E-087, E-088, E-089, E-092). Konfidenz high. (feasibility)
- F-061 [inference] „Nächster Schritt und warum gesperrt“ ist als reine Funktion aus vorhandenen Daten ableitbar, ohne neuen Git-Befehl; die Regeln stehen heute verteilt in `headerActions`, `heldLabels`, `mergeNext`; Namenskonflikt mit `nextStep` in `worktree-cleanup.ts` (E-088, E-089, E-090, E-092). Konfidenz high. (feasibility)
- F-062 [observation] Details (Commits, Dateien) gibt es nur für den gezeigten Worktree; ADR 0016 lässt die Befehle der Ansicht nur laufen, wenn sie offen ist. Ein Reiter als Index kann je Zeile nur `WorktreeView`-Felder zeigen, keine Commit- oder Dateizahlen (E-090, E-091). Konfidenz high. (feasibility)
- F-063 [inference] Solange die Ansicht in `SessionOverview.vue` bleibt, ist „Sessions tiefer“ eine Umstellung der Vorlage ohne Eingriff in Slots oder Terminals; Einschränkungen: das Raster muss alle Kacheln weiter enthalten, Kacheln unter dem Falz hängen später an, `SessionOverview.vue` hat 350 von 400 Codezeilen (E-093, E-095, E-098). Konfidenz medium. (feasibility)
- F-064 [inference] Eine vom Raster gelöste Seite mit eigenen Kacheln ließe zwei `SessionTile` mit derselben ID in denselben Slot schreiben; Terminals fielen beim Wechsel in den Parkplatz, mit Resize und erneutem Anhängen (terminal/24) (E-093, E-094, E-095, E-096, E-138, E-139, E-140). Konfidenz medium. (feasibility, risk)
- F-065 [inference] Größe des Umbaus `l` mit geringer Sicherheit: Basis Ticket 09 (16 Dateien, +1747) und Ticket 16 (23 Dateien, +1245); ein Neubau von Ansicht und Reiter ohne Hauptprozess liegt zwischen einem und beiden; mit Lösen vom Raster eher `xl`; die Folgearbeit an `Worktree*.vue` war mehrfach so groß wie die Erstcommits (50 Commits in vier Tagen) (E-097, E-098, E-099, E-100). Konfidenz low. (feasibility)
- F-066 [observation] Regeln liegen als reine Funktionen ohne Vue/Pinia, geprüft von fallow und ESLint (Komplexität, CRAP, 400 Codezeilen); ein Redesign ohne neue Git-Daten bleibt in Oberfläche und i18n, braucht keine neue Schicht und kein ADR (E-098, E-091). Konfidenz high. (feasibility)
- F-067 [inference] Qualitätsmerkmale: Interaktionsfähigkeit steigt über die Rangordnung, nicht über neue Daten; Performance unverändert, solange F-062 gilt; Zuverlässigkeit gefährdet nur bei eigener Seite (F-064); Wartbarkeit gewinnt durch eine zentrale Schritt-Funktion; Sicherheit unverändert bei denselben Rückfragen (E-088, E-095, E-096). Konfidenz medium. (feasibility)
- F-068 [recommendation] Nur falls die IA die Ansicht vom Raster löst: Spike von einem halben Tag, ob `EnvironmentTerminals.targetOf` einer Worktree-Seite Vorrang geben kann, ohne dass Terminals beim Wechsel ihre Größe verlieren oder neu anhängen (E-094, E-095). Konfidenz medium. (feasibility)
- F-069 [recommendation] Billigster Schnitt: reine Funktion „nächster Schritt“ mit einer Zeile im Kopf vor den Listen, Reihenfolge in `SessionOverview` umstellen, eigene Gestalt des Hauptordners aus vorhandenen Daten; ohne eigene Seite und ohne Konflikt- oder PR-Angabe (E-093, E-087, E-092). Konfidenz medium. (feasibility)

### risk

- F-070 [inference] Wird „Aufräumen“ oder „Worktree entfernen …“ als primärer Schritt hervorgehoben, steigen Bestätigungen ohne genaues Lesen; verloren gehen dann nicht Commits oder nicht verfolgte Dateien (gesperrt), sondern ignorierte Dateien wie ein geändertes `.env`, die die Rückfrage nur gekürzt nennt (E-126, E-127, E-128, E-129, E-130). Konfidenz medium. (risk)
- F-071 [fact] Der Schutz vor Datenverlust liegt im Hauptprozess: frische Prüfung vor jedem Git-Schritt (`freshState`, `--untracked-files=all`), Verweigerung bei offenen Änderungen, nicht verfolgten Dateien, laufenden Sessions und Basis anderswo, kein `--force`; ein Umbau ändert das nicht, solange er dieselben Store-Aktionen ruft (E-126, E-128, E-129, E-131). Konfidenz high. (risk)
- F-072 [inference] „Zusammenführen“ als Primärknopf kann wie „Minimap führt zusammen“ gelesen werden; die Ellipse ist heute das einzige Zeichen, dass erst die Vorlagenauswahl kommt und eine Session den Merge macht (E-126, E-132, E-130). Konfidenz medium. (risk)
- F-073 [fact] `mergeNext` hebt „Zusammenführen …“ hervor, wenn der Zustand „voraus“ und das Ticket erledigt ist; Konflikte, Tests oder CI fließen nicht ein. Ein Wort wie „bereit zum Zusammenführen“ verspräche eine Prüfung, die es nicht gibt (E-130, E-133). Konfidenz high. (risk)
- F-074 [fact] Der Zustand der Worktrees wird im Takt abgefragt (5 s, ohne Änderung 10 s, nach 30 s 20 s, bei Reflog-Bewegung früher); nur die Details der Ansicht lesen beim Öffnen und bei jeder Meldung neu. Alles misst gegen die lokale Basis, Minimap startet nie `git fetch`; ein auf dem Remote gemergter PR bleibt „n Commits voraus“ (E-134, E-135, E-136, E-126, E-137). Konfidenz high. (risk)
- F-075 [inference] Zwischen Anzeige und Klick kann der Zustand kippen, die Oberfläche hinkt bis zu 20 s; der Hauptprozess verweigert dann mit Grund (E-134, E-135, E-128). Konfidenz medium. (risk)
- F-076 [fact] Der Reiter nutzt roving tabindex (eine Tab-Stelle, Pfeile, Enter, Umschalt+F10); Knöpfe in der Zeile haben `tabindex=-1`; ein nächster Schritt in der Zeile ist für Tastatur und Screenreader nur erreichbar, wenn er auch im Menü steht und im Namen der Zeile genannt wird. Der zugängliche Name ist heute „Name, Zustand, Besitzer, Branch ← Basis“ (E-141, E-142, E-143, E-144). Konfidenz high. (risk)
- F-077 [inference] Gewohnheitsrisiko klein (unveröffentlicht, Tickets in verify), Regressionsrisiko in sieben Testdateien, darunter E2E 23, 24, 25 mit Aufräum- und Squash-Pfaden (E-145, E-146). Konfidenz medium. (risk)
- F-078 [inference] Bekommt der Hauptordner eine eigene Gestalt mit Schritt, darf dort kein Lebenszyklus-Schritt (Aufräumen, Entfernen, Zusammenführen) erscheinen; Git kann den Haupt-Worktree nicht entfernen (E-127, E-147). Konfidenz medium. (risk)
- F-079 [inference] Keine neue Angriffsfläche, solange keine neuen Git-Befehle, Remote-Abfragen oder Klickziele auf Dateien mit dem Systemprogramm dazukommen (E-126, E-148). Konfidenz medium. (risk)
- F-080 [unknown] Ob eine Vorschrift die Anzeige lokaler Git-Daten (Autorennamen) betrifft, wurde nicht recherchiert (search log: ITER-01/staging/risk.md). Konfidenz unknown. (risk)
- F-081 [inference] „Zusammenführen …“ startet einen Agenten mit Schreibrechten auf die Basis; je prominenter der Schritt, desto häufiger; Freigabe ist die Vorlagenauswahl (E-132, E-130). Konfidenz medium. (risk)
- F-082 [inference] Rückt das Raster ganz aus der Ansicht, sieht man laufende Kacheln eines Worktrees nur noch in „Alle Sessions“; ein kleiner Sessionblock mit Statuswort ist günstiger als ein Wegfall (E-075, E-080, E-069). Konfidenz low. (product-fit)

### other

- F-083 [signal] Nutzer investieren Aufwand in eigene Werkzeuge für Worktree-Status und Review oder geben Worktrees zugunsten mehrerer Checkouts oder Cloud-Agenten auf; Zahlungsbereitschaft für eine Minimap-Funktion ist nicht belegt (E-027, E-019, E-032, E-033, E-028, E-017). Konfidenz low. (problem)
- F-084 [unknown] Keine Belege für Nutzerklagen über überladene Worktree- oder Workspace-Detailansichten in anderen Werkzeugen gefunden (search log: ITER-01/staging/solutions.md). Konfidenz unknown. (solutions)
- F-085 [unknown] Graphite, Linear- und Jira-Branch-Panels und manuelle Abläufe wurden nicht geprüft (search log: ITER-01/staging/solutions.md). Cursor heißt seit 2026-11-30 Grok Build, sein neues Agents Window ist eine open beta (partially-available); seine Detailansicht wurde nicht untersucht (E-151). Konfidenz unknown. (solutions; revidiert nach Review)

### review

- F-086 [inference] „Arbeit prüfen“ heißt in den externen Belegen Inhalte prüfen (testen, Diffs lesen, Nacharbeit); die Ansicht zeigt keinen Diff je Datei (ADR 0016), Diff, Nachweise und PR/CI liegen bei Verified Delivery (planned). Was die Ansicht aus vorhandenen Daten leisten kann, ist „Stand beurteilen“: fertig, schon in der Basis, Basis weitergelaufen, Ticket in Prüfung oder erledigt. Für „Lebenszyklus steuern“ sind die Belege stärker (E-013, E-017, E-021, E-068, E-079). Konfidenz medium. (review)
- F-087 [inference] Alle gefundenen Vorbilder bauen die Detailansicht um die Unterhaltung des Agenten und stellen Prüfung und Lebenszyklus daneben; das ist der einzige externe Hinweis darauf, was Nutzer im Detail zuerst sehen, und er spricht eher für die Session als Hauptinhalt, also gegen A-01 (E-045, E-055, E-057). Konfidenz medium. (review)
- F-088 [inference] Die empfohlene IA ordnet nur heute gelesene Daten; ihre Schritte starten eine Session oder öffnen dieselben Rückfragen. Vier Stellen ziehen Richtung Git-Oberfläche und brauchen eine Abgrenzung im Umfang: der Zweckname „prüfen“ (A-09), eine Konfliktvorschau statt „n Commits zurück“, eine Bereitschaft mit CI und Checks wie bei Vorbildern (A-12), ein Remote-Abgleich mit `git fetch` (E-068, E-087, E-089, E-134). Konfidenz medium. (review)
- F-089 [inference] Eine Liste der abzweigenden Worktrees in der Ansicht des Hauptordners wiederholt den Reiter „Worktrees“ und widerspricht „Reiter = Index, Ansicht = Detail“ (E-103, E-104). Konfidenz medium. (review)
- F-090 [inference] „Genau ein Schritt je Zustand“ ist eine Produktentscheidung, keine Beobachtung: Bei „n Commits voraus“ und „sauber“ bietet der Code heute „Zusammenführen …“ und „Worktree entfernen …“ (E-088, E-150). Konfidenz high. (review)
- F-091 [unknown] Ob außer dem PO jemand die Worktree-Ansicht öffnet, wofür und wie oft, ist nicht belegt; die Funktion ist nicht veröffentlicht, Nutzerforschung fehlt (search log: ITER-01/staging/review.md). Konfidenz unknown. (review)

## Contradictions and competing explanations

- F-001, F-002 vs F-014: Prüfen im Agenten-Werkzeug als Hauptaufgabe gegen Nutzer, die im PR-Werkzeug oder in der IDE prüfen — resolution: keine Auflösung nach Rang, beide Signale wiederkehrend; Segment-Spaltung. Für Minimap spricht F-008 (Autopilot-Läufe enden ohne PR in der Prüfspalte), für die Gegenseite der Ausblick auf PR/CI in Verified Delivery (F-054). Offene Frage: Wo prüfen Minimap-Nutzer heute die Diffs eines Worktrees?
- F-016, F-018, F-022 vs A-01/A-07: Vorbilder bauen das Detail um eine Unterhaltung und stellen Prüfung daneben, Minimap stellt mehrere Sessions je Worktree als Raster dar — resolution: kein Widerspruch in den Belegen, aber kein Vorbild für den Rang „Prüfung über Sessions“; als Annahme A-13 geführt und im Clickdummy zu testen.
- F-049 vs F-039/A-07: „What needs you comes first“ gegen Sessions auf niedrigerem Rang — resolution: aufgelöst durch die Empfehlung F-039 selbst: Sessions auf „braucht dich“ stehen im Stand-Block vor dem Lebenszyklus-Schritt; nur Sessions ohne Bedarf rücken nach unten. Zu prüfen im Clickdummy.
- F-031 (mergeNext hebt „Zusammenführen …“ hervor) vs F-073 (kein Konflikt-, Test- oder CI-Check) und F-024 (Vorbilder zeigen echte Bereitschaft) — resolution: Faktenwörter statt Urteil („3 Commits voraus · Ticket erledigt · Basis 2 neuer“), kein „bereit“; Bereitschaft mit Checks bleibt Verified Delivery (F-054).
- F-042 vs ursprüngliche UX-Annahme „kein Weg aus Session-Kopf in die Ansicht“: Die Perspektive product-fit las `SessionWorktree.vue` und fand den Chip aus Ticket 22 — resolution: nach Quelle (Code) zugunsten F-042 aufgelöst; offen bleibt nur der Hinweis in den Ticket-Details.
- F-074 vs Paket (Zustand „nie abgefragt“): Der Zustand wird im Takt 5 bis 20 s abgefragt, nur die Details lesen ereignisgesteuert — resolution: Code (E-134) geht vor; Framing und Paket korrigiert.
- F-050 vs Paket (Session-Status „bereit“): Glossar und Katalog sagen „frei“ — resolution: Glossar geht vor.
- F-039 (Sessions als Zeilen, Raster weg aus der Ansicht) vs F-056, F-064 (Terminals hängen an Kachel-Slots, eigene Seite riskant) — resolution: kein harter Widerspruch: In der billigen Variante (F-063, F-069) bleibt `SessionOverview` die Ansicht, das Raster bleibt im DOM und wird für den Worktree ganz ausgeblendet oder tiefer gestellt, die Zeilen sind zusätzliche Darstellung; eine eigene Seite bräuchte den Spike F-068.
- Hauptbefund „Unordnung“ (F-007, F-028), konkurrierende Erklärungen: (a) Anbau ohne Rangfolge: jedes Ticket hängte einen Block an, die Inhalte sind richtig, nur nicht geordnet (F-005, F-006, F-031); (b) falsches Hauptobjekt: Die Ansicht ist als Session-Raster gebaut, ihr Zweck ist aber ein Worktree mit Lebenszyklus, so dass jede Ordnung innerhalb des Rasters unordentlich bleibt (F-035, F-056, F-022). Unterscheiden würde: ein Clickdummy, der dieselben Blöcke nur neu ordnet (Raster bleibt Hauptfläche), gegen einen, der den Worktree zum Hauptobjekt macht (Stand-Block oben, Sessions als Zeilen); wenn der PO und weitere Nutzer schon die Neuordnung als ausreichend erleben, trägt (a), sonst (b).
- F-013 vs F-031, F-090: Vorschlag „ein Schritt je Zustand“ gegen heute zwei angebotene Wege bei „voraus“ und „sauber“ — resolution: offen, Produktentscheidung (A-17); im Clickdummy entscheidet der PO, welcher Weg bei „n voraus, Ticket offen“ hervorgehoben ist oder ob keiner.
- F-036 (Worktree-Liste im Hauptordner) vs F-038, A-04 (Reiter = Index) — resolution: aufgelöst zugunsten A-04, die Liste entfällt aus dem ersten Schnitt (F-089); offen nur als Clickdummy-Variante.
- Offene Frage 1 von verified-delivery (Diff je Datei als neuer Zweck) vs ADR 0016, das die Dateiliste von Ticket 16 schon als „kein neuer Zweck“ führt (F-054, A-16) — resolution: offene Frage für das Grilling von verified-delivery; das Redesign zeigt nur, was Ticket 16 heute schon liest.
- F-017 (Knopf oben rechts, 2025-08) vs aktueller Conductor-Leitfaden ohne diesen Knopf (E-149) — resolution: offen; FU-01 nicht nachgeprüft, F-017 und F-024 auf low gesenkt.
- F-087 vs A-01: Vorbilder machen die Session zum Hauptinhalt, der PO will Stand und Schritt oben — resolution: offen, Desirability-Test EXP-02 und Variantenvergleich in EXP-01.

## Assumptions

| ID | Statement | Kind | Importance | Evidence level | Test |
|---|---|---|---|---|---|
| A-01 | [hypothesis] In der Ansicht eines Worktrees wollen Nutzer vor allem beurteilen, ob die Arbeit zurück darf, und den nächsten Schritt tun; Sessions überwachen ist zweitrangig. | desirability | high | some | EXP-02 |
| A-02 | [hypothesis] Die Unordnung entsteht, weil unabhängige Blöcke ohne Rangfolge gestapelt sind; eine Ordnung nach Zustand und nächstem Schritt behebt sie. | usability | high | some | EXP-01 |
| A-03 | [hypothesis] Der Hauptordner ist in der IA ein anderes Objekt als ein Worktree und braucht eine eigene Gestalt. | usability | medium | strong | Clickdummy-Durchsicht des PO (medium, evidence strong) |
| A-04 | [hypothesis] Reiter und Ansicht sollen einem gemeinsamen Objektmodell folgen: der Reiter als Index, die Ansicht als Detail. | usability | medium | some | EXP-01 (Variante Reiter = Index) |
| A-05 | [hypothesis] Die neue IA kommt mit den heute gelesenen Git-Daten aus (ADR 0016), ohne neue Befehle. | feasibility | high | strong | keiner nötig (evidence strong) |
| A-06 | [hypothesis] Den nächsten Schritt oder seinen Sperrgrund als Hauptelement zu zeigen, ist gewollt und bleibt ruhig, ohne erklärende Sätze. | desirability | high | some | EXP-02 |
| A-07 | [hypothesis] Sessions bleiben in der Ansicht nötig (laufende sehen, neue im Worktree starten), dürfen aber nachrangig stehen. | usability | medium | some | EXP-01 |
| A-08 | [hypothesis] Die neue IA hält „Minimap merged nie selbst“ und Rückfragen vor zerstörenden Aktionen ein. | ethical | medium | strong | keiner nötig (evidence strong); Code-Review gegen Q4, Q17 |
| A-09 | [hypothesis] „Stand beurteilen“ (nach F-086 statt „prüfen“) braucht in der Ansicht mindestens „was hat sich seit der Abzweigung geändert“ und „ist es schon in der Basis“, auch ohne Diff je Datei. | desirability | high | some | EXP-02 |
| A-10 | [hypothesis] Mit dem Autopiloten stehen mehrere Worktrees gleichzeitig im Prüfen; der Reiter muss die Reihenfolge des Prüfens tragen, nicht nur einen Worktree. | usability | medium | some | Interview in EXP-02 |
| A-11 | [hypothesis] Die Ansicht des Hauptordners soll zeigen, welcher Branch dort ausgecheckt ist und ob er die Basis ist, weil dort getestet und zusammengeführt wird. | usability | medium | some | Interview in EXP-02 |
| A-12 | [hypothesis] Eine Bereitschaft nur aus lokalen Git-Zuständen, ohne PR und CI, wirkt für Nutzer dünner als bei den Vorbildern. | desirability | medium | some | Interview in EXP-02 |
| A-13 | [hypothesis] Eine Ansicht mit mehreren Sessions je Worktree lässt sich so ordnen, dass Prüfung und Schritt oben stehen, ohne Vorbild bei Werkzeugen mit einer Unterhaltung je Worktree. | usability | high | none | EXP-01 |
| A-14 | [hypothesis] Eine Stufe des Lebenszyklus lässt sich aus den vorhandenen Zustandswörtern bilden, ohne neue Glossar-Einträge. | usability | medium | none | Glossar-Review |
| A-15 | [hypothesis] Die neue Ansicht bleibt ein Modus von `SessionOverview`; nur so kommt der Umbau ohne Eingriff in die Terminal-Slots aus. | feasibility | high | some | EXP-04 |
| A-16 | [hypothesis] Der Umfang „Arbeit prüfen“ der Ansicht lässt sich von Verified Delivery abgrenzen, bevor dessen Grilling stattfindet. | viability | medium | none | Grilling verified-delivery |
| A-17 | [hypothesis] „Zusammenführen …“ soll bei offenen Änderungen oder ohne Commits nicht der nächste Schritt sein; das ist eine neue Produktregel. | usability | medium | some | Entscheidung des PO im Clickdummy |
| A-18 | [hypothesis] Der Prüfmoment ist „Ticket in der Prüfspalte, keine Session läuft, Commits voraus“; ohne Wort für die Prüfspalte fehlt der wichtigste Auslöser. | usability | high | some | EXP-01 |
| A-19 | [hypothesis] Das Kachelraster mit Terminals wird in der Worktree-Ansicht nicht gebraucht, wenn laufende Sessions als Zeilen mit Statuswort dastehen. | usability | medium | none | EXP-01 (Variante Zeilen) |
| A-20 | [hypothesis] Nutzer verstehen „n Commits voraus“ gegenüber der lokalen Basis, nicht gegenüber dem Remote. | usability | high | none | EXP-03 |
| A-21 | [hypothesis] Die Rückfrage mit „Geht verloren“ wird auch dann gelesen, wenn Aufräumen als hervorgehobener Schritt angeboten wird. | usability | high | none | EXP-03 |
| A-22 | [hypothesis] Was der PO als Unordnung und unklaren Schritt erlebt, erleben andere Nutzer der Zielgruppe ebenso (n = 1, Produkt unveröffentlicht). | desirability | high | none | EXP-02 |
| A-23 | [hypothesis] Der Rückstau an zu prüfenden Worktrees entsteht vor allem durch den Autopiloten (planned); ohne ihn ist die Zahl gleichzeitig zu prüfender Worktrees klein. | viability | medium | some | Beobachtung nach Start des Autopiloten |

## Opportunity tree

- Tree: [opportunity-tree.md](../../opportunity-tree.md)
- Summary: Outcome „Stand, Geschehenes und nächster Schritt ohne Suchen“. Am besten belegt ist O-01 (fertig, zurückgeführt oder aktiv, recurring, F-003) und O-03 (Hauptordner als Ziel, recurring, F-009, F-021); O-02 (nächster Schritt) ruht auf zwei internen Herkünften (F-005, F-007), O-04 (mehrere warten) auf einer Nutzerherkunft und dem geplanten Autopiloten (F-004, F-008). Das grundsätzliche Redesign mit eigener Seite (vom Auftrag) dient allen, trägt aber das Risiko der Terminal-Slots (F-064, xl). Es führt die Kombination aus (a) Rangfolge mit Stand-und-Schritt-Block, (b) Hauptordner eigen und (c) Reiter = Index innerhalb der bestehenden Ansicht; (d) Sessions als Zeilen erst nach EXP-01 und EXP-04 [recommendation] (E-021, E-065, E-094).
- Experiments: [EXP-01](../../experiments/EXP-01.md) Aufgabentest am Clickdummy (A-02, A-13, A-18); [EXP-02](../../experiments/EXP-02.md) Kontextinterviews und Präferenz außerhalb des Teams (A-01, A-06, A-09, A-22); [EXP-03](../../experiments/EXP-03.md) Rückfrage und Abstandswort (A-20, A-21); [EXP-04](../../experiments/EXP-04.md) Spike Terminal-Slots (A-15).

## Proposed scope

- First slice [recommendation] (E-088, E-108, E-107, E-112): nur Oberfläche und i18n, keine neuen Git-Befehle, Ansicht bleibt ein Modus von `SessionOverview` (F-063, F-069).
  - Block „Stand und nächster Schritt“ unter dem Namen: Faktenwörter statt Urteil („3 Commits voraus · Ticket erledigt · 2 Commits zurück“, nie „bereit“, F-073), genau ein hervorgehobener Schritt je Zustand oder sein Sperrgrund als Wort, „Zustand unbekannt“ als eigener Ausdruck (F-013, F-034, F-044); welcher Weg bei „n voraus, Ticket offen“ und „sauber“ gilt, entscheidet der PO (A-17, F-090).
  - Prüfinhalte (Commits, Dateien, offene Änderungen) direkt nach dem Stand, Sessions danach, „braucht dich“ vor dem Schritt; Werkzeuge (Explorer, Terminal, Pfad kopieren) eine Ebene tiefer (F-028, F-031, F-039, F-049).
  - Hauptordner als eigenes Objekt: Branch, ob er die Basis ist, offene Änderungen, Sessions dort; keine Worktree-Liste, kein Lebenszyklus-Schritt (F-010, F-021, F-078, F-089).
  - Reiterzeile und Stand-Block mit denselben Feldern in derselben Reihenfolge; Schritt auch im Menü und im zugänglichen Namen (F-037, F-038, F-076).
  - Korrekturen: Zustandswort nennt Commits voraus auch bei offenen Änderungen; ein Wort für den Abstand zur Basis; gesperrte Knöpfe mit Grund-Wort und fokussierbar; Rollen der Reiterzeilen, Rückweg als `nav`, Live-Region für einen wechselnden Schritt (F-029, F-030, F-032, F-045).
- Later: Sessions als kompakte Zeilen statt Kachelraster, erst nach EXP-01 und dem Spike EXP-04 (F-064, F-068); „Ticket in Prüfung“ aus dem Workflow-Store (F-033, A-18).
- Out (nicht im Umfang, F-088, F-052): Diff je Datei; Konfliktvorschau gegen die Basis; PR- und CI-Status; Remote-Vergleich oder `git fetch`; Knöpfe, die `git` ausführen statt eine Session zu starten oder eine Rückfrage zu öffnen; Merge in der App; Sammelaktionen. Diff, Nachweise und PR/CI bleiben bei Verified Delivery (F-054).

## Story proposals

- [STORY-01](../../stories/STORY-01.md) Stand und nächsten Schritt eines Worktrees unter seinem Namen zeigen (must)
- [STORY-02](../../stories/STORY-02.md) Prüfinhalte vor das Raster und Werkzeuge eine Ebene tiefer stellen (must)
- [STORY-03](../../stories/STORY-03.md) Den Hauptordner als eigenes Objekt zeigen (should)
- [STORY-04](../../stories/STORY-04.md) Reiterzeile und Ansicht mit denselben Feldern in derselben Reihenfolge (should)
- [STORY-05](../../stories/STORY-05.md) Zustandswort und Abstand zur Basis vollständig und einheitlich nennen (must)
- [STORY-06](../../stories/STORY-06.md) Gesperrte Schritte, Reiterzeilen und Rückweg zugänglich machen (should)
- [STORY-07](../../stories/STORY-07.md) Laufende Sessions als kompakte Zeilen statt Kachelraster (later)
- [STORY-08](../../stories/STORY-08.md) Ticket in der Prüfspalte als Wort im Stand (later)

## Recommendation

- Decision: reshape [recommendation]
- Decision row: 3. Inputs: framing complete (Problem, Nutzer, Ergebnis mit dem PO geklärt, E-002); problem evidence some, users affected recurring für den Lebenszyklus-Schmerz außerhalb der App (F-003) und isolated für die Unordnung in Minimap (F-007, F-091); strategic fit aligned (F-048, F-051); a candidate other than the epic's solution leads (Rangfolge, Hauptordner eigen, Reiter = Index in der bestehenden Ansicht statt eigener Seite) und feasibility risk high für den vollen Umfang (Terminal-Slots, xl, F-064, F-065), während der kleinere Schnitt das vermeidet (F-063, F-069). Row 1 fällt aus (kein Gegenbeleg, kein blockierendes Risiko), row 2 fällt aus (riskiest value assumption A-22 und A-01 testable, nicht supported; value evidence nicht erhoben).
- Confidence: low — gedeckelt durch die Desirability: A-01, A-06 und A-22 ruhen auf der vorgeprägten Auswahl des PO (F-040, F-041 low; F-091 unknown), die Vorbilder sprechen eher für die Session als Hauptinhalt (F-087).
- Reasons: Der Schmerz „Stand nicht ablesbar, Aufräumen verlustreich“ ist außerhalb wiederkehrend belegt (F-003); die heutige Ansicht stapelt neun gleichrangige Blöcke und verdeckt Commits im Zustandswort (F-028, F-029); der nächste Schritt ist ohne neue Git-Befehle ableitbar (F-061, F-060); der Hauptordner ist bei Vorbildern ein eigenes Objekt (F-021); eine eigene Seite gefährdet die Terminals (F-064); „bereit“ verspräche eine Prüfung, die es nicht gibt (F-073, F-074).
- Would change if: EXP-02 zeigt, dass Nutzer außer dem PO die Session als Hauptinhalt wollen (dann nur Hauptordner, Reiter-Ordnung und Korrekturen); EXP-01 zeigt keinen Gewinn gegenüber der Baseline (dann nur STORY-05, STORY-06); EXP-01 bevorzugt Variante B und EXP-04 gelingt (dann STORY-07 in den ersten Schnitt); der PO will PR/CI oder Konfliktvorschau in der Ansicht (dann neues ADR und Abstimmung mit Verified Delivery, F-059).
- Reshape proposal: Kein grundsätzliches Redesign mit eigener Seite, sondern eine neue Rangfolge in der bestehenden Ansicht: Stand-und-Schritt-Block oben mit Faktenwörtern und genau einem Schritt, Prüfinhalte vor den Sessions, Werkzeuge eine Ebene tiefer, Hauptordner als eigenes Objekt, Reiterzeile mit denselben Feldern wie der Stand-Block, dazu die Korrekturen (STORY-01 bis STORY-06). Vor dem Bau im Clickdummy erproben und mit EXP-01 bis EXP-03 prüfen.
- Next steps: Clickdummy mit Baseline, Variante A (Rangfolge) und Variante B (Worktree als Hauptobjekt, Sessions als Zeilen) bauen; der PO entscheidet A-17 und den Primärknopf (F-035); EXP-01 bis EXP-03 durchführen; Abnahme der Tickets 09, 16, 18, 20, 22, 24 klären oder die neuen Tickets nennen die Kriterien, die sie ersetzen (F-057); Spec-Entscheidungen Q28, Q29, Q35 und „Aufbau des Reiters“ nach dem Clickdummy revidieren (F-055).

## Limitations

- Execution: parallel — sechs Perspektiven und das Review liefen als echte Subagents mit eigenem Kontext. Zusammenführen (Schritte 8 und 9) und die Schritte 10 bis 15 hat ein Fork des Leads im selben Kontext wie der Lead erledigt, kein unabhängiger Agent.
- Not covered: market und value liefen nicht (kein Auslöser). Einzige Herkunft des Problems in Minimap ist der PO mit vorgeprägter Auswahl (F-007, E-002); keine Nutzerforschung, die Funktion ist unveröffentlicht (F-091). Wettbewerber nur über Herstellerdoku und Changelogs, ohne Inspektion der Apps; viele Dokuseiten ohne Datum. Community-Quellen englisch, darunter Selbstvermarkter (F-001, F-004). Cursor/Grok Build, Graphite, Linear/Jira und manuelle Abläufe nicht geprüft (F-085). Die Conductor-Quelle zum Knopf des nächsten Schritts ist veraltet (F-017), FU-01 nicht nachgeprüft. Compliance nicht recherchiert (F-080). Der UX-Review vom 2026-12-11 liegt nicht im Repo (F-005).
- Abweichung: research_dir ist `.scratch/worktree-management/research/` statt `docs/research/feature-research/`, weil `docs/research` per `.gitignore` ausgeschlossen ist und nicht im Worktree läge. Der Lead korrigierte in `staging/risk.md` eine Formatfrage der Frontmatter (`tags`), am Inhalt nichts.
- Injection attempts: None.

## Open questions

- Gibt es Beobachtungen über die Antworten des PO hinaus (andere Nutzer, Sitzungen, Screenshots), in welcher Situation die Ansicht scheitert? — owner: Product Owner
- Wie oft und mit welchem Ziel öffnen Nutzer die Worktree-Ansicht (prüfen, zurückführen, aufräumen, Session starten)? (A-01) — owner: Product Owner; 5 Kontextinterviews oder lokales Einstiegsprotokoll
- Prüfen Minimap-Nutzer die Diffs eines Worktrees in Minimap, in der IDE oder im PR? (F-014) — owner: Product Owner, Interview
- Was stand genau im UX-Review vom 2026-12-11? Das Dokument ist nicht im Repo. — owner: Product Owner
- Testen Nutzer Worktree-Arbeit im Hauptordner oder im Worktree selbst? (A-11) — owner: Interview
- Welcher Primärknopf gilt in der Worktree-Ansicht: Lebenszyklus-Schritt oder „Neue Session“? (F-035) — owner: Product Owner im Clickdummy
- Sperrt eine laufende Session „Zusammenführen …“, und ist es bei offenen Änderungen oder ohne Commits der nächste Schritt? (A-17) — owner: Product Owner
- Wird ein hervorgehobener Schritt als ruhig erlebt, und lesen Nutzer „Zusammenführen …“ als Sofort-Merge? (A-06, F-072) — owner: Clickdummy mit zwei Varianten, 5-Sekunden-Test
- Welche Abnahmekriterien von 09, 16, 18, 20, 22, 24 ersetzt das Redesign, und werden 16–25 vorher abgenommen? (F-057) — owner: Product Owner, Triage der Prüfspalte
- Wo endet „Arbeit prüfen“ in der Ansicht, wo beginnt Verified Delivery (Diff, Nachweise, PR/CI)? (A-16, F-054) — owner: Grilling Redesign oder verified-delivery/01
- Braucht das Glossar einen Begriff für Stufen, und gehören „nicht vorbereitet“ und die zusammengesetzten Zustände hinein? (F-050, A-14) — owner: Glossar-Review
- Ist die Prüfspalte je Ordner sicher aus dem Workflow-Store erkennbar? (A-18) — owner: Technik, `src/shared/workflow/`
- Berücksichtigt Zurück/Vor (app-rahmen/30, 44) die Art „worktree“ der Hauptansicht? (F-053) — owner: Technik
- Welche Angaben zum Hauptordner zeigt die Statusleiste nach ADR 0017 schon, und wie vermeidet seine Ansicht die Doppelung? (F-036) — owner: Technik, ADR 0017 lesen
- Verträgt ein Wechsel Raster ↔ eigene Worktree-Seite das Umziehen der Terminals ohne Resize und Neuanhängen? (A-15, F-068) — owner: Spike
- Soll die IA eine Konfliktvorschau oder PR/CI-Status zeigen? Dann neue Befehle bzw. ein neues ADR. (F-059) — owner: Product Owner nach dem Clickdummy
- Wie häufig ist „PR auf dem Remote gemergt, lokale Basis alt“ bei den Zielnutzern? (A-20, F-074) — owner: Interview
- Wie oft enthalten ignorierte Dateien eines Worktrees Änderungen gegenüber dem Hauptordner? (A-21, F-070) — owner: Stichprobe in Autopilot-Worktrees
- Wie sagen NVDA und VoiceOver das `aria-label` an `li` ohne Rolle an? (F-045, F-076) — owner: Screenreader-Test
- Welchen nächsten Schritt empfiehlt Conductor in welchem Zustand, und wie zeigt eine Seitenleistenzeile in Claude Code Desktop Worktree gegenüber Projektordner? (F-017, F-021) — owner: Inspektion der Werkzeuge
- Wie strukturieren Graphite, Linear/Jira und Grok Build die Detailansicht, und wie sieht der manuelle Ablauf aus? (F-085) — owner: weitere Recherche
- FU-01 (Review an solutions): Zeigt Conductor in einem Release der letzten 365 Tage noch einen nach Zustand wechselnden Knopf an fester Stelle? (F-017, F-024) — nicht nachgeprüft, ändert die IA nicht (das Muster stützt sich auch auf GitHub); owner: Inspektion der App
- Öffnen Nutzer außer dem PO die Worktree-Ansicht, und wofür? (F-091, A-22) — owner: EXP-02
- Braucht die Hauptordner-Ansicht eine Worktree-Liste, wenn der Reiter daneben steht? (F-089) — owner: Clickdummy-Variante

## Changes since previous iteration

First iteration.

## Write-back

- State: proposed
- Mode and target: writeback.mode ask (Vorgabe), Tracker other; kein Schreibkanal, der Auftrag kam im Gespräch
- Instruction in this run: keine Anweisung zum Zurückschreiben; der Block liegt bereit, falls der PO ihn in ein Ticket oder die Spec übernehmen will
- Outcome: nichts geschrieben; kein Tracker, kein Ticket und keine Spec geändert
- Reference: none
- Prepared block (verbatim):

```markdown
<!-- feature-discovery-research:start ITER-01 -->
## Discovery research (ITER-01, 2026-12-14)

**Recommendation:** reshape — **confidence:** low

Statt eines grundsätzlichen Redesigns mit eigener Seite eine neue Rangfolge in der bestehenden Worktree-Ansicht: oben Stand und genau ein nächster Schritt in Faktenwörtern, dann was seit der Abzweigung passiert ist, dann die Sessions; der Hauptordner als eigenes Objekt; Reiterzeile und Ansicht mit denselben Feldern. Ob Nutzer außer dem PO das so wollen, prüft ein Test am Clickdummy.

**Key findings**
- [signal] Ob ein Worktree fertig, zurückgeführt oder aktiv ist, ist in heutigen Werkzeugen nicht ablesbar; Aufräumen kostet Arbeit (F-003)
- [observation] Die Ansicht stapelt neun gleichrangige Blöcke; „offene Änderungen“ verdeckt Commits voraus (F-028, F-029)
- [inference] Der nächste Schritt ist ohne neue Git-Befehle ableitbar (F-061)
- [fact] Der Haupt-Checkout ist bei sechs von sieben Werkzeugen ein eigenes Objekt (F-021)

**Riskiest assumptions and proposed experiments**
- Andere Nutzer erleben die Unordnung wie der PO und wollen Stand und Schritt oben → EXP-02: 5 Kontextinterviews außerhalb des Teams, Erfolg bei 3 von 5
- Die neue Rangfolge lässt Stand und Schritt finden → EXP-01: Aufgabentest am Clickdummy, 3 von 4 Teilnehmern in 7 von 9 Zuständen

**Proposed first slice:** STORY-01 bis STORY-06, nur Oberfläche und i18n, ohne neue Git-Befehle

Story proposals and experiments are proposals and require product-owner review.

Full dossier: .scratch/worktree-management/research/worktree-ansicht-redesign/dossier.md
<!-- feature-discovery-research:end -->
```
