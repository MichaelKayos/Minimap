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
- Questions: R01, R02, R03, R04, R05, R06, R07 (keine Q-review-NN im Paket übergeben). R03 als Stichprobe: alle Repository-Befunde, auf denen eine Schlussfolgerung ruht, am Code nachgeprüft; externe Quellen für die tragenden Belege (E-021, E-025, E-036, E-063, E-069) neu geöffnet; die übrigen externen Belege über Register-Attribute (Klasse, Konfidenz, Status, Duplikate) geprüft.
- Queries:
  - R03 | repo | `grep SIDEBAR_TABS src/shared/contract/app.ts` (HEAD und `git show main:`) | 2026-12-14 | read 2, relevant 2 | answered
  - R03 | repo | `git diff --stat b7a743e1b HEAD -- src tests docs GLOSSARY.md PRODUCT.md DESIGN.md` | 2026-12-14 | read 1, relevant 1 | answered (kein Codeunterschied zum inspizierten Commit)
  - R03 | repo | src/renderer/src/stores/sidebar.ts (`tabOf`, `studioFoldsLeft`) | 2026-12-14 | read 1, relevant 1 | answered
  - R03 | repo | SidebarViews.vue Z. 60–175, `src/shared/i18n/de/environment.ts`, `src/shared/i18n/de/sidebar.ts` (Beschriftungen) | 2026-12-14 | read 3, relevant 3 | answered
  - R03 | repo | `src/shared/app-menu-commands.ts` (`go-*`), `src/shared/commands.ts` (Fensterbefehle nach inbox/worktree/studio/workflow) | 2026-12-14 | read 2, relevant 2 | answered
  - R03 | repo | `src/shared/settings.ts` (`salvage`, `version`), `src/main/settings/`, `fixtures/app-settings/settings-2026-12.json`, `docs/breaking-changes.md` | 2026-12-14 | read 4, relevant 4 | answered
  - R03 | repo | DESIGN.md (Ausnahme/„never appears alone“), SessionTreeRow.vue `row-status` auf HEAD und main | 2026-12-14 | read 3, relevant 3 | answered
  - R03 | repo | PRODUCT.md Z. 13, 67, 71–73; `stores/inbox-attention.ts`; `git ls-tree main` nach TitleAttention.vue | 2026-12-14 | read 3, relevant 3 | answered
  - R03 | repo | `git log b7a743e1b -- SidePanel.vue SidebarViews.vue` (Zahl, Tage, erster Commit) | 2026-12-14 | read 1, relevant 1 | answered
  - R04 | repo | `grep -rn Begleitfläche .scratch` | 2026-12-14 | read 10, relevant 3 | answered
  - R05 | repo | Suche nach der Absicherung „never two processes“ in docs/ und `use-sidebar-actions.ts` | 2026-12-14 | read 3, relevant 0 | not answered (budget)
  - R03 | web | https://discuss.ai.google.dev/t/v2-36-0-flat-unread-idle-sidebar-breaks-multi-project-workflows/209906 | 2026-12-14 | read 1, relevant 1 | answered
  - R03 | web | https://code.visualstudio.com/updates/v1_127 | 2026-12-14 | read 1, relevant 1 | answered
  - R03 | web | https://cursor.com/docs/agent/projects | 2026-12-14 | read 1, relevant 1 | answered (308 auf docs.grok.com)
  - R03 | web | https://www.nngroup.com/articles/tabs-used-right/ | 2026-12-14 | read 1, relevant 1 | answered
  - R03 | web | https://github.com/zed-industries/zed/discussions/42381 | 2026-12-14 | read 1, relevant 1 | answered
  - R01 | web search | "Linear changelog 2026 sidebar" | 2026-12-14 | read 0 (nur Trefferliste), relevant 1 | Hinweis auf datierte Quelle, nicht als Beleg genutzt
  - R01 | register | Skript über evidence-register.md: Klasse, Konfidenz, Status, duplicate_of je E-ID gegen jeden [fact]/[signal]/[observation]-Befund des Dossiers | 2026-12-14 | read 218 Blöcke | answered
  - R06 | staging | Status, Stop und Sources unavailable aller acht Staging-Dateien | 2026-12-14 | read 8 | answered
- Sources read: dossier.md, evidence-register.md, acht Staging-Dateien (Kopf, Stop, Quellen), 20 Repository-Dateien, 5 Webseiten.
- Negative results: Ort der Absicherung „never two processes writing into one session“ nicht gefunden (grep in docs/ nach single writer, never two, claim u. a.; use-sidebar-actions.ts Kopf), Suche aus Budgetgründen abgebrochen.
- Stop: answered (R01–R07), Absicherung A-23 offen als Folgeanfrage; verbraucht etwa 1 Websuche, 5 Webseiten, rund 30 gelesene Quellen, etwa 35 Minuten.

