---
id: projekt-dashboard-dossier
type: dossier
title: "Research dossier: Projekt-Dashboard als Startseite"
status: in-review
item_ref: .scratch/projekt-dashboard/spec.md
item_title: Projekt-Dashboard als Startseite
tracker: markdown-file
iteration: ITER-01
mode: deep
researched_on: 2026-12-14
product: Minimap
repository_commit: 1686c0ebeb815553756e73f4fd8f6945ad6ed982
recommendation: reshape
confidence: low
writeback: done
writeback_ref: .scratch/projekt-dashboard/spec.md (Block ITER-01)
requires_po_review: true
previous_iteration: none
tags: []
---

# Projekt-Dashboard als Startseite

## Summary

- Recommendation: reshape — confidence low
- Why: [recommendation] Das Problem hinter dem Dashboard ist belegt, aber nicht dort, wo das Item es sucht. Wer viele Agenten parallel führt, übersieht wartende Sessions und verliert nach einer Pause die Orientierung (F-001, F-002), und das bleibt auch mit eingebauter Übersicht so, wo ein Gesehen-Zustand fehlt oder der Status unzuverlässig ist (F-070, F-071). „Wer braucht mich“ für Sessions zeigt Minimap dagegen schon an vier Stellen (F-024); echte Lücken sind nur Tickets in der Prüfspalte (F-026) und „was ist seit meinem letzten Blick passiert“ (F-027, F-045). Nutzer verlangen dafür kleine Zustände an der Liste, kein eigenes Dashboard (F-009, F-072), und die Werkzeuge legen ihre Übersicht neben die Arbeit statt davor (F-016). Die Form verschiebt sich darum: das Dashboard (vom Nutzer als erste Ansicht entschieden, E-206) trägt „Zur Prüfung“ und „Seit deinem Besuch“ als Kern, wiederholt Raster, Board und Inbox nur als kurze Listen mit Sprung, und die Startseite zeigt je Ordner nur Zahlen. Riskanteste Annahme ist A-02 (der Mehrwert liegt in Rückkehr und Prüfspalte), geprüft mit dem Clickdummy in EXP-01; die erste Ansicht prüfen EXP-02 und EXP-07.

## The item as written

```text
# Projekt-Dashboard als Startseite

Wunsch des Nutzers (14. Dezember 2026): ein Projekt-Dashboard als neue Homepage, auf zwei Ebenen.

- **Im Umgebungsfenster:** Die erste Ansicht eines Ordners ist ein Dashboard des Projekts: was dich braucht (Sessions, Tickets in Nachprüfen), was läuft, was sich zuletzt geändert hat (Dateien, Tickets, Commits, Worktrees), und von dort mit einem Klick in Workspace, Board oder Datei.
- **Auf der Startseite:** Die Liste der zuletzt geöffneten Ordner wird zu einem Überblick über alle Projekte: je Ordner, ob dich etwas braucht, was läuft, wie weit das Board ist.

Offen ist die Informationsarchitektur: welche Inhalte auf welche Ebene gehören, in welcher Rangfolge, und wie sie sich zu Workspace, Sessions-Übersicht, Board und Seitenleiste verhalten, ohne sie zu verdoppeln. Diese Frage klären ein Feature-Research (`research/projekt-dashboard/`) und ein Clickdummy (`prototype/`).

## Pläne

- Noch keiner; folgt aus Research und Clickdummy.
```

## Framing

- Problem hypothesis: [hypothesis] Entwickler, die mehrere Claude-Code-Sessions parallel in einem oder mehreren Ordnern laufen lassen, verlieren beim Zurückkommen (nach einer Pause, am nächsten Morgen, aus einem anderen Ordner) die Orientierung: Was braucht mich, was läuft, was haben die Agenten fertiggestellt oder geändert? Heute setzen sie das aus mehreren Ansichten zusammen; Folge sind langsamer Wiedereinstieg und übersehene wartende Agenten oder Tickets (E-001, E-009).
- Target users: [hypothesis] Entwickler und kleine Teams, die in Minimap mit mehreren parallelen Sessions und einem Markdown-Backlog unter `.scratch/` arbeiten; zweitrangig: wer Agenten in mehreren Ordnern gleichzeitig betreibt (E-001).
- Desired outcome: [hypothesis] Beim Öffnen eines Ordners oder der App weiß der Nutzer in Sekunden, wo er gebraucht wird und was sich seit seinem letzten Blick geändert hat, und kommt mit einem Schritt dorthin, ohne dass die Übersicht eine laute zweite Kopie von Raster, Board und Inbox wird.
- Proposed solution (candidate, from the epic): Dashboard auf zwei Ebenen: (a) erste Ansicht im Umgebungsfenster mit braucht dich, läuft, zuletzt geändert (Dateien, Tickets, Commits, Worktrees) und Sprüngen; (b) Startseite als Überblick über alle Ordner (braucht dich, läuft, Board-Stand).
- Already covered: Teile von „was dich braucht“ (Raster, Seitenleiste, Startseite, Rückkehrübersicht der Inbox), siehe Product context und F-024, F-025.
- Research questions:
  - Q-problem-01: Ist Rückkehr-Orientierung bei paralleler Agentenarbeit ein belegter Schmerz? (A-01)
  - Q-problem-02: Was brauchen Rückkehrer zuerst? (A-02)
  - Q-problem-03: Wie behelfen sie sich heute, zu welchen Kosten?
  - Q-problem-04: Laufen Agenten in mehreren Ordnern zugleich? (A-05)
  - Q-problem-05: Belege gegen eine Startansicht? (A-03)
  - Q-solutions-01: Wie zeigen Agenten-Werkzeuge viele Agenten? (A-02, A-06)
  - Q-solutions-02: Wie bauen Entwicklerwerkzeuge Startseiten? (A-06)
  - Q-solutions-03: Muster für „seit dem letzten Besuch“? (A-02, A-09)
  - Q-solutions-04: Übersichten über mehrere Projekte? (A-05)
  - Q-solutions-05: Wer hat Dashboards zurückgenommen, warum? (A-03)
  - Q-market-01: Ist „Mission Control“ für Agenten eine Kategorie?
  - Q-market-02: Ist Aufmerksamkeitssteuerung für Agenten Erwartung?
  - Q-market-03: Unterscheidet ein Projekt-Dashboard? (A-02)
  - Q-market-04: Regulierung oder Barrierefreiheit?
  - Q-product-fit-01: Welche Ansichten überschneiden sich? (A-02, A-06)
  - Q-product-fit-02: Passt es zu Prinzipien und ADRs? (A-04, A-08)
  - Q-product-fit-03: Verwandte Backlog-Einträge? (A-06)
  - Q-product-fit-04: Was bindet die erste Ansicht? (A-03)
  - Q-product-fit-05: Welches Vokabular?
  - Q-feasibility-01: Datenquellen je Modul? (A-04)
  - Q-feasibility-02: Board-Daten auf der Startseite? (A-07)
  - Q-feasibility-03: „Seit dem letzten Besuch“ berechenbar? (A-09)
  - Q-feasibility-04: Einbau und Aufwand?
  - Q-feasibility-05: Architekturregeln und Leistung?
  - Q-ux-01: Heutiger Weg beim Öffnen und Zurückkommen? (A-01, A-03)
  - Q-ux-02: Informationsarchitektur je Ebene? (A-02, A-05, A-06)
  - Q-ux-03: Platzierung? (A-03)
  - Q-ux-04: Ruhe und Barrierefreiheit? (A-08)
  - Q-ux-05: Varianten und Aufgaben für den Prototyp?
  - Q-risk-01: Datenschutz und Vertrauen? (A-09)
  - Q-risk-02: Zurückhaltung gegenüber Claude Code? (A-04)
  - Q-risk-03: Falscher Status auf oberster Ebene? (A-08)
  - Q-risk-04: Akzeptanz und Pflege? (A-03, A-06)
  - Q-risk-05: Leistung und Sicherheit über viele Ordner?
  - Q-value-01: Nutzerwert gegenüber billigeren Alternativen? (A-02)
  - Q-value-02: Messbarkeit ohne Telemetrie? (A-01, A-03)
  - Q-value-03: Wirkung auf Adoption?
  - Q-value-04: Kosten und Opportunitätskosten?

## Product context

- Repository: https://github.com/MichaelKayos/Minimap, lokal im Worktree, branch worktree-projekt-dashboard, commit 1686c0ebeb815553756e73f4fd8f6945ad6ed982 (= main abb81a62 plus die neue spec.md) [fact]. Das Repository hat keine Release-Tags; was auf main liegt, ist `implemented-unreleased`.
- Related capabilities:

| Capability | Release status | Basis | Evidence |
|---|---|---|---|
| Startseite mit zuletzt geöffneten Ordnern, „braucht dich“ je Ordner, „N Ordner brauchen dich“ | implemented-unreleased | repo:src/renderer/src/components/start/@1686c0eb, app-rahmen/20 ready-for-human | [fact] (E-002, E-152) |
| Raster „Alle Sessions“ als erste Ansicht, Statuszähler, „Workspace öffnen“ | implemented-unreleased | repo:src/renderer/src/stores/view.ts@1686c0eb, app-rahmen/43 | [fact] (E-005, E-088, E-148) |
| Seitenleiste Workspace, Alle Sessions, Features (mit braucht-dich-Zahl), Inbox | implemented-unreleased | repo:SidebarViews.vue@1686c0eb | [fact] (E-003) |
| Seitenregister des Hauptbereichs mit Rezept | implemented-unreleased | repo:src/renderer/src/frame/pages.ts@1686c0eb | [fact] (E-004) |
| Rückkehrübersicht der Inbox (vier verlinkte Zähler) | implemented-unreleased | Commits 5cae36932, ba743b56b sind Vorfahren von HEAD; agent-inbox/46 stage verify | [fact] (E-006, E-098, E-150) |
| Workflow-Board, Feature Backlog, Stand je Feature | implemented-unreleased | repo:src/renderer/src/components/workflow/@1686c0eb | [fact] (E-095, E-096) |
| Worktrees-Reiter, Commits seit Abzweigung | implemented-unreleased | ADR 0016, repo@1686c0eb | [fact] (E-100, E-101) |
| Git-Branch und Checkout-Zustand in der Statusleiste | implemented-unreleased | ADR 0017 | [fact] (E-008, E-102) |
| App-Suche mit zuletzt verwendeten Elementen | implemented-unreleased | suche/02–08, 10 stage verify, Code auf main | [fact] (E-005) |
| Kosten und Analytics | planned | `.scratch/kosten/`, alle Tickets needs-triage | [fact] (E-007) |
| Autopilot (füllt die Prüfspalte) | planned | `.scratch/always-on-agents/`, kein Wächter-Code | [fact] (E-107, E-108) |
| „Zuletzt gesehen“ je Ordner | not-present | gesucht in src/ und APP_FILES @1686c0eb | [fact] (E-132, E-133) |
| Zählung der Tickets in der Prüfspalte außerhalb des Boards | not-present | gesucht nach `verify` in src/ @1686c0eb | [fact] (E-097, E-117) |

- Related backlog items: app-rahmen/03 und /20 (Startseite), app-rahmen/43 und /56–61 (Workspace, Raster zuerst), agent-inbox/46 (Rückkehrübersicht), suche (App-Suche), kosten (geplant), always-on-agents (Autopilot), Branch `feature/sidepanel-redesign` mit eigenem Seitenleisten-Dossier (in-development) (E-109, E-110).
- Existing research: `.scratch/agent-inbox/research/`, `.scratch/worktree-management/research/seitenleiste-ux-2026-12-10.md`, das Seitenleisten-Dossier auf `feature/sidepanel-redesign`; gelesen als internal-doc.
- Korrektur am Paket der Perspektiven: Die Rückkehrübersicht der Inbox ist implemented-unreleased, nicht in-development (F-025); das Glossar nennt den Status „frei“, nicht „bereit“ (F-034).

## Users and problem

- Jobs to be done: Wenn ich mehrere Agenten parallel laufen lasse und an etwas anderem arbeite, will ich ohne Durchklicken erfahren, welcher mich braucht (F-001). Wenn ich zu einem Projekt zurückkomme, in dem Agenten gearbeitet haben, will ich schnell wissen, was fertig ist und was ich prüfen muss (F-002).
- Segments: Entwickler mit vielen parallelen Sessions, teils über mehrere Repositories (F-006, F-010); für ein bis zwei Sessions bringt eine Übersicht wenig (F-010).
- Pains: übersehene wartende Agenten (F-001, recurring); teurer Wiedereinstieg, dessen teurer Teil das Prüfen ist, nicht das Finden (F-002, F-003).
- Workarounds today: Hooks, tmux-Statusleisten, eigene Skripte und Werkzeuge, meist über Claude-Code-Hooks, die Minimap nicht nutzt (F-005).
- Frequency and severity: wartende Agenten recurring (sieben unabhängige Ursprünge in drei Kanälen, F-001); fehlender Gesehen-Zustand trotz Übersicht occasional (drei Ursprünge, ein Kanal, F-070); Rückkehr recurring (F-002); konkrete Kosten nur einzeln genannt („10+ minutes“, „40 minutes“) (F-001). Minimap-eigene Nutzerbelege gibt es nicht (F-011).

## Prior art and alternatives

| Alternative | How it solves the problem | Capability state | As of | Evidence |
|---|---|---|---|---|
| Claude Code agent view (`claude agents`) | Eine Liste aller Hintergrund-Sessions über Projekte, nach Zustand, Zähler oben | available (Research Preview) | 2026-12-14 | [fact] (E-018, E-029) |
| Claude Code Projects, Overview-Pane | Rückkehrhilfe neben dem Gespräch: fertig, bereit zur Prüfung, wartet | planned (Public Beta, Warteliste) | 2026-12-14 | [fact] (E-031, E-071) |
| VS Code Agent Sessions / Agents-Fenster | Sessions über Workspaces, gruppiert, „Acknowledged until new activity“ | available | 2026-12-14 | [fact] (E-034, E-065) |
| Cursor 3 Agents Window | Agentenfenster neben der IDE, über Repos | available | 2026-04-02 | [fact] (E-032, E-033) |
| Amp | Threads 72 h, nach Projekt, laufende zuerst, Snooze | available | 2026-12-14 | [fact] (E-038, E-039) |
| Warp | Agent-Panel, Postfach, Home gefiltert auf „Waiting on you“ | available | 2026-12-14 | [fact] (E-036, E-072, E-073) |
| GitHub Dashboard | Agenten-Sessions, Issues, PRs, je Liste bis 12, Feed als eigener Tab, Opt-out | available | 2026-10-01 | [fact] (E-047, E-048) |
| Jira „For you“ | Handeln (braucht dich) getrennt von Wiederfinden, Agentenkarte höchstens 3 | available | 2026-12-14 | [fact] (E-045) |
| Linear Inbox und wählbare Startansicht | Priority-Tab, Startansicht je Person wählbar | available | 2026-12-14 | [fact] (E-042, E-043, E-044) |
| VS Code / IntelliJ Startseiten | Zuletzt geöffnete Projekte; Wiederherstellen geht vor | available | 2026-12-14 | [fact] (E-052, E-053, E-199, E-200) |
| Vercel Team- und Projekt-Dashboard | Zwei Ebenen: alle Projekte, dann Projekt | available | 2026-09-17 | [fact] (E-054) |
| Agent Deck, Pitboss (Open Source) | Status vieler Sessions nach Projekt, über Hooks | available | 2026-12-14 | [fact] (E-058, E-059) |
| Heutiger Weg in Minimap (Baseline) | Raster, Seitenleiste, Boards, Inbox einzeln | available | 2026-12-14 | [observation] (E-148, E-149) |

## Market and trends

- „Mission Control“ für Coding-Agenten ist eine Kategorie: mindestens fünf unabhängige Anbieter lieferten in 365 Tagen eine Übersicht vieler Agenten aus (F-014).
- Zustand „braucht dich“ zuoberst ist Mindeststandard (F-013, F-015); Claude Code baut ihn selbst aus (F-015).
- Übersichten liegen meist neben der Arbeit, selten als Startseite davor (F-016).
- Weißer Fleck: Verknüpfung Session ↔ Ticket ↔ Worktree je Projekt und eine deterministische Rückkehrsicht über diese Artefakte (F-021), nur mit geringer Zuversicht.
- Regulierung: EAA greift nicht; WCAG 1.4.1 deckt sich mit der Wort-Regel (F-023).

## Product fit

- Vision and strategy fit: [inference] PRODUCT.md stützt das Ziel ausdrücklich, auch für Tickets (F-030).
- Overlaps: [fact] „Was dich braucht“ ist für Sessions vierfach abgedeckt (F-024, F-025); Ticket ↔ Session im Session-Baum, Worktrees im Reiter, Zuletzt-Verwendetes in der Suche (F-035).
- Gaps: [fact] Tickets in der Prüfspalte (F-026), „seit dem letzten Besuch“ (F-027), Board-Daten je Ordner auf der Startseite (F-028).
- Constraints: [fact] Raster zuerst ist beschlossen (F-029); Commits brauchen ein ADR (F-031); Kosten widersprechen PRODUCT.md (F-032); die Inbox-Spec lehnt ein globales Dashboard für die Inbox ab (F-033); Vokabular kollidiert (F-034).
- Dependencies: Seitenleisten-Redesign und Autopilot (F-036).

## Feasibility

