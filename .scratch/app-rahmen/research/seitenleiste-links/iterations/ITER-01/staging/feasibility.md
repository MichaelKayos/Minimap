---
id: STG-ITER-01-feasibility
type: staging
title: "Staging ITER-01: feasibility"
status: complete
agent: feasibility
iteration: ITER-01
attempt: 1
tags: []
---

# Staging ITER-01: feasibility

## Scope covered

- Questions: Q-feasibility-01, Q-feasibility-02, Q-feasibility-03, S02, S03, S04, S05, S06, S08 (S01 und S07 über Q-feasibility-01 und Q-feasibility-02 abgedeckt)
- Queries:
  - Q-feasibility-01 | repo b7a743e1b | grep -rlnE "SidebarTab|sidebarTabs|go-sessions|go-explorer|SidebarViews|use-sidebar-actions|useSidebarActions|SidePanel|revealIn|sidebarDrawer|drawer" src tests (breites Muster, nicht als Zählbasis verwendet) | 2026-12-13 | read 60, relevant 20 | saturated
  - Q-feasibility-01 | repo b7a743e1b | grep -rnE "showSidebarTab|setTab\(|tabOf\(|SidebarTab\b" src/renderer src/shared | 2026-12-13 | read 10, relevant 10 | answered
  - Q-feasibility-01 | repo b7a743e1b | grep -rnE "sidebarTabs|SIDEBAR_TABS|go-sessions|go-explorer|sidebarCollapsed|sidebar-toggle" src/main src/preload src/shared | 2026-12-13 | read 12, relevant 12 | answered
  - Q-feasibility-01 | repo b7a743e1b | SidePanel.vue, SidebarViews.vue (Kopf), stores/sidebar.ts, composables/use-sidebar-drawer.ts, use-go-commands.ts, use-sidebar-actions.ts, frame/go-commands.ts, stores/explorer.ts | 2026-12-13 | read 8, relevant 8 | answered
  - Q-feasibility-01 | repo b7a743e1b | grep -rlE "sidebarTab\('(explorer|sessions|worktrees|studio)'\)|[^a-zA-Z]tab\('(explorer|sessions|worktrees|studio)'\)|#sidebar-tab|#sidebar-panel|viewRow\(|nav\.views|#environment-explorer|focusInPanel|Mod\+Shift\+[ES]'|Control\+Shift\+[ES]" tests/e2e; dazu tests/e2e/fake/support/session-tree.mjs Z. 18–32 | 2026-12-13 | read 24, relevant 24 | answered
  - Q-feasibility-01 | repo b7a743e1b | grep -rlE "SidePanel|SidebarViews|sidebar-tab|sidebar-panel|useSidebarStore|setTab|tabOf" tests/unit | 2026-12-13 | read 14, relevant 14 | answered
  - Q-feasibility-01 | repo b7a743e1b | Gegenprobe: grep "sidebarTabs" in src/main nach eigenem Hauptprozess-Code für den Reiter (keiner, nur über src/shared/settings.ts) | 2026-12-13 | read 1, relevant 1 | answered
  - Q-feasibility-02 | repo b7a743e1b | src/shared/settings.ts (salvage, readSettings), docs/breaking-changes.md, fixtures/app-settings/settings-2026-12.json, tests/unit/main/settings/settings.test.ts | 2026-12-13 | read 4, relevant 4 | answered
  - Q-feasibility-02 | repo b7a743e1b | grep -nE "version|migrat" src/main/settings/settings.ts; grep -rnE "\bversion\b" src/main/settings src/shared/settings.ts src/main/host/app-files.ts | 2026-12-13 | read 3, relevant 1 | answered
  - Q-feasibility-02 | git | git log --oneline --follow -- src/renderer/src/components/frame/SidePanel.vue; git log --oneline -- src/renderer/src/components/frame/SidebarViews.vue | 2026-12-13 | read 60, relevant 11 | answered
  - Q-feasibility-02 | git | git show --shortstat --format= <commit> -- src tests (und -- tests/e2e) für e557e9b15 03dcd0b52 c6efd9960 1c3c27e8a 30a4e1a61 0dd16c364 9c18bc147 cb42120ce b35945fc5 | 2026-12-13 | read 9, relevant 9 | answered
  - Q-feasibility-02 | repo b7a743e1b | src/shared/recent-items.ts, src/renderer/src/search/sources/actions.ts Z. 85–102, search/sources/recent.ts (gemerkte Befehls-IDs) | 2026-12-13 | read 3, relevant 2 | answered
  - Q-feasibility-02 | skill | grep -rniE "size.*(xs|enum)|xs:|`xs`" .claude/skills/feature-discovery-research (Schwellen der Größen) | 2026-12-13 | read 6, relevant 0 | no result
  - Q-feasibility-03 | repo b7a743e1b | grep -rniE "virtual|vue-virtual|tanstack|content-visibility|IntersectionObserver|windowing" src/renderer/src; grep virtual package.json | 2026-12-13 | read 4, relevant 0 | answered
  - Q-feasibility-03 | repo b7a743e1b | src/renderer/src/explorer/explorer-view.ts, components/explorer/FileExplorer.vue | 2026-12-13 | read 2, relevant 2 | answered
  - Q-feasibility-03 | repo b7a743e1b | components/sessions/SessionTree.vue, sessions/session-tree.ts, grep v-for in WorktreeList.vue und StudioPanel.vue | 2026-12-13 | read 4, relevant 4 | answered
  - Q-feasibility-03 | repo b7a743e1b | ls tests/e2e/messen; grep measureAfterPaint('minimap. in src/renderer | 2026-12-13 | read 4, relevant 2 | answered
  - Q-feasibility-03 | repo b7a743e1b | Gegenprobe: grep -rniE "Fenstertechnik|virtualis|nur das Sichtbare" .scratch docs | 2026-12-13 | read 4, relevant 3 | answered
  - S02 | repo b7a743e1b | docs/architecture.md (Schichten, Was wohin gehört, Richtung → Werkzeug) | 2026-12-13 | read 1, relevant 1 | answered
  - S02 | git | git show main:src/shared/contract/app.ts; git show main:src/renderer/src/explorer/explorer-view.ts; git tag (Release-Status) | 2026-12-13 | read 3, relevant 3 | answered
  - S03 | repo b7a743e1b | Abgleich der Befunde zu Q-feasibility-01 bis -03 mit AGENTS.md (max-lines) und docs/architecture.md (Bereich frame, Einstellungen) | 2026-12-13 | read 2, relevant 2 | answered
  - S04 | repo b7a743e1b | AGENTS.md (max-lines), wc -l SidePanel.vue SidebarViews.vue SessionTree.vue FileExplorer.vue EnvironmentView.vue | 2026-12-13 | read 2, relevant 2 | answered
  - S04 | repo b7a743e1b | Gegenprobe Doku gegen Code: docs/user-flows.md §16a und Tastentabelle | 2026-12-13 | read 1, relevant 1 | answered
  - S05 | repo b7a743e1b | grep virtual package.json; docs/architecture.md (erlaubte Bibliotheken, Richtung → Werkzeug) | 2026-12-13 | read 2, relevant 2 | answered
  - S06 | repo b7a743e1b | tests/e2e/messen/inbox/agent-inbox-last.e2e.mjs (Aufbau eines Messlaufs) als Vorlage für einen Spike | 2026-12-13 | read 1, relevant 1 | answered
  - S08 | repo b7a743e1b | docs/architecture.md Z. 68 (App-Suche mit Quellen), SidebarViews.vue, Vergleichscommits 0dd16c364 und 30a4e1a61 | 2026-12-13 | read 3, relevant 3 | answered
- Sources read: Repository-Dateien (Quellcode, Tests, Fixtures, docs/architecture.md, docs/breaking-changes.md, docs/user-flows.md, AGENTS.md, .scratch/architecture/specs/fundament.md und politur.md), Git-Historie seit 2026-11-28, Skill-Referenzen (research-record.md §4/§4a/§7, evidence-policy.md, templates/staging.md, scoping-and-stories.md).
- Negative results: keine Virtualisierungsbibliothek in package.json und keine Fenstertechnik im Session-Baum, in WorktreeList oder StudioPanel; keine Messung für Session-Baum oder Explorer unter tests/e2e/messen und keine `measureAfterPaint`-Marke dafür; kein Lesen des Feldes `version` der Einstellungsdatei in src/main/settings/ oder src/shared/settings.ts; keine Schwellen für die Größen `xs`–`xl` in den Skill-Referenzen; keine Release-Tags im Repository; keine veröffentlichten Berichte vergleichbarer Umbauten gesucht (Repository-Basis reicht für Q-feasibility-02).
- Stop: answered, ca. 44 Suchen, ca. 50 Quellen gelesen, ca. 40 Minuten.

## Findings

### FEASIBILITY-F01 Der Reiter-Typ ist ein gemeinsamer Vertrag mit acht Verbrauchern
- kind: feasibility
- statement: [observation] Die Reiter sind als `SIDEBAR_TABS = ['explorer', 'sessions', 'worktrees', 'studio']` in `src/shared/contract/app.ts` definiert; der Typ `SidebarTab` wird gelesen von `SidePanel.vue` (Liste `TABS`, Fokus, Pfeiltasten, „Alle zuklappen“, `reveal`), `stores/sidebar.ts` (`tabOf`/`setTab`, Vorgabe `explorer`), `composables/use-sidebar-drawer.ts` (`showSidebarTab` über `panel.show(tab, true)`), `composables/use-go-commands.ts` und `frame/go-commands.ts` (Plan `{ do: 'sidebarTab'; tab: 'explorer' | 'sessions' }`), `stores/explorer.ts` (`showEntry` setzt `explorer`), `stores/studio.ts` (setzt `studio`) und `src/shared/settings.ts` (Schema `sidebarTabs`). Das Aufdecken einer Session (`reveal`) wirkt nur, wenn der Reiter `sessions` offen ist.
- evidence: FEASIBILITY-E01, FEASIBILITY-E02, FEASIBILITY-E03, FEASIBILITY-E04, FEASIBILITY-E05, FEASIBILITY-E06, FEASIBILITY-E07
- confidence: high
- notes: answers: Q-feasibility-01, S01; assumption: A-05 neutral; Zählbasis ist der enge grep auf showSidebarTab|setTab|tabOf|SidebarTab, nicht der erste breite grep (60 Dateien, durch `drawer`/`SidePanel` aufgebläht).

### FEASIBILITY-F02 Kürzel und Menübefehle hängen am gemeinsamen Befehls-Register
- kind: dependency
- statement: [observation] `go-explorer` (Mod+Shift+E) und `go-sessions` (Mod+Shift+S) stehen im Befehls-Register `src/shared/app-menu-commands.ts` mit `menu: 'view'`; daraus baut der Hauptprozess das native Menü, ein Haupt-Test listet die IDs (`tests/unit/main/menu/app-menu-items.test.ts`), die Aktionen-Suche zeigt `go-explorer` mit Symbol, Tooltip und `aria-keyshortcuts` der Reiter lesen die Tasten aus demselben Register, und `15-tastatur.e2e.mjs` prüft den Titel `Work (Mod+Shift+S)`. `sidebar-toggle` hält der Hauptprozess mit `sidebarCollapsed` synchron (`src/main/menu/menu.ts`).
- evidence: FEASIBILITY-E08, FEASIBILITY-E09, FEASIBILITY-E13, FEASIBILITY-E02
- confidence: high
- notes: answers: Q-feasibility-01; assumption: A-05 contradicts; related: FEASIBILITY-F03

### FEASIBILITY-F03 „Nur Oberfläche“ gilt für die Dateien, nicht für das Verhalten des Hauptprozesses
- kind: feasibility
- statement: [inference] Eine neue Struktur braucht voraussichtlich keine Änderung an Dateien unter `src/main/`, solange Einstellungs-Schlüssel und Menü-IDs bleiben; ändern sich aber `SIDEBAR_TABS` oder die `go-*`-Befehle, ändert sich über `src/shared/` auch das Verhalten des Hauptprozesses: er prüft `settings.json` mit dem Schema aus `src/shared/settings.ts` und baut das native Menü aus `app-menu-commands.ts`; dazu kommen Haupt-Tests (`app-menu-items.test.ts`, `settings.test.ts`) und der Katalog (`i18n`). A-05 hält also als „keine Prozessgrenze, kein neuer Vertragskanal“, nicht als „nur `src/renderer/`“. Der Vorgänger `user-interface/07` (c6efd9960) brauchte für den Umzug der Reiter in die App-Daten noch eine eigene Datei `src/main/sidebar-tabs.ts` und eine IPC-Route; heute leistet das der allgemeine Einstellungs-Mechanismus.
- evidence: FEASIBILITY-E01, FEASIBILITY-E10, FEASIBILITY-E08, FEASIBILITY-E09, FEASIBILITY-E12, FEASIBILITY-E18
- confidence: medium
- notes: answers: Q-feasibility-01, Q-feasibility-02, S02; assumption: A-05 contradicts; related: FEASIBILITY-F04; Teilaspekt Migration und schrittweiser Umbau trägt (FEASIBILITY-F04, FEASIBILITY-F05, FEASIBILITY-F08)

### FEASIBILITY-F04 Migration gespeicherter Reiter: kein Versionsschritt, ungültige Einträge fallen still auf `explorer`
- kind: risk
- statement: [observation] `readSettings` liest je Schlüssel nach Schema und rettet in Objekten je Ordner nur die gültigen Einträge (`salvage`); ein Ordner mit einem Reiterwert, der aus `SIDEBAR_TABS` verschwindet, fällt auf die Vorgabe `explorer` zurück, ohne Absturz und ohne dass `invalid` den Schlüssel nennt. Die Fixture trägt `"version": 1`, aber weder `src/main/settings/` noch `src/shared/settings.ts` lesen dieses Feld; einen Migrationsschritt nach Version gibt es dort nicht. `docs/breaking-changes.md` legt fest: „Ein Schlüssel wird nicht umbenannt“, und die Datei `fixtures/app-settings/settings-2026-12.json` (mit `sidebarTabs`) „muss lesbar bleiben“.
- evidence: FEASIBILITY-E10, FEASIBILITY-E11, FEASIBILITY-E12, FEASIBILITY-E32
- confidence: high
- notes: answers: Q-feasibility-02, S04; assumption: A-05 neutral; related: FEASIBILITY-F20; Migration ist billig, aber verlustbehaftet; Ein neues Modell (z. B. feste Orte plus Inhaltsbereich) kann die alten Werte entweder additiv weiterlesen (Picklist erweitern, alte Werte abbilden) oder bewusst verwerfen; Umbenennen des Schlüssels ist nach breaking-changes.md ausgeschlossen, ein neuer Name wäre eine neue Einstellung.

### FEASIBILITY-F05 Inhalte und Aktionen sind schon von der Anordnung getrennt
- kind: feasibility
- statement: [observation] `SidePanel.vue` setzt nur zusammen: `FileExplorer`, `SessionTree` (mit `SidebarViews` im Slot `above-tree`), `WorktreeList` und `StudioPanel` hängen je in einem `role="tabpanel"` mit `v-show`; was Baum und Explorer auslösen, führt `useSidebarActions()` aus (open, openBeside, openTicket, newTicketSession, newFeatureSession, newSession, openWorktree, features), und `SidebarViews.vue` liest nur Stores (Sessions, Inbox, Workflow-Läufe, Board, Workspace-Umschalter) und ruft dieselben Aktionen. Eine neue Anordnung kann diese Bausteine weiterverwenden; neu gebaut werden müssten vor allem `SidePanel.vue` (317 Zeilen), die Kopfzeile mit dem Umschalter und der Speicher je Ordner.
- evidence: FEASIBILITY-E02, FEASIBILITY-E14, FEASIBILITY-E15
- confidence: high
- notes: answers: Q-feasibility-01, Q-feasibility-02, S01; assumption: A-05 supports; related: FEASIBILITY-F08

### FEASIBILITY-F06 Tests hängen an wenigen DOM-Verträgen, gebündelt in Hilfsdateien
- kind: dependency
- statement: [observation] 24 Dateien unter `tests/e2e/` (davon 3 Hilfsdateien) greifen auf die Seitenleiste zu, über die DOM-Verträge `#sidebar-tab-<reiter>`, `#sidebar-panel-<reiter>`, `#sidebar-panel-sessions nav.views` mit `button.view-row`, `aside#environment-explorer` und den Tooltip-Titel der Reiter; der Zugriff läuft meist über `sidebarTab()` (`support/shared.mjs`), `tab()`, `aside()`, `focusIn()` und `viewRow()` (`support/session-tree.mjs`). Häufigste Aufrufe: `sidebarTab('explorer')` 14-mal, `sidebarTab('sessions')` 12-mal, `tab('explorer')` 7-mal, `tab('sessions')` 6-mal. Dazu 14 Unit-Testdateien (u. a. `SidePanel.test.ts` 178 Zeilen, `stores/sidebar.test.ts` 242 Zeilen, fünf `EnvironmentView.*.test.ts`).
- evidence: FEASIBILITY-E16, FEASIBILITY-E17
- confidence: high
- notes: answers: Q-feasibility-01, Q-feasibility-02; Gezählt nur Treffer mit Reiternamen der Seitenleiste; `tab('messages')`, `tab('settings')`, `tab('jobs')`, `tab('agents')` gehören zu anderen Helfern und sind nicht mitgezählt.

### FEASIBILITY-F07 Aufwand: Teilstücke s bis m nach Vergleichsänderungen, das Ganze `unknown`
- kind: feasibility
- statement: [inference] Belegbare Größen je Teilstück aus der Historie (nur `-- src tests` gezählt): Speicher je Ordner verlegen (user-interface/07, c6efd9960: 11 Dateien, +223/−32) ⇒ s; einen Reiter ergänzen (worktree-management/09, 30a4e1a61: SidePanel +35 Zeilen, E2E 1 Datei +24/−1; design-studio/08, cb42120ce: SidePanel +31) ⇒ xs bis s für die Seitenleiste selbst; Reihenfolge der Reiter (0dd16c364: 2 Dateien, +20/−3) ⇒ xs; E2E-Anpassung nach Entfernen der Suchfelder der Seitenleiste (suche/07, b35945fc5: 4 E2E-Dateien +45/−42, insgesamt 56 Dateien +499/−1065) ⇒ s für die E2E-Hilfen; Umbau der Seitenleiste in einen eingeklappten Rahmen (app-rahmen/31, 03dcd0b52: 25 Dateien, +467/−204) und Entlastung von EnvironmentView (app-rahmen/51, 1c3c27e8a: 14 Dateien, +895/−711) ⇒ m. Die Einführung von Umschalter und Session-Baum (sessions/42, e557e9b15: 21 Dateien, +2342/−83) zeigt die Obergrenze, wenn Inhalte neu entstehen (l). Für den ganzen Umbau ist die Größe `unknown`, weil die Informationsarchitektur noch offen ist; nach dem Clickdummy wird sie über die Zuordnung der Teilstücke zu diesen Vergleichen schätzbar.
- evidence: FEASIBILITY-E18
- confidence: low
- notes: answers: Q-feasibility-02, S07; Die Historie umfasst nur 15 Tage (erster Commit 2026-11-28, 4064 Commits), daher sind Dauern als Basis schwach; Zeilen und Dateien sind die belastbarere Größe. Die Skill-Referenzen definieren keine Schwellen für `size` (grep ohne Treffer); die Zuordnung ist eigene, offen gelegte Regel relativ zur Historie dieses Repositorys (Zählung -- src tests): xs bis 2 Dateien und 50 geänderte Zeilen, s bis 15 Dateien und 300 Zeilen, m bis 30 Dateien und 2000 Zeilen, l darüber oder mit neu entstehenden Inhalten; die Etiketten sind relativ, die Rohzahlen sind die eigentliche Basis.

### FEASIBILITY-F08 Schrittweiser Umbau ist möglich
- kind: scope
- statement: [recommendation] Reihenfolge, die jeden Schritt mit grünen Tests abschließt: (1) Orte aus `SidebarViews.vue` aus dem Reiter „Work“ herauslösen und fest über den Inhaltsbereich stellen, ohne Speicher- oder Befehlsänderung (nur `SidePanel.vue`, `SidebarViews.vue`, E2E-Helfer `viewRow`); (2) die Reiterwerte additiv erweitern oder abbilden (Picklist in `SIDEBAR_TABS`, `tabOf` mit Abbildung alter Werte, Fixture bleibt lesbar); (3) Befehle `go-*` anpassen oder ergänzen, mit Katalog und Haupt-Test; (4) alte Reiterwerte erst entfernen, wenn die neue Struktur steht. Die E2E-Helfer `sidebarTab()`, `tab()`, `aside()`, `focusIn()`, `viewRow()` fangen die meisten DOM-Änderungen an einer Stelle ab.
- evidence: FEASIBILITY-E02, FEASIBILITY-E15, FEASIBILITY-E10, FEASIBILITY-E16, FEASIBILITY-E17
- confidence: medium
- notes: answers: Q-feasibility-02, S08; assumption: A-05 supports; related: FEASIBILITY-F04, FEASIBILITY-F06

### FEASIBILITY-F09 Der Explorer zeichnet nur den sichtbaren Ausschnitt
- kind: feasibility
- statement: [observation] Der Datei-Baum hat eine eigene Fenstertechnik: feste Zeilenhöhe `ROW_HEIGHT = 30`, `SPARE_ROWS = 10` über und unter dem Sichtbaren, `visible = store.rows.slice(first, first + renderedCount(height))` in `FileExplorer.vue`; gleich auf `main` (implemented-unreleased, Basis repo:src/renderer/src/explorer/explorer-view.ts@abb81a62a, Stand 2026-12-13).
- evidence: FEASIBILITY-E19, FEASIBILITY-E20, FEASIBILITY-E30
- confidence: high
- notes: answers: Q-feasibility-03; assumption: A-03 neutral; Bekannte Lücke: der virtualisierte Baum hat laut Foundation-Review kein `aria-setsize`/`aria-posinset` (nicht erneut geprüft).

### FEASIBILITY-F10 Session-Baum, Worktree-Liste und Studio rendern jede sichtbare Zeile
- kind: risk
- statement: [observation] `SessionTree.vue` rendert `<template v-for="row in rows">` mit allen Zeilen aus `visibleRows(nodes, { collapsed, openFolds })`; begrenzt wird nur durch Zuklappen und den Filter `shownSessions` (nicht archiviert; beendete nur 7 Tage, `RECENT_ENDED_MS`, oder mit laufenden Nachkommen). `WorktreeList.vue` und `StudioPanel.vue` rendern ihre Listen ebenfalls vollständig mit `v-for`. Alle vier Reiterinhalte bleiben über `v-show` gleichzeitig eingehängt, auch unsichtbar.
- evidence: FEASIBILITY-E21, FEASIBILITY-E22, FEASIBILITY-E23, FEASIBILITY-E02
- confidence: high
- notes: answers: Q-feasibility-03; assumption: A-03 neutral; related: FEASIBILITY-F12; Länge im Baum ist direkt DOM-Kosten, eine Grenze belegt das nicht.

### FEASIBILITY-F11 Das Projekt hat Virtualisierung von Listen bewusst auf „erst messen“ gestellt
- kind: feasibility
- statement: [observation] Die Fundament-Planung führt „Listen virtualisieren (Sessions, Leseansicht, Spalten des Boards)“ unter „Bewusst nicht Teil“ mit „erst messen“; die Politur-Planung wiederholt „Listen virtualisieren: weiter erst messen“.
- evidence: FEASIBILITY-E24, FEASIBILITY-E25
- confidence: medium
- notes: answers: Q-feasibility-03; assumption: A-03 neutral; Beide Pläne stammen aus demselben Projekt und zählen als eine Herkunft.

### FEASIBILITY-F12 Wo der Session-Baum langsam wird, ist nicht gemessen
- kind: risk
- statement: [unknown] Ab wie vielen Sessions, Features oder Shells der nicht virtualisierte Session-Baum spürbar langsam wird (Rendern, Umschalten, Tastatur), ist nicht bekannt.
- evidence: none
- confidence: unknown
- notes: answers: Q-feasibility-03; searched: tests/e2e/messen (nur eingabe-latenz und inbox), grep measureAfterPaint('minimap.* in src/renderer (nur search.results und sessions.switch), .scratch und docs nach Virtualisierung, 2026-12-13, no relevant result; assumption: A-03 neutral; Spike siehe FEASIBILITY-F17.

### FEASIBILITY-F13 Tastatur- und Fokusverträge hängen am „offenen Reiter“
- kind: risk
- statement: [observation] Mehrere Wege setzen genau einen offenen Reiter voraus: der Umschalter ist ein `role="tablist"` mit rovendem Tabindex und Pfeil-, Pos1- und Ende-Tasten; die Schublade fokussiert beim Öffnen „den Baum des offenen Reiters“ (`focusCurrent`); Mod+Shift+E/S öffnen einen Reiter mit Fokus im Baum; `/` öffnet die Suche nur im Reiter „Work“; `reveal` (Mod+Shift+A) wirkt nur bei offenem Reiter `sessions`; `explorer.showEntry` stellt den Reiter auf `explorer`. Eine Struktur, in der mehrere Inhalte gleichzeitig sichtbar sind, muss jeden dieser Wege neu festlegen.
- evidence: FEASIBILITY-E02, FEASIBILITY-E04, FEASIBILITY-E06
- confidence: high
- notes: answers: S04, Q-feasibility-01; assumption: A-06 neutral; Verträge vorhanden und testbar, Gleichwertigkeit offen.

### FEASIBILITY-F14 Doku und Code beschreiben die Seitenleiste verschieden
- kind: risk
- statement: [observation] `docs/user-flows.md` §16a beschreibt einen Umschalter mit zwei Reitern „Explorer | Sessions“ und nennt das Kürzel Cmd+Shift+S „Reiter **Sessions**“; der Code hat vier Reiter (`sessions`, `explorer`, `worktrees`, `studio`; auf `main` drei), und der Reiter `sessions` heißt in der Oberfläche „Work“ (Tooltip „Work (Mod+Shift+S)“ in `15-tastatur.e2e.mjs`). Die Schlüsselliste in `docs/breaking-changes.md` ist auf 2026-12-10 datiert und nennt etwa `rightSidebarWidth`, `sessionTreeCollapsed` und `nativeCompanions` nicht, die in `SETTINGS` stehen.
- evidence: FEASIBILITY-E26, FEASIBILITY-E11, FEASIBILITY-E10, FEASIBILITY-E02
- confidence: high
- notes: answers: S04; Für den Umbau heißt das: die Doku ist keine verlässliche Basis für den Ist-Stand; Abnahme und Doku-Pflege gehören in die Tickets.

### FEASIBILITY-F15 Betroffene Qualitätsmerkmale und Mechanismen
- kind: feasibility
- statement: [inference] Nach ISO/IEC 25010:2023: Wartbarkeit (ein Typ in `src/shared/` mit acht Verbrauchern, zwei Bereiche der Oberfläche `frame` und `sessions`; dazu die Grenze `max-lines` 400 je Datei); Interaktionsfähigkeit (Tablist-Tastatur, Kürzel, Fokus der Schublade, `aria-current` der Orte); Performance-Effizienz (nicht virtualisierter Session-Baum, alle Reiter per `v-show` eingehängt); Kompatibilität (gespeicherte `settings.json` älterer Stände und gemerkte Befehls-IDs müssen lesbar bleiben); Zuverlässigkeit, Sicherheit und Safety sind nicht betroffen, weil kein neuer Prozess, Kanal oder Schreibweg entsteht.
- evidence: FEASIBILITY-E01, FEASIBILITY-E02, FEASIBILITY-E21, FEASIBILITY-E10, FEASIBILITY-E28
- confidence: medium
- notes: answers: S03; assumption: A-06 neutral

### FEASIBILITY-F16 Keine neue externe Abhängigkeit nötig
- kind: dependency
- statement: [observation] Vue 3, Pinia und Valibot decken Speicher, Schema und Anzeige ab; eine Virtualisierungsbibliothek ist nicht eingebunden, eine eigene Fenstertechnik liegt in `src/renderer/src/explorer/explorer-view.ts` und ließe sich für einen langen Session-Baum wiederverwenden (feste Zeilenhöhe vorausgesetzt).
- evidence: FEASIBILITY-E23, FEASIBILITY-E19, FEASIBILITY-E29
- confidence: medium
- notes: answers: S05; Ob der Session-Baum feste Zeilenhöhen hat (Überschriften, Shells), wurde nicht geprüft.

### FEASIBILITY-F17 Zwei Spikes vor der Schätzung
- kind: feasibility
- statement: [recommendation] Spike 1 (A-03, Zeitbox 1 Tag): Session-Baum mit 50, 200 und 500 Sessions in Features und Tickets über die Fake-Umgebung der E2E messen (Rendern, Umschalten, Pfeiltaste), Antwort „unter 100 ms je Aktion bis mindestens 200 Sessions“ macht eine Struktur ohne Virtualisierung tragbar. Spike 2 (A-05, Zeitbox ½ Tag): die gewählte Informationsarchitektur auf `SIDEBAR_TABS`, `sidebarTabs` und `go-*` abbilden und mit `fixtures/app-settings/settings-2026-12.json` durch `readSettings` prüfen; Antwort „alte Werte bilden ohne neuen Schlüssel und ohne Datei in `src/main/` ab“ bestätigt A-05 in der Lesart von FEASIBILITY-F03.
- evidence: FEASIBILITY-E21, FEASIBILITY-E27, FEASIBILITY-E10, FEASIBILITY-E11
- confidence: medium
- notes: answers: S06; assumption: A-03 neutral; assumption: A-05 neutral; Die 100-ms-Schwelle ist ein Vorschlag, keine Projektvorgabe.

### FEASIBILITY-F18 Billigere Kandidaten für dasselbe Ziel
- kind: scope
- statement: [inference] (a) Orte (Arbeitsbereich, Alle Sessions, Features, Workflows, Inbox) als feste Zeilen über den Umschalter heben und die Reiter nur noch für Objektbäume nutzen: berührt `SidePanel.vue`, `SidebarViews.vue` und E2E-Helfer, keine Speicher- oder Befehlsänderung (xs bis s nach 0dd16c364 und 30a4e1a61); gibt auf, dass Sessions und Dateien gleichzeitig sichtbar werden. (b) Reiter zusammenlegen (etwa Worktrees in den Session-Baum oder die Suche): spart einen Reiter, braucht eine Abbildung alter Werte (FEASIBILITY-F04). (c) Die App-Suche mit Reitern und Präfixen (Sessions, Tickets, Dateien, Aktionen, Worktrees) als Hauptweg zu Objekten: schon vorhanden, gibt die ständige Sichtbarkeit auf.
- evidence: FEASIBILITY-E02, FEASIBILITY-E15, FEASIBILITY-E29, FEASIBILITY-E18
- confidence: low
- notes: answers: S08; assumption: A-04 neutral; Größen nur für (a) mit Vergleich; (b) und (c) ohne Größe.

### FEASIBILITY-F19 Hohe Umbaurate und parallele Zweige an denselben Dateien
- kind: risk
- statement: [observation] `SidePanel.vue` wurde zwischen 2026-12-08 und 2026-12-13 in 33 Commits geändert, `SidebarViews.vue` in 27; Studio (Reiter) und Workflows (Ortszeile) sind auf dem Feature-Zweig in Entwicklung und auf `main` nicht vorhanden (`main` hat `SIDEBAR_TABS = ['explorer', 'sessions', 'worktrees']`, Stand abb81a62a, 2026-12-13). Ein Umbau trifft also auf Dateien mit hoher Änderungsrate und auf noch nicht gemergte Erweiterungen.
- evidence: FEASIBILITY-E18, FEASIBILITY-E30
- confidence: high
- notes: answers: S04, S02; Release-Status: Reiter Explorer/Sessions/Worktrees implemented-unreleased (main, keine Release-Tags), Reiter Studio und Ortszeile Workflows in-development (Feature-Zweig), Stand 2026-12-13.

### FEASIBILITY-F20 Gemerkte Aktionen behalten entfernte Befehls-IDs
- kind: risk
- statement: [inference] Die zuletzt verwendeten Aktionen der Suche speichern die ID des Befehls aus dem App-Menü-Register (`{ kind: 'action', id: hit.id }`, wobei `id` die Befehls-ID wie `go-explorer` ist) als freien Text; wird ein `go-*`-Befehl entfernt oder umbenannt, bliebe ein gespeicherter Eintrag ohne passenden Befehl zurück.
- evidence: FEASIBILITY-E31
- confidence: medium
- notes: answers: Q-feasibility-02; related: FEASIBILITY-F04; Ob solche Einträge beim Anzeigen still wegfallen, ist nicht geprüft.

## Evidence candidates

### FEASIBILITY-E01
- title: Reiter der Seitenleiste als gemeinsamer Vertrag
- source_url: repo:src/shared/contract/app.ts@b7a743e1b
- source_type: source-code
- publisher: Minimap
- published: 2026-12-13
- retrieved: 2026-12-13
- evidence_class: verified-fact
- origin_key: repo:src/shared/contract/app.ts@b7a743e1b
- duplicate_of: none
- confidence: high
- status: current
- iteration: ITER-01
- observed: Zeilen 54–59: "export const SIDEBAR_TABS = ['explorer', 'sessions', 'worktrees', 'studio'] as const" / "export type SidebarTab = (typeof SIDEBAR_TABS)[number]"
- interpretation: Der Reitersatz ist ein Vertrag in `src/shared/`, den Hauptprozess und Oberfläche teilen.
- limitations: Feature-Zweig; auf main ohne `studio`.

### FEASIBILITY-E02
- title: SidePanel.vue setzt Reiter, Inhalte und Tastatur zusammen
- source_url: repo:src/renderer/src/components/frame/SidePanel.vue@b7a743e1b
- source_type: source-code
- publisher: Minimap
- published: 2026-12-13
- retrieved: 2026-12-13
- evidence_class: verified-fact
- origin_key: repo:src/renderer/src/components/frame/SidePanel.vue@b7a743e1b
- duplicate_of: none
- confidence: high
- status: current
- iteration: ITER-01
- observed: 317 Zeilen. Z. 81 "const TABS: readonly SidebarTab[] = ['sessions', 'explorer', 'worktrees', 'studio']"; Z. 91–107 Pfeiltasten/Pos1/Ende im tablist; Z. 114–117 "Strg+Umschalt+A: Ist der Reiter „Sessions“ offen, deckt er die Session auf." `if (tab.value === 'sessions')`; Z. 131 `role="tablist"`; Inhalte je `v-show="tab === '…'"` mit `role="tabpanel"`, `id="sidebar-panel-…"`; SessionTree-Ereignisse an `actions.open`, `actions.openBeside` usw.; `SidebarViews` im Slot `above-tree`; `/` per `slashSearch` nur im Panel sessions.
- interpretation: Die Anordnung liegt in einer Datei; Inhalte und Aktionen sind ausgelagert.
- limitations: Nur Zeilen 1–220 gelesen (Skript und Vorlage bis Studio-Panel), CSS nicht.

### FEASIBILITY-E03
- title: Sidebar-Store mit Reiter je Ordner
- source_url: repo:src/renderer/src/stores/sidebar.ts@b7a743e1b
- source_type: source-code
- publisher: Minimap
- published: 2026-12-13
- retrieved: 2026-12-13
- evidence_class: verified-fact
- origin_key: repo:src/renderer/src/stores/sidebar.ts@b7a743e1b
- duplicate_of: none
- confidence: high
- status: current
- iteration: ITER-01
- observed: Z. 92–100: "function tabOf(folder: string): SidebarTab { return tabs.value[folder] ?? 'explorer' }" und "settings.set('sidebarTabs', { ...tabs.value, [folder]: tab })"; Z. 102–106 `setCollapsed` mit Studio-Sonderfall.
- interpretation: Speicher je Ordner läuft über den allgemeinen Settings-Store; Vorgabe `explorer`.
- limitations: keine.

### FEASIBILITY-E04
- title: Schublade und showSidebarTab
- source_url: repo:src/renderer/src/composables/use-sidebar-drawer.ts@b7a743e1b
- source_type: source-code
- publisher: Minimap
- published: 2026-12-13
- retrieved: 2026-12-13
- evidence_class: verified-fact
- origin_key: repo:src/renderer/src/composables/use-sidebar-drawer.ts@b7a743e1b
- duplicate_of: none
- confidence: high
- status: current
- iteration: ITER-01
- observed: Z. 11–14 Schnittstelle "show(tab: SidebarTab, focus: boolean)" und "focusCurrent()"; Z. 58–62 "Strg+Umschalt+E und Strg+Umschalt+S: der Reiter, mit dem Fokus in seinem Baum." `await panel()?.show(tab, true)`; Schublade bis 760 px (`matchMedia('(max-width: 760px)')`).
- interpretation: Schublade und Kürzel sind über eine schmale Schnittstelle an SidePanel gebunden, die genau einen Reiter kennt.
- limitations: Nur Z. 1–70 gelesen.

### FEASIBILITY-E05
- title: Plan der Gehe-zu-Befehle
- source_url: repo:src/renderer/src/frame/go-commands.ts@b7a743e1b
- source_type: source-code
- publisher: Minimap
- published: 2026-12-13
- retrieved: 2026-12-13
- evidence_class: verified-fact
- origin_key: repo:src/renderer/src/frame/go-commands.ts@b7a743e1b
- duplicate_of: none
- confidence: high
- status: current
- iteration: ITER-01
- observed: Z. 21 "| { do: 'sidebarTab'; tab: 'explorer' | 'sessions' }"; Z. 98–100 "case 'explorer': case 'sessions': return { do: 'sidebarTab', tab: command }"; ausgeführt in `use-go-commands.ts` Z. 72 "sidebarTab: (plan) => void context.showSidebarTab(plan.tab)".
- interpretation: Nur zwei Reiter haben einen Gehe-zu-Befehl; neue Ziele brauchen hier einen Fall.
- limitations: use-go-commands.ts per grep gelesen, nicht ganz.

### FEASIBILITY-E06
- title: Explorer.showEntry stellt den Reiter um
- source_url: repo:src/renderer/src/stores/explorer.ts@b7a743e1b
- source_type: source-code
- publisher: Minimap
- published: 2026-12-13
- retrieved: 2026-12-13
- evidence_class: verified-fact
- origin_key: repo:src/renderer/src/stores/explorer.ts@b7a743e1b
- duplicate_of: none
- confidence: high
- status: current
- iteration: ITER-01
- observed: Z. 78–89: "Auf ausdrücklichen Wunsch den Explorer einblenden und das Ziel zeigen." … "sidebar.setTab(environment.path, 'explorer')" … "if (drawer.narrow) drawer.open = true else sidebar.setCollapsed(false)" … "reveal(path, folder)".
- interpretation: „Im Explorer zeigen“ hängt am Reiterwert `explorer`.
- limitations: keine.

### FEASIBILITY-E07
- title: Studio-Store setzt Reiter studio
- source_url: repo:src/renderer/src/stores/studio.ts@b7a743e1b
- source_type: source-code
- publisher: Minimap
- published: 2026-12-13
- retrieved: 2026-12-13
- evidence_class: verified-fact
- origin_key: repo:src/renderer/src/stores/studio.ts@b7a743e1b
- duplicate_of: none
- confidence: high
- status: current
- iteration: ITER-01
- observed: Z. 150: "if (environment) useSidebarStore().setTab(environment.path, 'studio')"
- interpretation: Ein weiterer Bereich schreibt direkt den Reiterwert.
- limitations: Nur per grep gesehen; Studio ist in-development (Feature-Zweig).

### FEASIBILITY-E08
- title: Befehls-Register mit go-explorer und go-sessions
- source_url: repo:src/shared/app-menu-commands.ts@b7a743e1b
- source_type: source-code
- publisher: Minimap
- published: 2026-12-13
- retrieved: 2026-12-13
- evidence_class: verified-fact
- origin_key: repo:src/shared/app-menu-commands.ts@b7a743e1b
- duplicate_of: none
- confidence: high
- status: current
- iteration: ITER-01
- observed: Z. 143–145: "// Die Reiter der Seitenleiste (sessions/42); Strg+Umschalt+S war „Session wechseln“." "'go-explorer': go('explorer', 'view', 'Mod+Shift+E')," "'go-sessions': go('sessions', 'view', 'Mod+Shift+S'),"; Z. 129–135 'sidebar-toggle' im Menü view, Abschnitt sidebar. In `search/sources/actions.ts` Z. 72 "'go-explorer': 'folder'".
- interpretation: Kürzel, Menü und Aktionen-Suche teilen dieselben IDs.
- limitations: keine.

### FEASIBILITY-E09
- title: Haupt-Test listet die Menü-IDs
- source_url: repo:tests/unit/main/menu/app-menu-items.test.ts@b7a743e1b
- source_type: source-code
- publisher: Minimap
- published: 2026-12-13
- retrieved: 2026-12-13
- evidence_class: verified-fact
- origin_key: repo:tests/unit/main/menu/app-menu-items.test.ts@b7a743e1b
- duplicate_of: none
- confidence: high
- status: current
- iteration: ITER-01
- observed: Z. 10 "'go-explorer'," Z. 18 "'go-sessions'," Z. 26 "'sidebar-toggle'"; dazu tests/unit/shared/commands.test.ts Z. 312 "expect(ariaKeys(appMenuKeys('darwin', 'go-explorer'))).toBe('Meta+Shift+E')".
- interpretation: Eine Änderung der Befehle zieht Tests des Hauptprozesses nach.
- limitations: Nur grep-Treffer gelesen.

### FEASIBILITY-E10
- title: Settings-Schema und salvage
- source_url: repo:src/shared/settings.ts@b7a743e1b
- source_type: source-code
- publisher: Minimap
- published: 2026-12-13
- retrieved: 2026-12-13
- evidence_class: verified-fact
- origin_key: repo:src/shared/settings.ts@b7a743e1b
- duplicate_of: none
- confidence: high
- status: current
- iteration: ITER-01
- observed: Z. 1–11: "Ein Wert, der nicht zum Schema passt, gilt als die Vorgabe, nie als Absturz. Listen und Objekte je Ordner behalten dabei ihre gültigen Einträge"; Z. 98–99 "sidebarTabs: v.optional(perFolder(v.picklist(SIDEBAR_TABS)), () => ({}))"; `salvage` (ab ca. Z. 152): "So kostet ein einzelner fremder Eintrag nicht die ganze Einstellung."; `readSettings`: "eine Liste, aus der nur einzelne Einträge fielen, [zählt] auch nicht" als invalid. Weitere Schlüssel u. a. rightSidebarWidth, sidebarCollapsed, nativeCompanions, sessionTreeCollapsed.
- interpretation: Ein entfernter Reiterwert verschwindet je Ordner still; Vorgabe greift.
- limitations: Verhalten aus Code und Kommentar, nicht ausgeführt.

### FEASIBILITY-E11
- title: Stabile Einstellungs-Schlüssel
- source_url: repo:docs/breaking-changes.md@b7a743e1b
- source_type: internal-doc
- publisher: Minimap
- published: 2026-12-13
- retrieved: 2026-12-13
- evidence_class: verified-fact
- origin_key: repo:docs/breaking-changes.md@b7a743e1b
- duplicate_of: none
- confidence: high
- status: current
- iteration: ITER-01
- observed: Z. 11: "Stand 2026-12-10: `autoSave`, `language`, `sidebarWidth`, `sidebarCollapsed`, `sidebarTabs`, … Ein Schlüssel wird nicht umbenannt; ein Wert, der nicht mehr passt, gilt als Vorgabe (kein Absturz). Eine Datei dieses Stands liegt als `fixtures/app-settings/settings-2026-12.json` und muss lesbar bleiben."
- interpretation: Projektregel für jede Migration.
- limitations: Liste veraltet gegenüber SETTINGS (siehe FEASIBILITY-F14).

### FEASIBILITY-E12
- title: Test zeigt das Retten gültiger Reiter-Einträge
- source_url: repo:tests/unit/main/settings/settings.test.ts@b7a743e1b
- source_type: source-code
- publisher: Minimap
- published: 2026-12-13
- retrieved: 2026-12-13
- evidence_class: verified-fact
- origin_key: repo:tests/unit/main/settings/settings.test.ts@b7a743e1b
- duplicate_of: none
- confidence: high
- status: current
- iteration: ITER-01
- observed: Z. 99 "sidebarTabs: { '/a': 'sessions', '/b': 'unbekannt', '': 'explorer' }," Z. 105 "expect(settings.get('sidebarTabs')).toEqual({ '/a': 'sessions' })"
- interpretation: Unbekannte Reiterwerte fallen im Hauptprozess heraus; belegt das Verhalten aus E10 durch einen Test.
- limitations: Prüft das Verhalten aus FEASIBILITY-E10; eigene Datei und eigene Herkunft, gleicher Autor.

### FEASIBILITY-E13
- title: Hauptprozess hält Menühaken der Seitenleiste synchron
- source_url: repo:src/main/menu/menu.ts@b7a743e1b
- source_type: source-code
- publisher: Minimap
- published: 2026-12-13
- retrieved: 2026-12-13
- evidence_class: verified-fact
- origin_key: repo:src/main/menu/menu.ts@b7a743e1b
- duplicate_of: none
- confidence: high
- status: current
- iteration: ITER-01
- observed: Z. 88 "menus.setChecked(SIDEBAR_MENU_ID, !settings.get('sidebarCollapsed'))"; Z. 242 "if (key === 'sidebarCollapsed') syncSidebarMenuItem()"
- interpretation: Einklappen ist schon heute mit dem Hauptprozess verbunden; bleibt `sidebarCollapsed`, bleibt das unverändert.
- limitations: Nur grep-Treffer.

### FEASIBILITY-E14
- title: useSidebarActions als Aktionsschicht
- source_url: repo:src/renderer/src/composables/use-sidebar-actions.ts@b7a743e1b
- source_type: source-code
- publisher: Minimap
- published: 2026-12-13
- retrieved: 2026-12-13
- evidence_class: verified-fact
- origin_key: repo:src/renderer/src/composables/use-sidebar-actions.ts@b7a743e1b
- duplicate_of: none
- confidence: high
- status: current
- iteration: ITER-01
- observed: 161 Zeilen; `useOpenSession()` ("Öffnet eine Session aus jeder Ansicht … Für „Gehe zu“"), `useSidebarActions()` mit u. a. `openTicket`, `features` und Rückgabe der Handler, die SidePanel an SessionTree, FileExplorer und WorktreeList hängt.
- interpretation: Aktionen hängen nicht an der Reiterstruktur.
- limitations: Nur Kopf und Funktionssignaturen gelesen.

### FEASIBILITY-E15
- title: SidebarViews liest nur Stores
- source_url: repo:src/renderer/src/components/frame/SidebarViews.vue@b7a743e1b
- source_type: source-code
- publisher: Minimap
- published: 2026-12-13
- retrieved: 2026-12-13
- evidence_class: verified-fact
- origin_key: repo:src/renderer/src/components/frame/SidebarViews.vue@b7a743e1b
- duplicate_of: none
- confidence: high
- status: current
- iteration: ITER-01
- observed: 269 Zeilen; Kopf: "Über dem Session-Baum der Seitenleiste (SidePanel.vue) … das Raster und die Features, je mit ihrer Zahl. Am Ende jeder Zeile ein kleines Plus"; importiert useSessionsStore, useInboxStore, useInboxAttentionStore, useWorkflowRunsStore, useWorkflowStateStore, useWorkflowSessionsStore, useWorkflowNavigationStore, useViewStore, useWorkspaceSwitcherStore und `useSidebarActions`.
- interpretation: Die Ortszeilen sind ein eigenständiger Baustein und lassen sich an anderer Stelle einhängen.
- limitations: Nur Z. 1–40 gelesen.

### FEASIBILITY-E16
- title: E2E-Helfer für Reiter und Ortszeilen
- source_url: repo:tests/e2e/fake/support/session-tree.mjs@b7a743e1b
- source_type: source-code
- publisher: Minimap
- published: 2026-12-13
- retrieved: 2026-12-13
- evidence_class: verified-fact
- origin_key: repo:tests/e2e/fake/support/session-tree.mjs@b7a743e1b
- duplicate_of: none
- confidence: high
- status: current
- iteration: ITER-01
- observed: Z. 20 "export const tab = (name) => find(`#sidebar-tab-${name}`)"; Z. 21 "export const aside = () => find('aside#environment-explorer')"; Z. 28–29 "export const focusIn = (panel) =>" … "closest(`#sidebar-panel-${wanted} [role=\"tree\"]`)"; Z. 63 "export const viewRow = (name) => find(`button.view-row*=${name}`, find('#sidebar-panel-sessions nav.views'))"; dazu tests/e2e/fake/support/shared.mjs Z. 37 "export const sidebarTab = (name) => find(`#sidebar-tab-${name}`)" und support/inbox-fixture.mjs Z. 109 "find('#sidebar-tab-sessions').click()".
- interpretation: Die DOM-Verträge sind in wenigen Helfern gebündelt.
- limitations: shared.mjs und inbox-fixture.mjs nur per grep.

### FEASIBILITY-E17
- title: Zählung der Testdateien mit Seitenleisten-Bezug
- source_url: repo:tests@b7a743e1b
- source_type: source-code
- publisher: Minimap
- published: 2026-12-13
- retrieved: 2026-12-13
- evidence_class: research-observation
- origin_key: repo:tests@b7a743e1b
- duplicate_of: none
- confidence: high
- status: current
- iteration: ITER-01
- observed: grep über tests/e2e mit dem Muster aus der Suchzeile: 24 Dateien (21 Testdateien unter tests/e2e/fake/, 3 Helfer unter tests/e2e/fake/support/); Häufigkeiten sidebarTab('explorer') 14, sidebarTab('sessions') 12, tab('explorer') 7, tab('sessions') 6, viewRow('Alle Sessions') 2, viewRow('Feature Backlog') 1; 20 Zeilen mit #environment-explorer, nav.views oder view-row. grep über tests/unit (SidePanel|SidebarViews|sidebar-tab|sidebar-panel|useSidebarStore|setTab|tabOf): 14 Dateien; SidePanel.test.ts 178 Zeilen, stores/sidebar.test.ts 242 Zeilen. Gesamtzahl tests/e2e/fake/*.mjs: 66.
- interpretation: Etwa ein Drittel der Fake-E2E-Dateien berührt die Seitenleiste.
- limitations: Eigene Zählung per grep am 2026-12-13, Commit b7a743e1b; indirekte Abhängigkeiten (z. B. Klick auf eine Baumzeile ohne Selektor der Seitenleiste) nicht erfasst.

### FEASIBILITY-E18
- title: Vergleichsänderungen an der Seitenleiste in der Git-Historie
- source_url: repo:src/renderer/src/components/frame@b7a743e1b
- source_type: source-code
- publisher: Minimap
- published: 2026-12-13
- retrieved: 2026-12-13
- evidence_class: research-observation
- origin_key: repo:src/renderer/src/components/frame@b7a743e1b
- duplicate_of: none
- confidence: medium
- status: current
- iteration: ITER-01
- observed: `git show --shortstat -- src tests`: e557e9b15 (2026-12-08, sessions/42 Umschalter und Session-Baum) 21 Dateien +2342/−83; 03dcd0b52 (2026-12-08, app-rahmen/31) 25 Dateien +467/−204, E2E 1 Datei +5/−8, berührte src/main (sidebar-collapsed.ts, menu-template.ts, menu.ts); c6efd9960 (2026-12-09, user-interface/07 Reiter in die App-Daten) 11 Dateien +223/−32, berührte src/main/sidebar-tabs.ts und src/main/ipc/routes/app.ts; 1c3c27e8a (2026-12-10, app-rahmen/51) 14 Dateien +895/−711; 30a4e1a61 (2026-12-10, Reiter Worktrees) 11 Dateien +1654/−14, SidePanel +35, E2E 1 Datei +24/−1; 0dd16c364 (2026-12-11, Sessions zuerst) 2 Dateien +20/−3; 9c18bc147 (2026-12-11, Work-Reiter u. a.) 38 Dateien +371/−108, E2E 3 Dateien +46/−28; cb42120ce (2026-12-12, Reiter Studio) 26 Dateien +1530/−19; b35945fc5 (2026-12-12, suche/07) 56 Dateien +499/−1065, E2E 4 Dateien +45/−42. SidePanel.vue: 33 Commits seit 2026-12-08 (git log --oneline --follow); SidebarViews.vue: 27 Commits. Repository: 4064 Commits seit 2026-11-28.
- interpretation: Basis für die Größen in FEASIBILITY-F07 und die Umbaurate in FEASIBILITY-F19.
- limitations: Mehrere Commits bündeln fremde Änderungen (z. B. 9c18bc147, b35945fc5); Dauer zwischen Commits ist bei agentischer Arbeit kein Aufwandmaß; eine Quelle, daher höchstens low für die Größe.

### FEASIBILITY-E19
- title: Fenstertechnik des Explorers
- source_url: repo:src/renderer/src/explorer/explorer-view.ts@b7a743e1b
- source_type: source-code
- publisher: Minimap
- published: 2026-12-13
- retrieved: 2026-12-13
- evidence_class: verified-fact
- origin_key: repo:src/renderer/src/explorer/explorer-view.ts@b7a743e1b
- duplicate_of: none
- confidence: high
- status: current
- iteration: ITER-01
- observed: Z. 11 "export const ROW_HEIGHT = 30"; Z. 12–13 "So viele Zeilen zeichnet die App über und unter dem Sichtbaren mit." "export const SPARE_ROWS = 10"; Z. 22–30 `firstRendered`, `renderedCount(height) = Math.ceil(height / ROW_HEIGHT) + 2 * SPARE_ROWS`.
- interpretation: Explorer ist virtualisiert mit eigener, wiederverwendbarer Logik.
- limitations: keine.

### FEASIBILITY-E20
- title: FileExplorer nutzt den Ausschnitt
- source_url: repo:src/renderer/src/components/explorer/FileExplorer.vue@b7a743e1b
- source_type: source-code
- publisher: Minimap
- published: 2026-12-13
- retrieved: 2026-12-13
- evidence_class: verified-fact
- origin_key: repo:src/renderer/src/components/explorer/FileExplorer.vue@b7a743e1b
- duplicate_of: none
- confidence: high
- status: current
- iteration: ITER-01
- observed: Z. 63–64 "const first = computed(() => firstRendered(scrollTop.value, height.value, store.rows.length))" "const visible = computed(() => store.rows.slice(first.value, first.value + renderedCount(height.value)))"; 463 Zeilen.
- interpretation: Gerendert wird nur der sichtbare Ausschnitt.
- limitations: Laden großer Ordner im Hauptprozess nicht geprüft.

### FEASIBILITY-E21
- title: SessionTree rendert alle sichtbaren Zeilen
- source_url: repo:src/renderer/src/components/sessions/SessionTree.vue@b7a743e1b
- source_type: source-code
- publisher: Minimap
- published: 2026-12-13
- retrieved: 2026-12-13
- evidence_class: verified-fact
- origin_key: repo:src/renderer/src/components/sessions/SessionTree.vue@b7a743e1b
- duplicate_of: none
- confidence: high
- status: current
- iteration: ITER-01
- observed: Z. 101–106 "const rows = computed(() => visibleRows(nodes.value, { collapsed: collapsed.value, openFolds: openFolds.value }))"; Z. 370 "<template v-for=\"row in rows\" :key=\"row.node.key\">" mit `<SessionTreeRow>`; Z. 132 `watch(rows, …)` setzt Fokus nach jedem Wechsel; 449 Zeilen.
- interpretation: Jede aufgeklappte Zeile ist eine Komponente im DOM.
- limitations: SessionTreeRow nicht gelesen.

### FEASIBILITY-E22
- title: Filter der Sessions im Baum
- source_url: repo:src/renderer/src/sessions/session-tree.ts@b7a743e1b
- source_type: source-code
- publisher: Minimap
- published: 2026-12-13
- retrieved: 2026-12-13
- evidence_class: verified-fact
- origin_key: repo:src/renderer/src/sessions/session-tree.ts@b7a743e1b
- duplicate_of: none
- confidence: high
- status: current
- iteration: ITER-01
- observed: Z. 95–96 "So lange bleibt eine beendete Session im Baum. Mit laufenden Nachkommen länger." "export const RECENT_ENDED_MS = 7 * 24 * 60 * 60 * 1000"; Z. 114 "Die Sessions im Baum: nicht archiviert; beendete nur kürzlich oder mit laufenden Nachkommen."
- interpretation: Die einzige Mengenbegrenzung ist fachlich, nicht technisch.
- limitations: keine.

### FEASIBILITY-E23
- title: Keine Virtualisierung außerhalb des Explorers
- source_url: repo:src/renderer/src@b7a743e1b
- source_type: source-code
- publisher: Minimap
- published: 2026-12-13
- retrieved: 2026-12-13
- evidence_class: research-observation
- origin_key: repo:src/renderer/src@b7a743e1b
- duplicate_of: none
- confidence: high
- status: current
- iteration: ITER-01
- observed: grep -rniE "virtual|vue-virtual|tanstack|content-visibility|IntersectionObserver|windowing" src/renderer/src (.vue/.ts/.css): Treffer nur SessionTile.vue (IntersectionObserver), use-inbox-visibility.ts, use-native-stream.ts (TanStack AI), preview/markdown-scroll.ts; grep "virtual" package.json: kein Treffer; grep v-for: WorktreeList.vue Z. 206/210 (Gruppen, Worktrees), StudioPanel.vue Z. 123/135/151, SessionTree.vue Z. 370, jeweils ohne Ausschnitt.
- interpretation: Session-Baum, Worktree-Liste und Studio-Liste sind nicht virtualisiert; es gibt keine Bibliothek dafür.
- limitations: Eigene Suche am 2026-12-13, Commit b7a743e1b; nur die genannten Muster.

### FEASIBILITY-E24
- title: Fundament-Plan: Virtualisierung erst messen
- source_url: repo:.scratch/architecture/specs/fundament.md@b7a743e1b
- source_type: internal-doc
- publisher: Minimap
- published: unknown
- retrieved: 2026-12-13
- evidence_class: verified-fact
- origin_key: repo:.scratch/architecture/specs/fundament.md@b7a743e1b
- duplicate_of: none
- confidence: medium
- status: current
- iteration: ITER-01
- observed: Z. 131–133 "## Bewusst nicht Teil" / "- Listen virtualisieren (Sessions, Leseansicht, Spalten des Boards): im Review nicht als Befund geführt; erst messen."
- interpretation: Eine Projektentscheidung, Virtualisierung nur nach Messung.
- limitations: Datum des Plans nicht geprüft.

### FEASIBILITY-E25
- title: Politur-Plan wiederholt „erst messen“
- source_url: repo:.scratch/architecture/specs/politur.md@b7a743e1b
- source_type: internal-doc
- publisher: Minimap
- published: unknown
- retrieved: 2026-12-13
- evidence_class: verified-fact
- origin_key: repo:.scratch/architecture/specs/politur.md@b7a743e1b
- duplicate_of: none
- confidence: medium
- status: current
- iteration: ITER-01
- observed: Z. 1041 "- Listen virtualisieren: weiter erst messen."
- interpretation: Die Entscheidung gilt fort.
- limitations: Gleiches Projekt und gleicher Planungsstrang wie E24; zählt nicht unabhängig.

### FEASIBILITY-E26
- title: User-Flows beschreiben zwei Reiter
- source_url: repo:docs/user-flows.md@b7a743e1b
- source_type: internal-doc
- publisher: Minimap
- published: 2026-12-13
- retrieved: 2026-12-13
- evidence_class: verified-fact
- origin_key: repo:docs/user-flows.md@b7a743e1b
- duplicate_of: none
- confidence: high
- status: current
- iteration: ITER-01
- observed: §16a Z. 255: "Oben in der Seitenleiste schaltet **Explorer | Sessions** zwischen Datei-Baum und Session-Baum um; **Alle zuklappen** steht im Explorer rechts neben **Datei suchen**"; Z. 377 "Cmd+Shift+S … Seitenleiste: Reiter **Sessions**, Fokus in den Session-Baum".
- interpretation: Doku hinkt dem Code hinterher.
- limitations: keine.

### FEASIBILITY-E27
- title: Keine Messung für Baum oder Explorer
- source_url: repo:tests/e2e/messen@b7a743e1b
- source_type: source-code
- publisher: Minimap
- published: 2026-12-13
- retrieved: 2026-12-13
- evidence_class: research-observation
- origin_key: repo:tests/e2e/messen@b7a743e1b
- duplicate_of: none
- confidence: high
- status: current
- iteration: ITER-01
- observed: ls tests/e2e/messen: eingabe-latenz.e2e.mjs, inbox/agent-inbox-ansichten.e2e.mjs, inbox/agent-inbox-last.e2e.mjs (100 Threads × 100 Nachrichten, 20 Proben). grep measureAfterPaint('minimap.… in src/renderer: nur 'minimap.search.results' und 'minimap.sessions.switch'.
- interpretation: Es gibt eine Messinfrastruktur (E2E-Messläufe, measureAfterPaint), die ein Spike für den Session-Baum nutzen kann; eine Baummessung fehlt.
- limitations: Eigene Suche am 2026-12-13, Commit b7a743e1b.

### FEASIBILITY-E28
- title: Dateigrößen-Grenze max-lines
- source_url: repo:AGENTS.md@b7a743e1b
- source_type: internal-doc
- publisher: Minimap
- published: 2026-12-13
- retrieved: 2026-12-13
- evidence_class: verified-fact
- origin_key: repo:AGENTS.md@b7a743e1b
- duplicate_of: none
- confidence: high
- status: current
- iteration: ITER-01
- observed: "ESLint `max-lines` is an error (400 code lines per file under `src/`, 450 under `tests/`)." Zeilen gesamt (wc -l, mit Kommentaren): SidePanel.vue 317, SidebarViews.vue 269, SessionTree.vue 449, FileExplorer.vue 463, EnvironmentView.vue 460.
- interpretation: Wachstum in SessionTree, FileExplorer und EnvironmentView zwingt zum Teilen.
- limitations: wc zählt auch Kommentare und Leerzeilen; Codezeilen nach ESLint nicht ermittelt.

### FEASIBILITY-E29
- title: Architektur: Schichten, Befehle, Einstellungen, Suche
- source_url: repo:docs/architecture.md@b7a743e1b
- source_type: internal-doc
- publisher: Minimap
- published: 2026-12-13
- retrieved: 2026-12-13
- evidence_class: verified-fact
- origin_key: repo:docs/architecture.md@b7a743e1b
- duplicate_of: none
- confidence: high
- status: current
- iteration: ITER-01
- observed: Z. 77 Bereich `frame`: "Titelzeile, Seitenleiste, Teiler"; Z. 109 "Befehle und Kürzel: Titel, Taste und Abschnitt stehen im Register (`src/shared/commands.ts`, App-Menü `src/shared/app-menu-commands.ts`)"; Z. 113 "Gemerkter Zustand der Oberfläche: über `api.*` in die App-Daten, nie `localStorage`. Eine Einstellung der App ist ein Eintrag in `SETTINGS`"; Z. 68 Suche mit Quellen für Sessions, Tickets, Dateien, Aktionen, Chats, Worktrees, Terminals.
- interpretation: Ein Umbau passt in die bestehende Architektur (Bereich frame, Register, SETTINGS); kein neuer Kanal oder Prozess.
- limitations: Doku beschreibt laut Kopf den Ist-Zustand vom 13.12.2026; Abgleich nur für die genannten Stellen.

### FEASIBILITY-E30
- title: Reiter auf main
- source_url: repo:src/shared/contract/app.ts@abb81a62a
- source_type: source-code
- publisher: Minimap
- published: 2026-12-13
- retrieved: 2026-12-13
- evidence_class: verified-fact
- origin_key: repo:src/shared/contract/app.ts@abb81a62a
- duplicate_of: none
- confidence: high
- status: current
- iteration: ITER-01
- observed: git show main:src/shared/contract/app.ts Z. 54 "export const SIDEBAR_TABS = ['explorer', 'sessions', 'worktrees'] as const"; git show main:src/renderer/src/explorer/explorer-view.ts Z. 13 "export const SPARE_ROWS = 10"; `git tag` ohne Ausgabe.
- interpretation: Explorer, Sessions und Worktrees sind implemented-unreleased; Studio ist in-development.
- limitations: Keine Release-Tags, daher nichts released.

### FEASIBILITY-E31
- title: Zuletzt verwendete Aktionen speichern Befehls-IDs
- source_url: repo:src/shared/recent-items.ts@b7a743e1b
- source_type: source-code
- publisher: Minimap
- published: 2026-12-13
- retrieved: 2026-12-13
- evidence_class: verified-fact
- origin_key: repo:src/shared/recent-items.ts@b7a743e1b
- duplicate_of: none
- confidence: medium
- status: current
- iteration: ITER-01
- observed: Z. 13 "const RECENT_KINDS = ['session', 'ticket', 'feature', 'file', 'chat', 'action'] as const"; Z. 22–25 `kind: v.picklist(RECENT_KINDS)`, `id: v.pipe(v.string(), v.nonEmpty(), v.maxLength(MAX_RECENT_ID))`; search/sources/recent.ts Z. 68 "return hit.source === 'actions' ? { kind: 'action', id: hit.id } : undefined"; search/sources/actions.ts Z. 99–101: aus `menuEntries(appMenuCommands, …)` wird "[{ id, title: label, keys, run: () => run(id) }]", die ID ist also die Befehls-ID.
- interpretation: Gemerkte Aktionen sind freier Text; ein entfernter Befehl bleibt gespeichert.
- limitations: Ob nicht auflösbare IDs beim Anzeigen still wegfallen, nicht geprüft.

### FEASIBILITY-E32
- title: Kein Lesen eines Versionsfeldes der Einstellungen
- source_url: repo:src/main/settings@b7a743e1b
- source_type: source-code
- publisher: Minimap
- published: 2026-12-13
- retrieved: 2026-12-13
- evidence_class: research-observation
- origin_key: repo:src/main/settings@b7a743e1b
- duplicate_of: none
- confidence: medium
- status: current
- iteration: ITER-01
- observed: fixtures/app-settings/settings-2026-12.json Z. 2 "\"version\": 1,". grep -nE "version|migrat" src/main/settings/settings.ts: kein Treffer; grep -rnE "\bversion\b" src/main/settings src/shared/settings.ts src/main/host/app-files.ts: Treffer nur in app-files.ts (App-Version `version: string` in AppInfo), nicht in den Einstellungen.
- interpretation: Das Feld `version` in settings.json wird nicht ausgewertet; es bleibt als unbekannter Schlüssel in der Datei. Migration läuft nur über Schemas und Vorgaben.
- limitations: Eigene Suche am 2026-12-13, Commit b7a743e1b, nur die genannten Pfade; ein Lesen an anderer Stelle (z. B. Adapter für App-Daten) nicht ausgeschlossen.

## Assumptions spotted

- [hypothesis] A-03: Die Seitenleiste wird mit vielen Sessions, Features und Worktrees unhandlich - untested by FEASIBILITY-F10, FEASIBILITY-F12, FEASIBILITY-F17
- [hypothesis] A-04: Feste Orte getrennt von einem kontextabhängigen Inhaltsbereich sind leichter verständlich als Reiter mit gemischtem Inhalt - untested by FEASIBILITY-F18
- [hypothesis] A-05: Der Umbau ist reine Oberfläche plus Migration gespeicherter Einstellungen, ohne Änderung am Hauptprozess - contradicted by FEASIBILITY-F02, FEASIBILITY-F03
- [hypothesis] A-06: Tastatur, Screenreader, schmales Fenster und Einklappen bleiben mindestens so gut - untested by FEASIBILITY-F13, FEASIBILITY-F15
- [hypothesis] new: Gleichzeitig sichtbare Inhalte (Sessions und Dateien) kosten keine zusätzliche Renderzeit, weil heute schon alle Reiter per `v-show` eingehängt sind - kind: feasibility - importance: medium - evidence: some
- [hypothesis] new: Die Informationsarchitektur kann die Werte `explorer`, `sessions`, `worktrees`, `studio` auf neue Orte abbilden, ohne den Schlüssel `sidebarTabs` umzubenennen - kind: feasibility - importance: high - evidence: some
- [hypothesis] new: Die E2E-Helfer fangen den Großteil der DOM-Änderungen ab, sodass E2E-Anpassung in der Größe s bleibt - kind: feasibility - importance: medium - evidence: some

## Open questions

- Ab wie vielen Sessions wird der Session-Baum langsam (Rendern, Umschalten, Pfeiltaste)? - would be answered by: Spike 1 (FEASIBILITY-F17) mit E2E-Messlauf unter tests/e2e/messen
- Bilden sich die alten Reiterwerte ohne neuen Schlüssel und ohne Datei in `src/main/` auf die neue Struktur ab? - would be answered by: Spike 2 (FEASIBILITY-F17) mit `readSettings` und der Fixture settings-2026-12.json
- Wie groß ist der ganze Umbau? - would be answered by: Zuordnung der Teilstücke aus dem Clickdummy zu den Vergleichen in FEASIBILITY-F07
- Hat der Session-Baum feste Zeilenhöhen, sodass die Fenstertechnik des Explorers passt? - would be answered by: Lesen von SessionTreeRow.vue und dessen CSS
- Fallen nicht auflösbare gemerkte Aktions-IDs beim Anzeigen still weg? - would be answered by: Lesen von search/sources/recent.ts und dem Test dazu

## Sources unavailable

None.