## Findings
### REVIEW-F01 „Begleitfläche“ ist im Repository geklärt: Fläche neben dem Chat im Feld
- kind: other
- statement: [fact] Die Spezifikation laufzeiten-und-arbeitsbereich sagt „Im breiten Feld stehen Chat und Begleitfläche nebeneinander“ und trennt sie ausdrücklich von der „vorhandenen rechten Seitenleiste“ (Terminal und Arbeitskopien); Ticket native-agent-sessions/35 heißt „Begleitflächen beim Arbeiten im Chat offen halten“. Die offene Frage aus F-113, A-26 und der Widerspruchszeile (F-113 gegen F-123) ist damit ohne Produktverantwortlichen beantwortbar: Die Begleitfläche ist nicht die rechte Seitenleiste.
- evidence: REVIEW-E01, E-113
- confidence: high
- notes: answers: R04, R05; assumption: A-26 contradicts; A-17 supports (geplante Bereiche gehen nicht nach links)

### REVIEW-F02 Cursor-„Projects“ stützt sich auf eine fremd gehostete Seite
- kind: other
- statement: [observation] `cursor.com/docs/agent/projects` leitet am 2026-12-14 mit 308 auf `docs.grok.com/build/...` weiter; der Beleg E-036 für den Projects-Abschnitt in Cursors Agents-Fenster stammt damit von einer Seite mit unklarem Herausgeber und ohne Datum, und die Angabe „nur in Plänen mit Cloud Agents“ in F-015 ruht nur auf einem Suchtreffer. Der Fähigkeitsstand von Cursor-Projects ist `unknown`, nicht `available`.
- evidence: REVIEW-E02, E-036
- confidence: medium
- notes: answers: R03, R07

### REVIEW-F03 E-002 und E-003 geben die Zeilen falsch benannt wieder
- kind: other
- statement: [fact] SidebarViews.vue zeigt die Zeilen über `t.environment.pane.workspace` („Workspace“), `t.sidebar.nav.allSessions` („Alle Sessions“), `t.sidebar.nav.features` („Feature Backlog“), `t.workflows.title` und `t.inbox.title`; `observed` von E-002 und E-003 nennt dagegen „Arbeitsbereich“ und „Features“. Diese Wörter sind in Produktkontext, Rahmung, Capability-Tabelle und F-126 (a) übernommen; F-074 und F-043 haben recht.
- evidence: REVIEW-E03
- confidence: high
- notes: answers: R03, R04

## Evidence candidates
### REVIEW-E01
- title: Begleitfläche in Spezifikation und Ticket native-agent-sessions/35
- source_url: repo:.scratch/native-agent-sessions/specs/laufzeiten-und-arbeitsbereich.md@b7a743e1b
- source_type: internal-doc
- publisher: Minimap
- published: unknown
- retrieved: 2026-12-14
- evidence_class: verified-fact
- origin_key: repo:.scratch/native-agent-sessions/specs/laufzeiten-und-arbeitsbereich.md@b7a743e1b
- duplicate_of: none
- confidence: high
- status: current
- iteration: ITER-01
- observed: Z. 27: „Im breiten Feld stehen Chat und Begleitfläche nebeneinander. In schmalen Feldern führt die Schaltfläche zum Einklappen zurück zum Chat. … Terminal und Arbeitskopien verwenden die vorhandene rechte Seitenleiste und die geprüften Startordner.“ Dazu `.scratch/native-agent-sessions/issues/35-arbeitsbereich.md` Z. 5: „# 35: M14 · Begleitflächen beim Arbeiten im Chat offen halten“.
- interpretation: Die Begleitfläche ist eine Fläche im Feld neben dem Chat, getrennt von der rechten Seitenleiste.
- limitations: Planungs- und Spezifikationstext; ob M16/M17 so gebaut werden, ist offen. Dieselbe Spezifikationszeile steht schon in E-113 `observed`, dort aber nicht ausgewertet.

### REVIEW-E02
- title: Weiterleitung der Cursor-Doku zu Projects
- source_url: https://cursor.com/docs/agent/projects
- source_type: product-inspection
- publisher: unknown
- published: unknown
- retrieved: 2026-12-14
- evidence_class: research-observation
- origin_key: https://cursor.com/docs/agent/projects
- duplicate_of: none
- confidence: medium
- status: current
- iteration: ITER-01
- observed: HTTP 308 Permanent Redirect auf https://docs.grok.com/build/agents-window/agent/projects (Abruf 2026-12-14).
- interpretation: Die von F-015 genutzte Projects-Seite ist nicht mehr unter cursor.com veröffentlicht; Herausgeber und Bezug zu Cursor sind unklar.
- limitations: Nur die Weiterleitung geprüft, Zielseite nicht erneut gelesen; Inspektion per WebFetch, keine App-Version.