- Architecture impact: [inference] Ebene (a) aus vorhandenen Stores ohne neuen Vertrag (F-038); „seit dem letzten Besuch“ braucht einen neuen gespeicherten Abbild-Wert (F-040); Ebene (b) mit Board-Daten einen neuen Datenfluss über alle Ordner (F-041).
- Effort: Seite aus vorhandenen Stores s bis m, „seit dem letzten Besuch“ m, Commits des Hauptordners m, Dashboard als erste Ansicht und Board-Daten auf der Startseite unknown bis zu den Spikes — basis: Vergleich mit c5227dfba (neue Seite, 25 Dateien) und 1453c0b6d (neuer Git-Zweck mit ADR, 46 Dateien) (F-043), Zuversicht niedrig.
- Technical risks: [hypothesis] erste Ansicht ändert `view.ts`, Reducer, Layout-Gedächtnis und 25 E2E-Dateien (F-043); Dateien nahe 400 Zeilen (F-044); Einstiegsbudget der Startseite (F-042).
- Quality characteristics affected (ISO/IEC 25010:2023): performance efficiency (Board- und Git-Lesen je Ordner, F-041), functional suitability (Richtigkeit von „seit“ und Status, F-040, F-053), interaction capability (Schritt vor dem häufigsten Weg, F-029, F-048), security (fsmonitor bei Git über viele Ordner, F-056), maintainability (Kopplung an stark bewegten Code, F-057).

## UX and workflow

- Current workflow: [observation] Sessions „braucht dich“ in 0 Schritten, Inbox-Fragen in 1, Tickets zur Prüfung in 1 + n, „was ist seit gestern passiert“ gar nicht (F-045).
- Proposed workflow change: [hypothesis] Rangfolge je Ebene mit kurzen Listen und Sprung in die besitzende Ansicht (F-046), ruhige Darstellung (F-049), sichtbarer Vergleichspunkt (F-050).
- Usability concerns: [inference] Verdopplung (F-047), Wiederherstellen-Erwartung (F-048), Sprungziele brechen ein bewusstes Muster (F-051). Prototyp-Varianten und Aufgaben: F-052.

## Risks

- Security: [fact] Git automatisch in vielen Ordnern erweitert den fsmonitor-Pfad (F-056).
- Privacy: [inference] Transkripte im Klartext, keine KI-Zusammenfassung (F-054); Startseite beim Bildschirmteilen (F-055); keine Datenschutzdoku (F-059).
- Trust and AI control: [observation] Lücken der Statuserkennung wiegen auf oberster Ebene schwerer (F-053).
- Legal and compliance: [inference] EAA nicht anwendbar (F-023); macOS-Zugriffsabfragen offen (F-058).
- Adoption: [hypothesis] aufgezwungene erste Ansicht wird abgelehnt (F-019); Pflege und Drift (F-057).

## Value and metrics

- User value: [inference] Am ehesten beim Wiedereinstieg und bei Tickets in der Prüfspalte, nicht bei „wer braucht mich“ für Sessions (F-024, F-026, F-027, F-060).
- Business value: [inference] Nur Passung zur Produktabsicht; kein Geschäftsmodell, keine Nutzerdaten (F-030, F-011).
- Success metrics: Zeit bis zur ersten gezielten Aktion nach dem Öffnen und Trefferquote auf drei Rückkehrfragen, gemessen im Aufgabentest mit Prototyp (F-062); threshold: open decision for the product owner before build.
- Leading indicators: Anteil erster Klicks aus der Übersicht, spät entdeckte wartende Elemente (lokale Selbstmessung, F-062); Guardrail: Weg zur zuletzt aktiven Session wird nicht länger (F-062).

## Findings

### Problem und Nutzer