### REVIEW-E03
- title: Beschriftungen der Ortszeilen in SidebarViews.vue und Katalog
- source_url: repo:src/renderer/src/components/frame/SidebarViews.vue@b7a743e1b
- source_type: source-code
- publisher: Minimap
- published: unknown
- retrieved: 2026-12-14
- evidence_class: verified-fact
- origin_key: repo:src/renderer/src/components/frame/SidebarViews.vue@b7a743e1b
- duplicate_of: E-002
- confidence: high
- status: current
- iteration: ITER-01
- observed: Z. ~62 `{{ t.environment.pane.workspace }}`, Z. ~86 `{{ t.sidebar.nav.allSessions }}`, Z. ~107 `{{ t.sidebar.nav.features }}`, Z. ~130 `{{ t.workflows.title }}`, Z. ~161 `{{ t.inbox.title }}`; Katalog `de/environment.ts` Z. 309 `workspace: 'Workspace'`, `de/sidebar.ts` Z. 159–160 `allSessions: 'Alle Sessions'`, `features: 'Feature Backlog'`, Z. 41 `tabs: { sessions: 'Work', explorer: 'Dateien', worktrees: 'Worktrees', studio: 'Studio' }`. `git diff b7a743e1b HEAD -- src` ist leer.
- interpretation: Die sichtbaren Wörter sind „Workspace“ und „Feature Backlog“, nicht „Arbeitsbereich“ und „Features“.
- limitations: Zeilennummern ungefähr (aus einem Ausschnitt ab Z. 60); laufende App nicht gestartet.

## Assumptions spotted
- [hypothesis] A-26: Die „Begleitfläche“ der Tickets native-agent-sessions/40 und /44 ist die rechte Seitenleiste - contradicted by REVIEW-F01
- [hypothesis] A-17: Die linke Seitenleiste ist der vorgesehene Einstieg jedes neuen Bereichs - contradicted by REVIEW-F01 (für M16/M17)
- [hypothesis] A-07: Die neue Struktur nimmt künftige Bereiche ohne neue Reiter oder Zeilen auf - supported by F-083 nur mit low, sobald die veralteten Belege gekappt sind (siehe Verdicts)
- [hypothesis] A-23: Kein Startweg der neuen Seitenleiste umgeht die Absicherung gegen zwei Schreiber - unverändert, Ort der Absicherung ungeprüft (FU-02)
- [hypothesis] new: Der Produktverantwortliche ist zugleich einziger Nutzer, Auftraggeber und Prüfer des Clickdummys; ohne Teilnehmende von außen (A-25) misst jeder Test seine eigene Vorliebe - kind: viability - importance: high - evidence: none

## Open questions
- Wo liegt die Absicherung „never two processes writing into the same session“, und laufen alle Startpunkte der Seitenleiste (Plus bei Alle Sessions/Feature Backlog/Workflows, Ziehen auf Feature oder Ticket, `newTicketSession`, `newFeatureSession`) durch sie? - would be answered by: Code-Lesung der Session-Aktionen (FU-02)
- Gibt es datierte Quellen innerhalb von 365 Tagen für Linear, Slack, Notion und Warp (Changelog, Release Notes)? Die Trefferliste nennt z. B. einen Linear-Changelog vom 2026-04-30 zum „More“-Menü der Seitenleiste - would be answered by: Folgerunde solutions (FU-01)

## Sources unavailable
None.

## Verdicts
- F-001 (PROBLEM-F02): approve - Heuristik-Befund eines internen Agenten-Reviews, im Dossier richtig als solcher eingeordnet - checks: E-007/E-001 über Register; Kürzen per Code-Kommentar plausibel.
- F-002 (PROBLEM-F04): approve - sieben getrennte Herkünfte, Zitat aus E-025 wörtlich bestätigt - checks: E-025 neu geöffnet; Selection: nur englischsprachige Foren und GitHub, im Dossier durch F-122 begrenzt.
- F-003 (PROBLEM-F06): approve - checks: Suchlog problem.
- F-004 (PROBLEM-F18): approve - beide Zitate und Daten bestätigt; Staff-Antwort zu v2.39.0 (Pinned, Customize Sidebar) ist in E-025 schon vermerkt - checks: E-025 neu geöffnet.
- F-008 (PROBLEM-F07): approve - checks: E-016 über Register.
- F-009 (PROBLEM-F16, VALUE-F15): approve - checks: keine.
- F-010 (PROBLEM-F17): revise - Tag [fact] auf [inference] (medium): Die Umgehungen stützen sich überwiegend auf `direct-user-statement`-Blöcke und eine Staff-Antwort im Forum, nur E-027 ist `verified-fact`; nach Tag der schwächsten Stelle - checks: Register-Skript.
- F-012 (SOLUTIONS-F02): approve - checks: Register.
- F-015 (SOLUTIONS-F05): revise - Projects-Teil auf `unknown` setzen und „nur in Plänen mit Cloud Agents laut Suchergebnis“ streichen (ein Suchtreffer ist kein Beleg); die Agenten-Seitenleiste bleibt über E-035 (Herstellerblog, Release-Beitrag) `available`, confidence low (REVIEW-F02) - checks: Marketing claims, Recency; cursor.com/docs neu geöffnet (REVIEW-E02).
- F-016 (SOLUTIONS-F06), F-018 (SOLUTIONS-F08), F-019 (SOLUTIONS-F09), F-024 (SOLUTIONS-F14): approve - je mindestens ein aktueller `verified-fact`-Block, Konfidenz low wegen veralteter Doku korrekt - checks: Register-Skript.
- F-021 (SOLUTIONS-F11), F-022 (SOLUTIONS-F12), F-023 (SOLUTIONS-F13), F-025 (SOLUTIONS-F15): revise - erfüllen das Minimum von [fact] nicht (evidence-policy §2: ein `verified-fact` mit Konfidenz ≥ medium und `status: current`; alle Belege sind `stale`). Tag auf [inference] low („laut undatierter Hersteller-Doku, abgerufen 2026-12-13“) oder nach FU-01 mit datierter Quelle erneut als [fact]. In der Tabelle Prior art die Spalte „As of“ für Linear, Slack, Notion, Warp nicht mit dem Abrufdatum 2026-12-13 füllen, sondern „Doku ohne Datum“ (Linear: 2024-12-18) - checks: Outdated information; Register-Skript.
- F-027 (MARKET-F02, SOLUTIONS-F19/F21): approve - medium hält über aktuelle VS-Code-, Zed-Blog-, Claude-Blog- und Devin-Belege - checks: Register.
- F-028 (SOLUTIONS-F18, MARKET-F04): approve - checks: Register; „kein gelesenes Produkt entfernt den Dateibaum“ ist auf die gelesenen Quellen begrenzt formuliert.
- F-029 (VALUE-F19): approve - checks: Register.
- F-030 (MARKET-F01): revise - zitiert für drei der fünf Anbieter nur `stale`-Blöcke (E-062, E-065, E-072, dazu die Duplikate E-067, E-070); nach §3 trägt die Folgerung so höchstens low. Zitate auf die aktuellen Blöcke umstellen (VS Code E-063, Cursor E-035, Zed E-038, Claude E-041, Antigravity E-025/E-073), dann bleibt medium; sonst low - checks: Outdated information; Register-Skript.
- F-031 (MARKET-F03): approve - Zitat und Datum 2026-07-01 wörtlich bestätigt - checks: v1_127 neu geöffnet.
- F-032 (MARKET-F05): approve - Zitat, Autor (Maintainer) und Datum 2026-04-22 bestätigt - checks: Diskussion #42381 neu geöffnet.
- F-033 (MARKET-F07, UX-F23): approve - `planned` richtig für den Inbox-Modus - checks: R07.
- F-034 (MARKET-F08), F-035 (MARKET-F09): approve - checks: Register (aktuell, high).
- F-037 (MARKET-F17): approve - 14,1 %/9 % sind alle Befragten, 14,9 %/9,2 % in F-039 die Profis (E-088); kein Widerspruch, im Satz „aller Befragten“ ergänzen - checks: E-088 im Register.
- F-038 (MARKET-F18): approve - checks: keine.
- F-041 (PRODUCT-FIT-F01): approve - Zitate in PRODUCT.md Z. 67, 71–73 bestätigt - checks: PRODUCT.md.
- F-042 (PRODUCT-FIT-F02, VALUE-F14): approve - checks: PRODUCT.md, SidebarViews.vue.
- F-043 (PRODUCT-FIT-F03): approve - checks: Katalog (REVIEW-E03).
- F-044 (PRODUCT-FIT-F06, UX-F01): approve - drei Reiter auf main, vier auf dem Branch, TitleAttention.vue nicht auf main, Release-Stand richtig `implemented-unreleased`/`in-development` - checks: app.ts HEAD/main, `git ls-tree main`; R07 sauber.
- F-045 (PRODUCT-FIT-F07), F-049 (PRODUCT-FIT-F18), F-103 (PRODUCT-FIT-F17): approve - checks: app-rahmen/31 über E-010; breaking-changes.md.
- F-046 (PRODUCT-FIT-F10, VALUE-F09): approve - 42 Commits, Verteilung 2/15/11/7/7, erster Commit 2026-12-09 nachgezählt - checks: git log. Recency: das Wachstum einer Woche wird in F-113/F-114 richtig begrenzt.
- F-048 (PRODUCT-FIT-F14): approve - checks: Register.
- F-050 (PRODUCT-FIT-F16, FEASIBILITY-F03), F-051 (FEASIBILITY-F02), F-055 (FEASIBILITY-F01), F-056 (FEASIBILITY-F05): approve - `SIDEBAR_TABS`, `go-explorer`/`go-sessions`/`go-features`/`go-nextNeedsYou` am Code bestätigt - checks: app.ts, app-menu-commands.ts.
- F-052 (FEASIBILITY-F06), F-057 (FEASIBILITY-F07), F-104 (FEASIBILITY-F10), F-106 (FEASIBILITY-F19): approve - Größen nur als Vergleichsstücke, Gesamtgröße richtig `unknown` - checks: Unfounded effort (nicht getroffen).
- F-054 (RISK-F15): revise - Tag [fact] auf [observation] für die Abhängigkeitsliste (E-192 ist `research-observation`), der zweite Satz („könnte eine Komponentenbibliothek nahelegen“) als [hypothesis] - checks: Register-Skript.
- F-061 (FEASIBILITY-F17): revise - Spike 1 hat nur eine Erfolgsbedingung: „unter 100 ms je Aktion bis mindestens 200 Sessions“ ohne Quelle für die Schwelle und ohne Fehlschlag- und Unklar-Bedingung. Quelle der Schwelle nennen oder als Entscheidung des Produktverantwortlichen kennzeichnen, und Fehlschlag (z. B. über der Schwelle schon bei 200) sowie Unklar (Streuung zwischen Läufen größer als der Abstand zur Schwelle) ergänzen - checks: Experiment design validity, Unfounded effort/value claims.
- F-062 (PROBLEM-F03, UX-F05): approve - NN/g-Zitat wörtlich bestätigt; als eigene Übertragung und ohne Nutzerbeleg gekennzeichnet - checks: NN/g neu geöffnet.
- F-063 (UX-F02): revise - Tag [fact] auf [observation]: aus dem Code abgeleitete Schrittzählung, alle Belege sind `research-observation` (Duplikate der Code-Blöcke); alternativ die Original-Blöcke E-001, E-002, E-005, E-126 zitieren und die Zählung als [observation] stehen lassen - checks: Register-Skript.
- F-064 (UX-F03, RISK-F07): approve - `tabOf` liefert `'explorer'`, Ortszeilen im `v-show`-Panel - checks: sidebar.ts Z. 94, SidePanel.vue.
- F-065 (UX-F04): revise - inhaltlich bestätigt (keine `go-*`- oder Fensterbefehle für Inbox, Workflows, Worktrees, Studio in app-menu-commands.ts und commands.ts), aber als Abwesenheitsaussage [observation] mit den geprüften Stellen statt [fact] - checks: app-menu-commands.ts, commands.ts.
- F-066 (UX-F06), F-068 (UX-F09), F-069–F-072 (UX-F10–F13), F-073 (UX-F14), F-075 (UX-F16), F-076 (UX-F17), F-079 (UX-F23), F-080 (UX-F25): approve - Für und Wider je Variante benannt, Gegenkandidat mit kleiner Änderung mitgebaut; Solution-first damit vermieden - checks: Solution-first framing.
- F-067 (PROBLEM-F11, PRODUCT-FIT-F15, UX-F07): revise - der letzte Satz („Der Inhalt der linken Leiste wird dort also nicht gleichzeitig mit der Arbeit gebraucht“) ist eine Folgerung aus einer Entwurfsentscheidung des Produktverantwortlichen (Spec N6, Ticket 16), kein Beleg eines Bedarfs; als [inference] abtrennen, Rest bleibt [observation] high - checks: Stakeholder-Aussage als Problem-/Bedarfsbeleg (§4a).
- F-074 (PRODUCT-FIT-F05, UX-F15): approve - Katalogwerte bestätigt (REVIEW-E03) - checks: Katalog.
- F-077 (UX-F18), F-078 (UX-F21): revise nur F-078 - zitiert ausschließlich `research-observation`-Blöcke, Tag [observation]; F-077 approve.
- F-081 (SOLUTIONS-F17): revise - drei der fünf Vorbilder (Slack E-049, Notion E-052, Linear E-046) ruhen nur auf `stale`-Blöcken; nach §3 ist die Folgerung höchstens low, solange FU-01 keine datierte Quelle liefert. Mit VS Code und JetBrains (aktuell) bleibt sie als Muster plausibel - checks: Outdated information, Overgeneralization („fast alle untersuchten“ = fünf).
- F-082 (SOLUTIONS-F20), F-083 (SOLUTIONS-F22): revise - auf low senken (bis auf JetBrains nur `stale`-Belege bzw. ein Produktbild); F-083 trägt A-07 und Punkt (4) von F-138, beide erben das low - checks: Outdated information, Marketing claims (Codex-Produktbild).
- F-085 (SOLUTIONS-F24), F-084 (SOLUTIONS-F23): approve - checks: Register.
- F-086 (SOLUTIONS-F27): revise - „Notion hat seine Seitenleiste gerade auf Tabs umgestellt“ ist nicht belegt (E-053 ohne Datum, `limitations`: „seit wann es Tabs gibt, unbekannt“); „gerade“ streichen, confidence low (E-049, E-053 `stale`) - checks: Recency.
- F-088 (SOLUTIONS-F25, MARKET-F06, RISK-F02): approve - mehrere unabhängige Herkünfte, Slack 2023 und Cursor 0.48 sind als historische Ereignisse datiert - checks: E-059, E-060, E-196 über Register.
- F-089 (RISK-F01), F-091 (FEASIBILITY-F04, RISK-F04), F-092 (RISK-F05, FEASIBILITY-F13), F-093 (RISK-F06, FEASIBILITY-F14, VALUE-F13): approve - `salvage`, fehlendes Lesen von `version`, „Ein Schlüssel wird nicht umbenannt“ bestätigt - checks: settings.ts, src/main/settings/, Fixture, breaking-changes.md.
- F-090 (RISK-F03): revise - Tag [fact] auf [inference] (medium): „trifft heute vor allem die Gewohnheiten des Besitzers“ ist eine Folgerung aus PRODUCT.md Z. 67 und fehlenden Release-Tags - checks: Register.
- F-094 (RISK-F08), F-095 (RISK-F09), F-097 (RISK-F11): approve - inbox-attention.ts zählt `needs-you`, TitleAttention.vue nur auf dem Branch - checks: inbox-attention.ts, git ls-tree.
- F-096 (RISK-F10): approve - als [hypothesis] richtig; Prüfung offen (FU-02).
- F-100 (MARKET-F14/F15, RISK-F16), F-101 (MARKET-F13): approve - checks: keine (low bzw. Richtlinientext).
- F-102 (PRODUCT-FIT-F04): approve - DESIGN.md Z. 151 ohne Ausnahme, `row-status` nur auf dem Branch - checks: DESIGN.md, SessionTreeRow.vue HEAD/main.
- F-108 (UX-F08), F-109 (UX-F19): approve - checks: keine weiteren.
- F-112 (VALUE-F10): approve - checks: Register.
- F-113 (VALUE-F11): revise - Die Bedingung „Ist die Begleitfläche die rechte Seitenleiste oder eine Fläche neben dem Chat“ ist im Repository beantwortet: neben dem Chat im Feld (REVIEW-F01, REVIEW-E01; steht schon in E-113 `observed`). Satz entsprechend schließen, confidence medium; die Widerspruchszeile F-113 gegen F-123 als aufgelöst führen, A-26 als widerlegt umformulieren und die offene Frage „Was meint Begleitfläche“ aus Open questions streichen (der Teil „welche künftigen Bereiche landen links“ bleibt) - checks: E-113, Spec Z. 27, Ticket 35.
- F-115–F-120 (VALUE-F03–F06, VALUE-F12, VALUE-F16): approve - Schwellen bewusst offen („threshold: open decision“), Quellenlage und Grenzen (fünf Nutzer, 50 Antworten) genannt - checks: Experiment design validity (nicht getroffen).
- F-121 (PROBLEM-F01, PRODUCT-FIT-F11, VALUE-F08): approve - Abwesenheitsaussage mit genau benannten Prüfstellen (E-013) und PRODUCT.md Z. 67 - checks: PRODUCT.md, E-013.
- F-122 (PROBLEM-F15): revise - die Abnahme „alles wie gewünscht“ des Produktverantwortlichen (E-010) ist eine Stakeholder-Aussage und zählt nach §4a weder für noch gegen das Problem; aus der Begründung und den Zitaten nehmen oder ausdrücklich als nicht mitgezählt markieren. Ohne E-010 bleibt medium (E-016, E-018, E-022, E-020, E-019, E-029) - checks: Stakeholder statements.
- F-123 (PRODUCT-FIT-F08): approve - „neben dem Chat im Feld“ stimmt (REVIEW-E01) - checks: Spec.
- F-124 (UX-F20, PRODUCT-FIT-F19, RISK-F19), F-125 (FEASIBILITY-F08), F-127 (UX-F22): approve - checks: keine.
- F-126 (FEASIBILITY-F18): revise - Ortsnamen auf die sichtbaren Wörter korrigieren („Workspace, Alle Sessions, Feature Backlog, Workflows, Inbox“ statt „Arbeitsbereich, …, Features“, REVIEW-F03); ebenso `observed` von E-002 und E-003 und die Capability-Tabelle im Produktkontext - checks: Katalog, SidebarViews.vue.
- F-129 (PROBLEM-F12): approve - checks: Register.
- F-133 (MARKET-F10), F-134 (MARKET-F11), F-135 (MARKET-F12): approve - checks: Register.
- F-136 (PRODUCT-FIT-F12): revise - Tag [observation] statt [fact] (nur `research-observation`-Blöcke) - checks: Register-Skript.
- F-138 (SOLUTIONS-F28): revise - Doppelzitat „F-027, F-027“ bereinigen; Punkt (4) ruht auf F-083 und Punkt (1) auf F-081, die auf low fallen, daher confidence low - checks: Duplicate evidence (Zitierfehler), Outdated information.
- F-139 (VALUE-F01), F-140 (VALUE-F02), F-141 (VALUE-F07): approve - checks: E-206, E-207 im Register.
- not significant: F-005, F-006, F-007, F-011, F-013, F-014, F-017, F-020, F-026, F-036, F-039, F-040, F-047, F-053, F-058, F-059, F-060, F-087, F-098, F-099, F-105, F-107, F-110, F-111, F-114, F-128, F-130, F-131, F-132, F-137