- F-001 [signal] Wer mehrere Claude-Code- oder Codex-Sessions parallel in Terminals, Tabs oder IDE-Fenstern laufen lässt, bemerkt nicht rechtzeitig, welche auf ihn wartet, und sieht sie einzeln durch; frequency recurring (sieben unabhängige Ursprünge in drei Kanälen: Issue-Tracker, Foren, Blogs); die genannten Kosten („10+ minutes“, „40 minutes“) stammen von zwei Herstellern eigener Werkzeuge; alle Stimmen arbeiten ohne gemeinsame Übersicht, ob der Schmerz mit einer Übersicht wie Minimaps Raster fortbesteht, ist ungeprüft (E-010, E-011, E-012, E-015, E-016, E-017, E-060, E-207, E-208) — medium
- F-002 [signal] Wer nach einer Pause oder aus einem anderen Fenster zu Agentenarbeit zurückkehrt, muss erst rekonstruieren, was die Agenten getan haben; die Quellen benennen dabei vor allem den Prüfaufwand, nicht den fehlenden Überblick; Studien zu unterbrochener Programmierarbeit (ohne Agenten, Übertrag ungeprüft) zeigen, dass Hinweise auf die letzte Aktivität den Wiedereinstieg verbessern (E-020, E-022, E-023, E-024, E-197, E-198) — medium
- F-003 [inference] Der teure Teil der Rückkehr ist das Prüfen und Verstehen der Änderungen, nicht das Finden; eine Übersicht hebt die Prüfgrenze nicht („A nicer pane doesn't raise the ceiling“) (E-020, E-023, E-024, E-076, E-077, E-078) — low
- F-004 [inference] Keine Quelle nennt eine Rangfolge; nach Häufigkeit: wartende Sessions, fertige noch nicht angesehene, Fehler, zu prüfende Ergebnisse; Tickets oder Worktrees nennt keine Quelle als Rückkehrinformation (E-010, E-011, E-012, E-017, E-018, E-022, E-023) — low
- F-005 [signal] Workarounds sind Hooks, tmux-Statusleisten, Skripte und eigene Werkzeuge; sie sind ungenau, aufwendig und brüchig, und fast alle beruhen auf Claude-Code-Hooks (E-010, E-012, E-015, E-017, E-021, E-022, E-025, E-058, E-059) — medium
- F-006 [signal] Ein Teil der Entwickler betreibt Agenten zugleich in mehreren Repositories („5+ Claude Code instances running across different repos“, „35 concurrent AI coding sessions across 6 repositories“, darunter ein Extremfall mit zwei Rechnern); getrennt davon gruppieren Anbieter ihre Agenten-Übersichten nach Projekt (Codex, Zed, Claude Code). PRODUCT.md beschreibt als Betriebskontext nur einen Ordner (E-010, E-012, E-019, E-022, E-067, E-074, E-209) — medium
- F-007 [user-statement] Ein Nutzer lehnt eine projektübergreifende Liste als Standard ab („Show everything everywhere should be an explicit, opt-in choice“) (E-014) — low
- F-008 [inference] Eine Startseite wird als schneller Weg zur eigenen Arbeit getragen und abgelehnt, sobald sie Fremdes oder Rauschen zeigt; die Belege sind Analogien außerhalb von Agenten-Werkzeugen, drei davon von 2023, und die Ablehnung bei GitHub galt dem Wegfall des chronologischen Feeds, nicht einer Startseite an sich (E-026, E-027, E-050, E-051, E-062) — low
- F-009 [signal] In den vier gelesenen Anfragen wird Benachrichtigung beim Warten, eine zentrale Instanzübersicht mit Sprung und eine Verlaufsliste über Projekte verlangt; keine dieser Anfragen verlangt eine projektbezogene Startansicht mit Änderungen an Dateien, Tickets und Commits. Das ist der wichtigste Gegenbeleg gegen die Form des Items (E-010, E-011, E-012, E-013) — medium
- F-010 [inference] Der Wert konzentriert sich auf Entwickler mit vielen Sessions über lange Tage; erfahrene Stimmen halten die sinnvolle Zahl paralleler Agenten klein, und 14,1 % der Befragten nutzten 2025 Agenten täglich (E-019, E-020, E-075, E-079) — low
- F-011 [observation] Außer dem Eigentümer gibt es keine Nutzerstimmen, keine Telemetrie und keine Baseline; der Wunsch nach dem Dashboard ist eine Stakeholder-Aussage (E-001, E-009, E-028, E-188) — high
- F-012 [unknown] Keine Quelle beschreibt ein Dashboard als erste Ansicht in Agenten-Werkzeugen als Bremse; Dashboard-Müdigkeit lag nur als Anbieter-Snippets vor (search log: ITER-01/staging/problem.md)

### Vorbilder und Markt

- F-013 [fact] Claude Code agent view und Jira „For you“ ordnen nach Zustand mit „Needs input“ bzw. „Ready for review“ zuoberst, Amp stellt laufende voran; VS Code und Warp zeigen einen Aufmerksamkeitszustand, ordnen aber nach Zeit oder Workspace bzw. unbelegt (E-029, E-034, E-036, E-038, E-045, E-065, E-072, E-073) — medium
- F-014 [fact] Mindestens fünf unabhängige Anbieter lieferten in den letzten 365 Tagen eine Übersicht vieler paralleler Coding-Agenten aus (VS Code 1.109, Codex-App, Cursor 3.0, Claude-Code-Desktop, Zed); RedMonk und eine Nutzerstudie stützen die Erwartung (E-063, E-064, E-065, E-066, E-067, E-068, E-069, E-074, E-075, E-076, E-079, E-080) — high
- F-015 [inference] Claude Code bietet selbst agent view (available als Research Preview, alle Projekte, Zustände) und das Overview-Pane von Projects (planned, Public Beta mit Warteliste); „was braucht mich“ über Sessions wird damit Mindeststandard statt Unterscheidungsmerkmal; alle Belege stammen von Anthropic, ein Ursprung (E-018, E-029, E-031, E-068, E-070, E-071) — low
- F-016 [observation] Die Anbieter lösen Übersicht mit Seitenleiste oder Panel neben der Arbeit; Startseiten davor gibt es bei Warp Factories (Home auf „Waiting on you“) und GitHub (E-030, E-034, E-065, E-068, E-070, E-072, E-073, E-074, E-047) — medium
- F-017 [inference] Die Zwei-Ebenen-Struktur hat Vorbilder: Vercel, GitHub Copilot, Claude Code agent view, VS Code Agents-Fenster, Amp, JetBrains (E-029, E-034, E-035, E-038, E-053, E-054) — medium
- F-018 [fact] GitHub beendete 2025-09 einen Test einer neuen Startseite, brachte das Dashboard 2025-10 als Opt-in-Vorschau und machte es am 2026-10-01 zum Standard, mit Opt-out, höchstens 12 Einträgen je Liste und dem Feed als eigenem Tab; Gründe für das Testende nennt GitHub nicht (E-047, E-048, E-049, E-061, E-178) — medium
- F-019 [signal] Nutzer wollen die erste Ansicht selbst wählen (Atlassian-Wunsch nach wählbarer Startseite, seit 2018, 671 Stimmen; Cursor-Beschwerde über das aufgedrängte Agentenfenster); Linear, VS Code, JetBrains und GitHub lassen die erste Ansicht wählen oder stellen den letzten Stand wieder her (E-033, E-042, E-043, E-044, E-046, E-052, E-053, E-199, E-200) — medium
- F-020 [inference] Für „seit deinem letzten Besuch“ gibt es zwei Familien: deterministische Marken (Discourse-Linie, VS Code „Acknowledged until new activity“, Ungelesen-Punkte) und KI-Zusammenfassungen (Slack Recaps, Linear Pulse); Rauschen begrenzen Obergrenzen, Archivieren, Snooze und Prioritätstrennung (E-030, E-031, E-034, E-035, E-037, E-038, E-041, E-042, E-045, E-048, E-055, E-056, E-057, E-061) — medium
- F-021 [inference] Kein gelesenes Werkzeug verbindet je Projekt Sessions mit Tickets, Commits und Worktrees oder bietet eine deterministische Rückkehrsicht über diese Artefakte; das ist ein möglicher Unterschied, aber auch möglich, dass niemand ihn braucht (E-029, E-034, E-037, E-046, E-048, E-050, E-061, E-083) — low
- F-022 [unknown] Jules, Devin, Netlify, Zed-Details, Raycast und Notion wurden nicht aus Primärquellen geprüft (search log: ITER-01/staging/solutions.md)
- F-023 [inference] Der European Accessibility Act erfasst eine kostenlose Entwickler-Desktop-App nicht; WCAG 2.2 SC 1.4.1 deckt sich mit Minimaps Regel „Status immer auch als Wort“ (E-084, E-085) — medium

### Produkt-Fit

- F-024 [observation] „Was dich braucht“ für Sessions zeigt Minimap schon: Statuszähler und Sortierung im Raster, Zahl an „Features“ und „Inbox“ in der Seitenleiste, Hervorhebung und „N Ordner brauchen dich“ auf der Startseite, Rückkehrübersicht der Inbox (E-002, E-003, E-005, E-092, E-093, E-094, E-148, E-149, E-152, E-185, E-186, E-187) — high
- F-025 [observation] Die Rückkehrübersicht der Inbox ist implemented-unreleased (Commits 5cae36932, ba743b56b Vorfahren von HEAD, agent-inbox/46 in der Prüfspalte), eine schließbare Leiste mit vier verlinkten Zählern ohne Modellaufruf; sie zeigt aktuelle Bestände, keine Änderungen seit dem letzten Blick, und nur für die Inbox (E-006, E-098, E-099, E-123, E-150) — high
- F-026 [observation] Tickets in der Prüfspalte zählt keine Ansicht außerhalb des Boards; die Zahl an „Features“ zählt Tickets, deren Session dich braucht; wer alle Tickets zur Prüfung finden will, braucht 1 + n Schritte; die Spalten sind je Umgebung konfigurierbar, `verify` ist nur die Vorgabe (E-095, E-096, E-097, E-117, E-118, E-149, E-160) — high
- F-027 [observation] Minimap speichert keinen Zeitpunkt „zuletzt gesehen“ je Ordner; `openedAt` wird beim Öffnen überschrieben und gilt bei über Nacht offenen Fenstern nicht als Besuch (E-113, E-121, E-132, E-133, E-151, E-154, E-167, E-168) — high
- F-028 [observation] Die Startseite kennt je Ordner nur `count` und den dringendsten `status`; Board-, Prüfspalten- und Änderungsdaten fehlen (E-002, E-124, E-125, E-152) — high
- F-029 [observation] „Raster zuerst“ ist beschlossen (Felder-Spec, E2E-geprüftes Kriterium in app-rahmen/43, `view.ts` startet mit `grid`); „← Raster“, Cmd/Ctrl+Shift+G, Zurück/Vor und das Seitenrezept behandeln das Raster als Heimat; die gemerkte Anordnung liegt geparkt bereit (E-005, E-087, E-088, E-089, E-090, E-091, E-148) — high
- F-030 [inference] PRODUCT.md stützt das Ziel als Absicht des Eigentümers, nicht als Nutzerbeleg: „sees at once what needs them, whether a session or a ticket, picks up exactly there“, Prinzip 2 und „One picture of the project“; das Wort „ticket“ stützt die Prüfspalte. Zur Rückkehr-Orientierung und zu einer Übersicht über mehrere Ordner sagen die Vision-Texte nichts; dort ist die Passung offen (E-001, E-209) — medium
- F-031 [observation] Eine Liste jüngster Commits im Hauptordner und Git-Zustand je Ordner auf der Startseite sind neue Git-Zwecke; ADR 0016 und 0017 verlangen dafür ein neues ADR, PRODUCT.md schließt eine Git-Oberfläche in Version 1 aus (E-008, E-100, E-119, E-120, E-154, E-163) — high
- F-032 [observation] Ein Kosten- oder Verbrauchsmodul widerspricht PRODUCT.md („no cost or token display“) und der Entscheidung im Bereich kosten, Beträge nur in eigenen Ansichten zu zeigen (E-001, E-007) — high
- F-033 [inference] Die Inbox-Spec schreibt „kein neues globales Dashboard“ für die Platzierung der Inbox und verweist auf den vorhandenen Aufmerksamkeits-Aggregator; das bindet das Projekt-Dashboard nicht, zeigt aber eine frühere Zurückhaltung (E-105, E-106, E-191) — medium
- F-034 [inference] Das Vokabular kollidiert: „Projekt“ steht auf der Meidenliste (UI sagt „Ordner“), „Übersicht“ ist dreifach belegt, „Startseite“ heißt schon das App-Fenster, „braucht dich“ ist ein Session-Status, dessen Ausdehnung auf Tickets eine Glossar-Entscheidung bräuchte; das Glossar nennt „frei“, nicht „bereit“; „Dashboard“ ist unbelegt. Der Nutzer hat „Dashboard“ als Namen und einen eigenen Block „Zur Prüfung“ gewählt (E-086, E-104, E-111, E-112, E-206) — medium
- F-035 [observation] Weitere Überschneidungen: Ticket ↔ Session im Session-Baum, Worktrees mit Zustand im Reiter, je Kategorie die fünf zuletzt verwendeten Elemente in der App-Suche (E-005, E-086, E-091, E-100, E-101) — medium
- F-036 [inference] Parallele Arbeit an denselben Stellen: `feature/sidepanel-redesign` mit eigenem Seitenleisten-Dossier ändert `SidebarViews.vue`, `pages.ts`, `stores/view.ts`; der Autopilot (planned) wird die Prüfspalte füllen und führt einen eigenen Verlauf (E-107, E-108, E-109, E-110) — medium
- F-037 [inference] Inbox Q40 („Erstöffnung zeigt bei Handlungsbedarf ‚Braucht dich‘, sonst ‚Alle‘. Rückkehr stellt Ansicht wieder her“) ist ein beschlossenes, übertragbares Muster: erste Ansicht abhängig vom Bedarf, Wiederherstellen bei Rückkehr (E-006) — medium

### Machbarkeit

- F-038 [observation] Im Umgebungsfenster folgen Sessions, Board, Worktrees, Inbox und Seitenleiste dem Hauptprozess; braucht dich, läuft, Worktrees, Board-Stand je Feature und Checkout-Zustand lassen sich ohne neuen Vertrag, Port, Hook oder Modellaufruf in der Oberfläche zusammenstellen (E-003, E-008, E-114, E-115, E-116, E-142, E-145, E-146, E-183) — high
- F-039 [observation] Drei Module des Items haben keine Datenquelle: geänderte Tickets (nur `hash`, keine Zeit), geänderte Dateien (nur vom Nutzer Geöffnetes) und Commits des Hauptordners (nur `base..branch`) (E-119, E-120, E-121, E-122) — high
- F-040 [inference] Mit einem gespeicherten Zeitpunkt und Abbild je Ordner lassen sich für Sessions, Worktrees und Spaltenwechsel von Tickets Änderungen seit dem letzten Besuch berechnen; Hin-und-zurück-Wechsel bleiben unsichtbar; für Dateien und Commits fehlt eine verlässliche Quelle (Transkripte nach 30 Tagen gelöscht, `git status` vergisst committete Änderungen) (E-114, E-119, E-122, E-134, E-163, E-170) — medium
- F-041 [inference] Board-Daten geschlossener Ordner lassen sich ohne Wächter beim Erscheinen der Startseite und beim Fokus lesen; Kosten etwa ein Port-Aufruf je Ticket beim ersten Lesen; die Liste der Ordner hat keine Obergrenze; Worktree-Sessions geschlossener Ordner fehlen wohl in den Zählern (E-124, E-126, E-127, E-128, E-129, E-144, E-146, E-165, E-176) — medium
- F-042 [inference] `StartPage.vue` wird statisch geladen und zählt gegen das Einstiegsbudget (872 912 Bytes plus 10 %); Ebene (a) als nachgeladene Seite belastet es nicht (E-130, E-131) — high
- F-043 [inference] Eine Seite im Hauptbereich folgt dem Rezept (3 bis 8 Dateien, Zurück/Vor von selbst); als erste Ansicht ändert sie `view.ts`, Reducer und Layout-Gedächtnis und berührt 25 Fake-E2E-Dateien; Aufwand Seite s bis m, „seit dem letzten Besuch“ m, Commits m, erste Ansicht und Startseiten-Boarddaten unknown (E-003, E-004, E-090, E-091, E-135, E-136, E-137, E-138, E-139, E-140, E-141) — low
- F-044 [inference] Die berührten Dateien liegen nahe an 400 Codezeilen (`compose.ts`, `view.ts`, `EnvironmentView.vue`, `StartPage.vue`); Entscheidungen gehören als reine Funktionen nach `src/shared` mit Zeit als Parameter (E-142, E-143) — medium

### UX

- F-045 [inference] Heute: Sessions „braucht dich“ in 0 Schritten, Inbox-Fragen in 1, Tickets zur Prüfung in 1 + n, „was ist seit gestern fertig oder geändert“ gar nicht, weil kein Vergleichspunkt existiert (E-003, E-005, E-148, E-149, E-151) — medium
- F-046 [recommendation] Rangfolge im Ordner, im Clickdummy zu prüfen: (1) braucht dich (Sessions, offene Inbox-Fragen) und daneben „Zur Prüfung“ (Tickets der Prüfspalte), je 3 bis 5 Einträge mit Sprung und „Alle …“ in die besitzende Ansicht; (2) seit deinem letzten Besuch; (3) läuft; (4) Stand je Feature. Startseite: je Ordner nur braucht dich, läuft und eine Board-Zeile, Reihenfolge „zuletzt geöffnet“ bleibt. Keine Quelle belegt diese Rangfolge (F-004) (E-001, E-002, E-044, E-045, E-048, E-053, E-152, E-155, E-157, E-159, E-162, E-206) — low
- F-047 [inference] Wiederholt die Übersicht Kacheln, Spalten oder Listen, entsteht eine zweite Kopie mit doppelter Pflege und widersprüchlichen Zuständen; Zusammenfassung mit Link in die besitzende Ansicht vermeidet das (E-005, E-087, E-094, E-096, E-155, E-159) — medium
- F-048 [inference] Apple und VS Code verlangen, dorthin zurückzukehren, wo man aufgehört hat; in Minimap ist der Konflikt kleiner, weil schon heute das Raster statt des Workspace öffnet, eine Übersicht also eine Übersicht ersetzt; ob sie den häufigsten Weg verlangsamt, ist ungeprüft (E-148, E-156, E-161) — medium
- F-049 [observation] Status steht nie als Farbe allein, leere Angaben fehlen statt „–“, keine Benachrichtigungen oder Töne (E-001, E-003, E-005, E-153, E-154) — high. [recommendation] Daraus: Amber nur für „braucht dich“, Änderungen neutral ohne Gelesen-Markierung, leere Blöcke fehlen, keine Hinweissätze.
- F-050 [inference] „Seit deinem letzten Besuch“ braucht einen sichtbaren Vergleichspunkt („seit gestern 18:40“), sonst bleibt offen, ob ein offenes Fenster im Hintergrund als Besuch zählt (E-001, E-151, E-160) — medium
- F-051 [inference] Wiederverwendbar sind Seitenregister, verlinkte Zähler der Rückkehrübersicht, „höchstens fünf, dann Alle …“ der Suche und der Statuschip; `FeatureNeedsYouLine` ist bewusst „keine Sprungziele“, das Dashboard braucht Sprungziele (E-001, E-003, E-004, E-008, E-149, E-150, E-152, E-154) — medium
- F-052 [recommendation] UX empfahl Variante A, das Dashboard als erste Ansicht mit eigenem Seitenleisten-Eintrag (low), eine Einstellung erst nach dem Test von T4; Wert empfahl die schmale Leiste über dem Raster (F-060). Der Nutzer hat A entschieden (E-206). Aufgaben T1 bis T8 mit Klicks, Zeit und Tastatur; T3 getrennt messen: ob man sagen kann, was fertig ist, und ob das den nächsten Schritt ändert (E-003, E-148, E-149, E-150, E-151, E-162, E-206) — low

### Risiken

- F-053 [observation] Der Status kommt aus `claude agents --json` (2 s mit Fokus, 10 s ohne); mit `claude stop` gestoppte Sessions fehlen, `failed` und `stopped` bekommen keinen Status, zwei Wartefälle sind nur mit erfundenen Einträgen getestet; die Startseite rechnet getrennt vom Raster. Ein „nichts braucht dich“ auf oberster Ebene würde geglaubt (E-002, E-003, E-164, E-165, E-166, E-181) — high
- F-054 [inference] Transkripte stehen als Klartext mit möglichen Geheimnissen unter `~/.claude/projects/` und werden nach Vorgabe gelöscht (30 Tage, Quelle low); eine KI-Zusammenfassung schickte sie an einen Anbieter und widerspräche dem Muster von Q129 „deterministisch ohne KI“ (E-001, E-006, E-007, E-169, E-170, E-183) — medium
- F-055 [inference] Zeigt die Startseite Tickettitel, Nachrichten oder Commit-Texte, stehen beim Bildschirmteilen Inhalte aller Projekte da; Zahlen und Statuswörter vermeiden das (E-002, E-167, E-169, E-177, E-182) — medium
- F-056 [fact] `git status` führt einen in `core.fsmonitor` eingetragenen Befehl aus; Werkzeuge, die Git automatisch in fremden Repositories liefen, hatten deshalb Lücken (VS Code vor 1.63.1, CVE-2025-41390); Minimap setzt kein `-c core.fsmonitor=false` (E-171, E-172, E-173, E-174, E-175) — high
- F-057 [inference] Eine Übersicht über Raster, Board, Inbox und Startseite koppelt sich an stark bewegten Code (in 30 Tagen 186 Commits in sessions, 152 in workflow, 98 in agent-inbox, 411 in stores) und an Ränge, die bisher an einer Stelle liegen (sessions/58) (E-179, E-181, E-204, E-205) — medium
- F-058 [unknown] Ob das Lesen vieler Ordner ohne offenes Fenster unter macOS Zugriffsabfragen für geschützte Orte auslöst, ist nicht untersucht (search log: ITER-01/staging/risk.md)
- F-059 [observation] Das Repository hat keine Datenschutz- oder Compliance-Doku, an der sich lokale Zeitstempel und angezeigte Projektinhalte messen ließen (E-184) — medium

### Wert

- F-060 [inference] Die günstigste Variante mit großem Teil des Werts ist eine schmale Rückkehrleiste über dem Raster nach dem Muster der Inbox (oder deren Erweiterung) mit Tickets in der Prüfspalte und Änderungen seit dem letzten Besuch; sie verdrängt den häufigsten Weg nicht (E-004, E-123, E-124, E-126, E-185, E-186, E-191, E-198) — low
- F-061 [observation] Minimap misst Nutzung nicht (keine Telemetrie, Absturzberichte lokal, Zeitmessung nur in einer Diagnose-Aufzeichnung); Erfolg lässt sich nur über Aufgabentests oder lokale Selbstmessung prüfen (E-001, E-188, E-189, E-190) — medium
- F-062 [recommendation] Metriken: Zeit bis zur ersten gezielten Aktion nach dem Öffnen und Trefferquote auf drei Rückkehrfragen im Aufgabentest; führend der Anteil erster Klicks aus der Übersicht und spät entdeckte wartende Elemente; Guardrail: Weg zur zuletzt aktiven Session nicht länger, keine neuen Befunde in `quality:change` (E-186, E-188, E-192, E-193, E-197, E-198, E-199, E-200, E-204) — low
- F-063 [observation] In laufenden Bereichen warten viele gebaute Tickets auf Prüfung (agent-inbox 28, worktree-management 22 von 26, suche 8 von 10); ein neuer Bereich konkurriert vor allem mit dieser Prüfkapazität (E-186, E-205) — medium
- F-064 [fact] Zwei README-Studien finden nur eine Korrelation von Bildern mit Sternen; ob ein Dashboard die Adoption eines Open-Source-Werkzeugs verbessert, ist nicht belegt (E-194, E-195, E-196) — medium

### Review

- F-065 [inference] Alle Belege für F-001 und F-002 stammen aus Umgebungen ohne gemeinsame Übersicht; ob der Schmerz bei Nutzern einer vorhandenen Übersicht fortbesteht, ist ungeprüft (E-010, E-012, E-207, E-208) — medium
- F-066 [observation] Ebene (b) liegt außerhalb des erklärten Betriebskontexts „in one folder“; sie stützt sich auf externe Stimmen (F-006) und die Aussage des Eigentümers (E-001, E-009, E-209) — high
- F-067 [observation] Mehrere Herstellerseiten (Claude-Code-Doku, Linear Inbox, VS-Code-Doku) tragen an Agenten gerichtete Kopfblöcke; sie sind nach der Review einheitlich auf low gekappt, was F-013, F-015, F-017, F-019 und F-073 schwächt (E-029, E-042, E-070, E-158, E-210, E-223) — high
- F-068 [inference] Für Querverweise Ticket ↔ Session ↔ Worktree als Mehrwert gibt es keinen Nachfragebeleg; Ticket ↔ Session ist im Session-Baum schon gebaut (E-010, E-011, E-012, E-013, E-061, E-091) — medium
- F-069 [inference] „braucht dich“ für Tickets: UX sah keine neuen Statuswörter nötig, Produkt-Fit eine Glossar-Entscheidung; der Nutzer hat einen eigenen Block „Zur Prüfung“ ohne Amber gewählt, damit bleibt „braucht dich“ Sessions vorbehalten (E-002, E-086, E-206) — high

### Follow-up FU-01

- F-070 [signal] Auch Nutzer mit eingebauter Übersicht (Claude Code agent view, Desktop-App, VS-Code-Erweiterung) berichten seit April 2026, dass sie nach dem Zurückkommen nicht erkennen, welche fertigen Sessions sie schon angesehen haben und was sich seit dem letzten Blick bewegt hat, und öffnen jede Session einzeln (drei Ursprünge, E-212 bis E-214); zwei weitere Berichte betreffen einen hängenden Ungelesen-Zustand (E-215, E-216); alle in einem Kanal (GitHub), damit occasional (E-212, E-213, E-214, E-215, E-216, E-224) — medium
- F-071 [signal] Auch mit Übersicht bleiben wartende oder fertige Agenten unbemerkt, wenn der Status falsch ist („needs input“ ohne offene Frage) oder die Zahl nicht sagt, in welchem Ordner der Agent steht; recurring (vier Ursprünge, zwei Kanäle) (E-217, E-218, E-219, E-220) — medium
- F-072 [signal] Innerhalb bestehender Übersichten verlangen Nutzer kleine Zustände an der Sitzungsliste: Ungesehen-Merkmal mit „mark all as read“, Spalte „last updated“, bewusste Erledigt-Geste, Diffs; keine gelesene Anfrage verlangt ein eigenes Dashboard. Auswahlverzerrung: Anfragen im Tracker eines Listenwerkzeugs verlangen Listenmerkmale (E-212, E-213, E-214, E-215, E-216, E-217, E-221) — medium
- F-073 [inference] Hersteller rüsten ihre Übersichten mit Aufmerksamkeits-Eingängen nach: VS Code Inbox-Modus im Agents-Fenster (partially-available, experimentell), Claude Code agent view mit Gruppen „Ready for review“ und „Needs input“ (Research Preview) (E-222, E-223) — low
- F-075 [observation] Die vier zustimmenden Kommentare in einem der Issues zum Gesehen-Zustand stammen von einem Konto; sie zählen als eine Stimme (E-213, E-224) — high
- F-074 [unknown] Für Conductor und die Codex-App fanden sich keine Nutzerberichte, und keine Stimme sagt, eine eingebaute Übersicht habe das Problem gelöst (search log: ITER-01/staging/problem.md)

## Contradictions and competing explanations

- Rückkehrübersicht der Inbox: das Paket und ein Befund der Machbarkeit nannten sie in-development, Produkt-Fit, UX, Risiko und Wert implemented-unreleased — resolution: Die Commits 5cae36932 und ba743b56b sind Vorfahren von HEAD; nach der Regel von Schritt 4 ist sie implemented-unreleased (F-025).
- GitHub-Startseite: ein Befund der Risiko-Perspektive las „Test beendet, zurück zum Feed“ als Rücknahme, Vorbilder fanden Vorschau 2025-10 und Standard seit 2026-10-01 — resolution: beides stimmt zeitlich nacheinander; GitHub ist kein Beleg für ein gescheitertes Dashboard, sondern für Einführung mit Opt-out (F-018).
- A-09 „seit dem letzten Besuch“: Risiko hält die Annahme für widerlegt, Machbarkeit für machbar — resolution: nach Artefakt geteilt; für Sessions, Worktrees und Spaltenwechsel von Tickets über ein gespeichertes Abbild machbar, für Dateien und Commits ohne verlässliche Quelle (F-040). A-09 wird in A-09 (Sessions, Worktrees, Ticketspalten) und A-10 (Dateien, Commits) geteilt.
- A-03 erste Ansicht: UX hält das Risiko für klein (das Raster ist schon eine Übersicht, F-048), Vorbilder, Risiko und Wert für hoch (aufgezwungene erste Ansichten werden abgelehnt, Werkzeuge stellen den letzten Stand wieder her, F-019) — resolution: offen; beide Lesarten passen zu den Belegen. Unterscheiden würde der Aufgabentest T1 und T4 (EXP-02) gegen das heutige Raster.
- F-001 gegen F-024: Nutzer übersehen wartende Agenten, Minimap zeigt „braucht dich“ aber schon an vier Stellen — FU-01 (F-070, F-071) zeigt eine dritte Ursache: Auch mit Übersicht bleibt der Schmerz, wo der Status unverlässlich ist oder ein Gesehen-Zustand fehlt; ob das in Minimap gilt, prüft EXP-03. Die beiden ursprünglichen competing explanations: Der Schmerz der Quellen entsteht in Terminal und Tabs ohne Übersicht, die Minimap bereits hat (dann liegt der Mehrwert woanders), oder er entsteht auch in Minimap, weil man gerade in einer anderen Ansicht oder einem anderen Ordner ist (dann hilft die Startseite). Unterscheiden würde ein Tagebuch spät entdeckter Wartefälle (EXP-03).
- Hauptbefund F-002 (Rückkehr kostet): competing explanation: Der Wiedereinstieg kostet wegen fehlender Orientierung (eine Liste „was ist passiert“ hilft) oder wegen des Prüfaufwands der Änderungen selbst (eine Liste hilft kaum, F-003). Unterscheiden würde der Aufgabentest T3 (EXP-01): Sagt eine Person mit Rückkehrblock schneller und richtiger, was fertig ist, und ändert das ihren nächsten Schritt?
- F-006 gegen F-007: mehrere Stimmen wollen eine Sicht über alle Repositories, eine lehnt sie als Standard ab — resolution: nicht gemittelt; die Startseite ist ohnehin ein eigener Ort außerhalb des Ordners, die Ordneransicht bleibt auf den Ordner begrenzt. Das deckt beide Seiten.
- Paket gegen Glossar: „bereit“ statt „frei“ — resolution: Glossar gilt (F-034).
- Release-Stand der Claude-Code-Übersichten: Markt nannte agent view und Projects partially-available, Vorbilder available bzw. planned — resolution: nach §4a ist eine Research Preview ohne Anmeldung available, eine Beta mit Warteliste planned (F-015).
- „braucht dich“ für Tickets (UX gegen Produkt-Fit) — resolution: Entscheidung des Nutzers, eigener Block „Zur Prüfung“ ohne Amber (F-069, E-206).
- Erste Ansicht: UX empfahl das Dashboard als erste Ansicht, Wert die Leiste über dem Raster, Produkt-Fit verweist auf die Entscheidung „Raster zuerst“ (F-029, F-052, F-060) — resolution: Entscheidung des Nutzers für das Dashboard als erste Ansicht, Raster als eigene Ansicht (E-206); ob das den häufigsten Weg verlangsamt, prüft EXP-02.
- A-07 Board-Daten auf der Startseite: Machbarkeit hält sie mit Lesen beim Erscheinen für machbar, Risiko warnt vor wachsenden Wächtern und unbegrenzter Ordnerliste — resolution: dieselbe Bedingung löst beides: lesen ohne Wächter beim Erscheinen und Fokus, Ordnerliste begrenzen (F-041, EXP-04).
- Ebene (b) gegen den Betriebskontext von PRODUCT.md (F-066) — resolution: offen; Ebene (b) bleibt schmal (Zahlen und Statuswörter) bis EXP-03 zeigt, ob Arbeit über Ordner hinweg spät entdeckt wird.
- Querverweise als Mehrwert (A-02) gegen fehlende Nachfrage (F-068) — resolution: A-02 geteilt; Querverweise werden A-12 mit eigener Bewertung.
- F-072 gegen E-206: Nutzer anderer Werkzeuge verlangen kleine Zustände an der Liste, der Nutzer hat ein Dashboard als erste Ansicht entschieden — resolution: offen; EXP-01 und EXP-02 vergleichen Dashboard und Rückkehrleiste über dem Raster, und der Gesehen-Zustand an Sessions bleibt als Kandidat im Baum.
- Suche gegen Gesamtstand: Das Paket nannte die App-Suche in-development, Produkt-Fit fand ihre Tickets stage verify mit Code auf main — resolution: implemented-unreleased (Product context).

## Assumptions

| ID | Statement | Kind | Importance | Evidence level | Test |
|---|---|---|---|---|---|
| A-02 | [hypothesis] Der Mehrwert liegt bei Rückkehr-Orientierung („seit deinem Besuch“); „wer braucht mich“ ist nur so viel wert wie der Status verlässlich ist (F-024, F-045, F-070, F-071). Nutzer anderer Werkzeuge verlangen dafür eher kleine Zustände an der Liste (F-072, mit Auswahlverzerrung) | desirability | high | some | EXP-01 |
| A-13 | [hypothesis] Tickets in der Prüfspalte außerhalb des Boards zu sehen, spart Nutzern Zeit; abgeteilt von A-02, belegt nur als Schrittzahl im Code (F-026) | desirability | high | some | EXP-01 |
| A-14 | [hypothesis] Der Status der vier Wörter ist verlässlich genug, dass ein „nichts braucht dich“ auf oberster Ebene nicht falsch beruhigt (F-053, F-071) | ethical | high | some | EXP-08 |
| A-15 | [hypothesis] Ein Gesehen-seit-Zustand je Session (ungesehen, alle gesehen) ist der kleinste Baustein für die Rückkehr und könnte im Raster leben (F-070, F-072) | desirability | medium | some | EXP-01 |
| A-01 | [hypothesis] Wer zurückkommt, setzt den Stand heute aus mehreren Ansichten zusammen und verliert dabei Zeit (F-002, F-045; Übertrag aus Umgebungen ohne Übersicht ungeprüft, F-065) | desirability | high | some | EXP-01 |
| A-03 | [hypothesis] Ein Dashboard als erste Ansicht verlangsamt den häufigsten Weg nicht; widersprüchlich: F-048 gegen F-019 | usability | high | none | EXP-02 |
| A-06 | [hypothesis] Eine klare Teilung zwischen Dashboard, Raster, Board und Inbox ist möglich, ohne eine zweite Kopie (F-047) | usability | high | none | EXP-02 |
| A-11 | [hypothesis] Das Dashboard kann die erste Ansicht werden, ohne Raster, Zurück/Vor und Workspace-Wiederherstellung zu brechen (F-029, F-043) | feasibility | high | none | EXP-07 |
| A-04 | [hypothesis] Das Dashboard lässt sich aus vorhandenen oder lesbaren Daten ohne Modellaufruf, Hooks oder Änderung der Claude-Konfiguration bauen; für Sessions, Board, Worktrees, Inbox gestützt (F-038), für Commits und Dateien offen (F-039) | feasibility | high | some | EXP-06 |
| A-05 | [hypothesis] Eine Übersicht über alle Ordner auf der Startseite ist gewollt, weil Agenten in mehreren Ordnern zugleich laufen (F-006 gegen F-007, F-066) | desirability | medium | some | EXP-03 |
| A-07 | [hypothesis] Die Startseite kann Board-Daten je Ordner zu vertretbaren Kosten bekommen (F-028, F-041) | feasibility | medium | some | EXP-04 |
| A-09 | [hypothesis] Änderungen seit dem letzten Besuch lassen sich für Sessions, Worktrees und Ticketspalten aus einem gespeicherten Abbild verlässlich berechnen (F-027, F-040) | feasibility | medium | some | EXP-05 |
| A-10 | [hypothesis] Commits und geänderte Dateien seit dem letzten Besuch lassen sich verlässlich aus Git lesen; abgeteilt von A-09 (F-039, F-040, F-056) | feasibility | medium | none | EXP-06 |
| A-08 | [hypothesis] Das Dashboard bleibt ruhig (keine Benachrichtigungen, keine Eitelkeitszahlen, Status als Wort) und ist trotzdem den Blick wert (F-049, F-053) | ethical | medium | some | offen: Abgleich des Clickdummys mit DESIGN.md im Review; Statusalter sichtbar (F-053) |
| A-12 | [hypothesis] Querverweise Ticket ↔ Session ↔ Worktree auf dem Dashboard werden gebraucht; abgeteilt von A-02 (F-068, F-009) | desirability | low | none | none: niedrige Bedeutung, nicht in der ersten Scheibe |

## Opportunity tree

- Tree: [opportunity-tree.md](../../opportunity-tree.md)
- Summary: Outcome „in Sekunden wissen, wo gebraucht und was neu“. Vier Chancen: O-01 Tickets zur Prüfung finden (Beobachtung im Code, 1 + n Schritte), O-02 Rückkehr nach Pause (recurring), O-03 wartende Session nicht übersehen (recurring, in Minimap teils gelöst), O-04 mehrere Ordner (occasional). Das Dashboard des Items bedient O-01 bis O-03; nach der Regel führt die schmalere Rückkehrleiste über dem Raster, weil sie dieselben belegten Kosten senkt und weniger ungeprüfte Annahmen trägt. Das Dashboard führt, wenn EXP-02 und EXP-07 bestehen.

## Proposed scope

- First slice: [recommendation] Dashboard im Ordnerfenster als erste Ansicht (Entscheidung des Nutzers, E-206), das Raster bleibt als eigene Ansicht „Alle Sessions“. Inhalt in fester Reihenfolge, je Block 3 bis 5 Einträge mit Sprung und „Alle …“ in die besitzende Ansicht: braucht dich (Sessions, Inbox-Fragen), Zur Prüfung (Tickets der Prüfspalte, ohne Amber), Seit deinem Besuch (Sessions, Worktrees, Ticketspalten; mit sichtbarem Vergleichspunkt), Läuft, Stand je Feature (F-026, F-027, F-045, F-046, F-049, F-050, F-069). Es ruht auf der Wertannahme A-02 und wartet auf EXP-01; es zieht A-03, A-06 (EXP-02) und A-11 (EXP-07) mit. Kein Bau vor dem Ergebnis von EXP-01.
- Open decision for the product owner before build: Schwelle für „Zeit bis zur ersten gezielten Aktion“ und „Trefferquote auf drei Rückkehrfragen“ (F-062); die erste Messung liefert EXP-01 im Clickdummy, weil Minimap keine Telemetrie hat (F-061).
- Later: Commits und geänderte Dateien in „Seit deinem Besuch“ nach neuem ADR und EXP-06 (F-031, F-039, F-056, E-206); Startseite mit je Ordner braucht dich, Zur Prüfung und läuft nach EXP-03 und EXP-04 (F-028, F-041, F-066); wählbare erste Ansicht, falls EXP-02 Reibung zeigt (F-019).
- Out: Kosten- und Verbrauchsmodul (widerspricht PRODUCT.md und kosten, F-032); KI-Zusammenfassung (F-054); Tickettitel, Nachrichten oder Commit-Texte auf der Startseite (F-055); frei konfigurierbare Kacheln (F-047, Rauschen F-020); Querverweise Ticket ↔ Session ↔ Worktree als eigenes Modul (kein Nachfragebeleg, Ticket ↔ Session existiert, F-068).

## Story proposals

- Keine. Die Empfehlung ist reshape, während die Wertannahme A-02 erst testbar ist; nach den Regeln entstehen Story-Vorschläge erst für das, was das Experiment braucht, und EXP-01 braucht nur den Clickdummy. Die Tickets schreibt die Clickdummy-Sitzung nach EXP-01.

## Recommendation

- Decision: reshape [recommendation]
- Decision row: 3. Inputs: framing complete; problem evidence some (F-001, F-002, F-070, je medium), users affected recurring (F-001, F-070), Segment in `product.audiences`; strategic fit aligned für den Ordner, offen für mehrere Ordner (F-030, F-066); prior-art landscape crowded für Session-Übersichten (F-014, F-015), differentiation F-021 (low) und F-026; feasibility risk medium (F-038 high für die Seite, F-043 low für die erste Ansicht); key risks mitigable (F-053, F-055, F-056); value evidence some (F-002, F-026, F-070); riskiest value assumption A-02 testable (EXP-01); riskiest delivery assumptions A-03, A-06, A-11 testable (EXP-02, EXP-07); leading candidate nicht die Form des Items, sondern die schmalere Rückkehrleiste über dem Raster (opportunity-tree.md). Zeile 2 scheitert an A-02 (nur testbar), Zeile 3 greift, weil ein anderer Kandidat führt.
- Confidence: low. Begrenzt durch die Machbarkeit der ersten Ansicht (F-043, low), die gekappten Herstellerquellen (F-067) und das Fehlen jeder Minimap-Nutzerstimme außer dem Eigentümer (F-011).
- Reasons: „braucht dich“ ist für Sessions schon gelöst (F-024) und bei Wettbewerbern Mindeststandard (F-013, F-015); Lücken sind Prüfspalte und Rückkehr (F-026, F-027, F-045, F-070); Nutzer wollen kleine Zustände an der Liste (F-072); erste Ansichten, die man nicht wählen kann, stoßen auf Widerstand (F-019); Commits und Kosten kollidieren mit ADRs und PRODUCT.md (F-031, F-032).
- Would change if: EXP-01 besteht und EXP-02 zeigt keinen längeren Weg → das Dashboard als erste Ansicht führt, Empfehlung wird go für die erste Scheibe. EXP-01 scheitert → reshape zu Gesehen-Zustand im Raster und Zahl „Zur Prüfung“ in der Seitenleiste, oder park. EXP-07 sprengt die Zeitbox → Dashboard zuerst als Seite neben dem Raster.
- Reshape proposal: (1) Anderer Schwerpunkt: Kern des Dashboards sind „Zur Prüfung“ und „Seit deinem Besuch“, nicht der Session-Status; „braucht dich“, „Läuft“ und „Stand je Feature“ nur als kurze Listen mit Sprung in die besitzende Ansicht (F-046, F-047). (2) Kleinere Scheibe: „Seit deinem Besuch“ zuerst für Sessions, Worktrees und Ticketspalten; Commits und Dateien erst mit ADR und EXP-06; Startseite nur Zahlen je Ordner nach EXP-03 und EXP-04. (3) Erste Ansicht nach Entscheidung des Nutzers (E-206), mit der Rückkehrleiste über dem Raster als Rückfall, falls EXP-02 scheitert. Die Folge-Tickets verhalten sich zum Item als `refines`; bleibende Annahmen A-02, A-03, A-11.
- Next steps: Clickdummy unter `.scratch/projekt-dashboard/prototype/` mit dem Dashboard als erster Ansicht, Rückkehrleiste über dem Raster als Vergleich und Startseite mit Zahlen; EXP-01 und EXP-02 damit durchführen; EXP-03 (Tagebuch) sofort starten; danach Spikes EXP-05 bis EXP-07 und ein ADR für Git im Hauptordner.

## Limitations

- F-070 beruht auf einem Kanal (GitHub-Issues), F-071 überwiegend auf zusammenfassenden Abrufen; beides begrenzt die Zuversicht.
- Execution: parallel. Acht Perspektiven und die Review als eigene Subagents; ihre Werkzeuge ließen sich nicht technisch beschränken, es galt die Read-only-Regel der Briefs (geprüft mit `git status`: nur der Forschungsordner geändert).
- Not covered: keine Minimap-Nutzer außer dem Eigentümer (F-011); Jules, Devin, Netlify, Raycast, Notion nicht geprüft (F-022); macOS-Zugriffsabfragen offen (F-058); App nicht gestartet, UX-Befunde beruhen auf Code und Doku; mehrere Quellen nur über zusammenfassende Abrufe gelesen (in den limitations der Evidenz vermerkt); nicht erreichbar u. a. Stack Overflow, The New Stack, Oracle, towardsdatascience (HTTP 403/404), Stephen-Few-PDFs.
- Injection attempts: Seiten mit an Agenten gerichteten Kopfblöcken, keiner befolgt, als low gekappt: code.claude.com (agent-view, desktop, claude-projects, claude-directory), linear.app/docs/inbox, Linear-Changelog, Vercel-Doku, eine Claude-Code-Doku in der Risiko-Perspektive; die Review hat die uneinheitliche Bewertung angemerkt, daraufhin einheitlich gekappt (F-067).
- Stakeholder: die Entscheidungen des Nutzers (E-009, E-206) prägen Scope und erste Ansicht; sie zählen nicht als Problembeleg.

## Open questions

- Besteht das Übersehen wartender Sessions auch in Minimap mit Raster, oder nur in anderen Ordnern? — owner: Produktverantwortlicher (EXP-03)
- Welche Rangfolge der Blöcke wünschen Nutzer? Keine Quelle nennt eine (F-004) — owner: Clickdummy-Test (EXP-01)
- Gilt ein über Nacht offenes Fenster als Besuch? Wann rückt „Seit deinem Besuch“ nach (F-050)? — owner: Clickdummy-Sitzung
- Wie zeigt das Dashboard das Alter des Status und einen unbekannten Status, damit „nichts braucht dich“ nicht falsch beruhigt (F-053)? — owner: Clickdummy, dann Ticket
- Darf `git log` im Hauptordner laufen? ADR 0016/0017 nachziehen (F-031, E-206) — owner: Produktverantwortlicher, ADR
- Bleibt die Ordnerliste der Startseite unbegrenzt (F-041)? — owner: Machbarkeit (EXP-04)
- Zusammenspiel mit dem Seitenleisten-Redesign auf `feature/sidepanel-redesign` (F-036) — owner: Produktverantwortlicher
- Lösen macOS-Zugriffsabfragen beim Lesen vieler Ordner aus (F-058)? — owner: Spike unter macOS

## Changes since previous iteration

First iteration.

## Write-back

- State: done
- Mode and target: ask, linked-file (`.scratch/projekt-dashboard/spec.md`)
- Instruction in this run: Nutzer bestätigt „Ja, anhängen“ (2026-12-14)
- Outcome: Block am Ende der spec.md zwischen den Markerzeilen angehängt; sonst nichts an der Datei geändert.
- Reference: .scratch/projekt-dashboard/spec.md (Block ITER-01)
- Prepared block:

```markdown
<!-- feature-discovery-research:start ITER-01 -->
## Discovery research (ITER-01, 2026-12-14)

**Recommendation:** reshape — **confidence:** low

Das Problem ist belegt, aber an anderer Stelle als im Wunsch: Wer viele Agenten parallel führt, übersieht wartende Sessions und verliert nach Pausen die Orientierung, auch mit eingebauter Übersicht. „Wer braucht mich“ für Sessions zeigt Minimap schon an vier Stellen; offen sind Tickets in der Prüfspalte und „was ist seit meinem letzten Blick passiert“. Das Dashboard wird erste Ansicht (Entscheidung des Nutzers), sein Kern sind „Zur Prüfung“ und „Seit deinem Besuch“; Session-Status, Board und Inbox nur als kurze Listen mit Sprung; die Startseite zeigt je Ordner nur Zahlen.

**Key findings**
- [signal] Wartende Agenten bleiben bei paralleler Arbeit unbemerkt; das gilt auch für Nutzer, die schon eine Übersicht haben, wenn ein Gesehen-Zustand fehlt oder der Status unzuverlässig ist (F-001, F-070, F-071)
- [observation] Minimap zeigt „braucht dich“ für Sessions schon im Raster, in der Seitenleiste, auf der Startseite und in der Inbox (F-024)
- [observation] Tickets in der Prüfspalte zählt keine Ansicht außerhalb des Boards, und einen Zeitpunkt „zuletzt gesehen“ gibt es nicht (F-026, F-027)
- [signal] Nutzer verlangen kleine Zustände an der Liste, kein eigenes Dashboard, und wollen die erste Ansicht selbst wählen (F-072, F-019)
- [observation] Commits im Hauptordner brauchen ein neues ADR, ein Kostenmodul widerspricht PRODUCT.md (F-031, F-032)

**Riskiest assumptions and proposed experiments**
- Der Mehrwert liegt in Rückkehr und Prüfspalte (A-02, A-13) → EXP-01: Aufgabentest mit Clickdummy, 4 von 5 beantworten drei Rückkehrfragen in 60 s richtig
- Dashboard als erste Ansicht verlängert den Weg zur Arbeit nicht (A-03, A-06) → EXP-02: T1 und T4 mit höchstens so vielen Klicks wie heute
- Erste Ansicht ohne Bruch von Raster, Zurück/Vor, Workspace baubar (A-11) → EXP-07: Spike, 1 Tag

**Proposed first slice:** Dashboard als erste Ansicht mit Braucht dich, Zur Prüfung, Seit deinem Besuch (Sessions, Worktrees, Ticketspalten), Läuft, Stand je Feature; Raster bleibt als „Alle Sessions“; Bau erst nach EXP-01.

Story proposals and experiments are proposals and require product-owner review.

Full dossier: [research/projekt-dashboard/dossier.md](research/projekt-dashboard/dossier.md)
<!-- feature-discovery-research:end -->
```