### R01 Bias-Prüfung (Ergebnis)
- Confirmation: nicht getroffen; Gegenbelege gesucht und als F-122, F-133, F-086, A-10, A-11 geführt.
- Solution-first framing: nicht getroffen; Problem, Gelegenheit und Lösung getrennt, Gegenkandidat (F-073, F-126 a) und „genügen Sortieren und Filtern“ (A-10). Schwache Neigung in F-138 (Dateien nach rechts) trotz F-006/F-066 ohne Bedarfsbeleg; durch das low in F-138 begrenzt.
- Recency: getroffen in F-086 („gerade“); F-046 (eine Woche Wachstum) ist durch F-113/F-114 eingeordnet.
- Selection: Problemquellen nur englischsprachige Foren und GitHub-Issues von Multi-Repo-Nutzern; im Dossier über F-122 und A-11 benannt.
- Survivorship: nur Nutzer, die klagen, und Produkte, die umgebaut haben; Nutzer, die zufrieden blieben oder abwanderten, fehlen. Durch F-121/F-130 als Grenze benannt, kein eigener Befund nötig.
- Marketing claims: getroffen in F-015 (Suchtreffer, fremd gehostete Doku) und F-082 (Codex-Produktbild als Muster gezählt).
- Duplicate evidence: Register sauber (alle Wiederholungen mit `duplicate_of`); nur Zitierfehler in F-138.
- Outdated information: getroffen in F-021–F-023, F-025, F-030, F-081–F-083.
- Overgeneralization: F-081 („fast alle“) bei fünf Produkten vertretbar, nach Kappung low.
- Unfounded effort or value claims: F-061 (Schwelle ohne Quelle); Aufwand sonst korrekt `unknown`.
- Experiment design validity: F-061 ohne Fehlschlag- und Unklar-Bedingung; die geplanten Tests (F-116–F-118) brauchen Teilnehmende von außen (A-25, evidence none). Kein Experiment ist schon entworfen; in Schritt 11 auf PO-rekrutierte Stichprobe und Vorliebe statt Gebrauch achten (Kappung medium).

### R04 Widersprüche
- F-002 gegen F-122/F-121: offen, im Dossier mit vier konkurrierenden Erklärungen und unterscheidenden Belegen geführt - ausreichend.
- A-02 (F-064, F-032 gegen F-006, F-066, F-086): aufgelöst durch Teilung in A-02/A-27 - ausreichend.
- „Zu viele Reiter“ gegen F-133: aufgelöst - ausreichend.
- A-05 (F-050/F-051 gegen F-091/F-099): erklärt durch zwei Lesarten, Spike 2 entscheidet - ausreichend.
- F-102 gegen F-109 (e): aufgelöst nach Quellenrang, am Code bestätigt.
- F-046 gegen F-106 (Zählweise): aufgelöst; meine Nachzählung bestätigt 42 Commits.
- F-113 gegen F-123 (Ort der Begleitfläche): im Dossier offen, aber aus dem Repository auflösbar (REVIEW-F01) - revise.
- Rahmung und E-002/E-003 („Arbeitsbereich“, „Features“) gegen Katalog: im Dossier nur für die Rahmung erklärt; E-002, E-003, Produktkontext und F-126 tragen den Fehler weiter - revise (REVIEW-F03).
- F-037 gegen F-039 (Prozentwerte): kein Widerspruch, unterschiedliche Grundgesamtheit.

### R05 Riskanteste Annahmen
- A-01, A-02, A-03 (high, none) und A-14, A-22, A-23, A-25 (high, none) sind im Dossier benannt; Tests: A-03 über Spike 1 und Stressdaten, A-01/A-02/A-14 über Beobachtung und Zählung (Open questions), A-23 über Code-Lesung (FU-02). Für A-22 (Kürzel so häufig genutzt, dass ihre Bedeutung bleiben muss) fehlt ein Test; Vorschlag: in die lokale Zählung (Open questions, A-14) mit aufnehmen.
- Fehlende riskante Annahme: Der Produktverantwortliche ist einziger Nutzer, Auftraggeber und Prüfer; ohne Teilnehmende von außen bewertet jeder Clickdummy-Test seine Vorliebe (Assumptions spotted, new). Teilweise in A-25 enthalten, sollte im Experimententwurf als Kappung stehen.

### R06 Abdeckung
- Keine Perspektive ist ausgefallen; alle acht Staging-Dateien `complete`.
- `[unknown]` blieben: Häufigkeit und Schwelle (F-003, F-130), gleichzeitiger Bedarf (F-006), Teams vs. Einzelne (F-040), Verdichtung der Vorbilder (F-087), Leistungsgrenze (F-105), JetBrains/VS-Code-Gegenreaktionen (F-110, F-111), Wert ohne Umbau (F-114).
- Die laufende App wurde von keiner Perspektive gestartet; alle Aussagen zum Aussehen (gekürzte Reiter) stammen aus Code und einem Agenten-Review mit Screenshots.
- Das Dossier nennt diese Grenzen dort, wo es schließt (Users and problem, Value, Open questions); der Abschnitt `## Limitations` ist noch „In Arbeit“ und muss sie vor der Veröffentlichung bündeln.

### R07 Released vs planned
- Eigenes Produkt: korrekt (`implemented-unreleased` auf main ohne Release-Tag, `in-development` für Studio, Workflows, TitleAttention, `row-status`).
- Andere Produkte: Claude Projects `planned`, VS Code Inbox-Modus `partially-available`, Antigravity-Inbox `planned` korrekt. Fehler: Cursor-Projects als Teil von `available` (F-015, REVIEW-F02); Linear, Slack, Notion, Warp als `available` „Stand 2026-12-13“ auf undatierter Doku (F-021–F-023, F-025).

## Follow-up requests
- FU-01: target solutions - about F-021, F-022, F-023, F-025, F-081, F-083 - Welche datierten First-Party-Quellen der letzten 365 Tage (Changelog, Release Notes; z. B. Linear-Changelog 2026-04-30 zum „More“-Menü der Seitenleiste) belegen die Seitenleisten-Struktur und das „More“-Muster von Linear, Slack, Notion und Warp? - why: hebt F-081/F-083 und damit A-07 und F-138 von low zurück auf medium; nicht blockierend, ohne Antwort gelten die Revisionen auf low.
- FU-02: target feasibility - about F-096, A-23 - Wo im Code liegt die Absicherung „never two processes writing into the same session“, und laufen alle Startpunkte der Seitenleiste (Plus bei Alle Sessions, Feature Backlog, Workflows; Ziehen auf Feature/Ticket; `newTicketSession`, `newFeatureSession`) durch sie? - why: ändert den Evidenzstand von A-23 (high, none) und damit eine Anforderung an Stories; vom Lead aus dem Repository beantwortbar, nicht blockierend für den Clickdummy.

## Approval
- approval: approved
- Kein Verdikt `needs-follow-up`; alle `revise` lassen sich ohne neue Recherche anwenden (Tags, Konfidenzen, Zitate, Wortkorrekturen, Begleitfläche aus E-113/REVIEW-E01). FU-01 und FU-02 sind optional und ändern die Freigabe nicht.
- Bedingung für die Veröffentlichung, keine Blockade: `## Limitations` mit den R06-Grenzen füllen (kein Nutzerbeleg außer dem Produktverantwortlichen, laufende App nicht inspiziert, Vorbilder teils nur über undatierte Doku belegt).
