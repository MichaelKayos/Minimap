---
id: STG-ITER-01-ux
type: staging
title: "Staging ITER-01: ux"
status: complete
agent: ux
iteration: ITER-01
attempt: 1
tags: []
---

# Staging ITER-01: ux

## Scope covered

- Questions: Q-ux-01, Q-ux-02, Q-ux-03, Q-ux-04, S01, S02, S03, S04, S05, S06, S07, S08
- Queries:
  - Q-ux-01 | repo | src/renderer/src/components/frame/SidePanel.vue @b7a743e1b | 2026-12-13 | read 1, relevant 1 | answered
  - Q-ux-01 | repo | src/renderer/src/components/frame/SidebarViews.vue @b7a743e1b | 2026-12-13 | read 1, relevant 1 | answered
  - Q-ux-01 | repo | src/renderer/src/composables/use-sidebar-actions.ts @b7a743e1b | 2026-12-13 | read 1, relevant 1 | answered
  - Q-ux-01 | repo | src/renderer/src/stores/sidebar.ts @b7a743e1b (tabOf, Studio-Einklappen) | 2026-12-13 | read 1, relevant 1 | answered
  - Q-ux-01 | repo | src/renderer/src/components/sessions/SessionTree.vue Zeilen 1-140, 348-420 | 2026-12-13 | read 1, relevant 1 | answered
  - Q-ux-01 | repo | grep "go-\|'new-\|sidebar" src/shared/app-menu-commands.ts; grep inbox/workflow/worktree/studio in app-menu-commands.ts, src/shared/commands.ts, src/renderer/src/frame/go-commands.ts; src/renderer/src/search/sources/actions.ts | 2026-12-13 | read 4, relevant 4 | answered
  - Q-ux-01 | repo | git show main:src/renderer/src/components/frame/SidePanel.vue, SidebarViews.vue, i18n/de/sidebar.ts, stores/sidebar.ts @abb81a62a | 2026-12-13 | read 4, relevant 4 | answered
  - Q-ux-01 | repo | src/renderer/src/components/studio/StudioPanel.vue (Kopf), src/renderer/src/stores/browser-tabs.ts:148, src/renderer/src/components/sessions/WorktreeList.vue (Kopf, keydown) | 2026-12-13 | read 3, relevant 3 | answered
  - Q-ux-01 | repo | ls .scratch/*/prototype; grep Seitenleiste in README von worktree-management, design-studio, workflows; app-rahmen/prototype/fensterrahmen/index.html | 2026-12-13 | read 5, relevant 3 | answered
  - Q-ux-01 | tracker | .scratch/sessions/issues/42-session-baum-in-der-seitenleiste.md; .scratch/app-rahmen/issues/31-seitenleiste-unter-der-titelzeile.md | 2026-12-13 | read 2, relevant 2 | answered
  - Q-ux-01 | repo | docs/user-flows.md (Sitemap, Übersicht der Ansichten, 16a, Tastenkürzel) | 2026-12-13 | read 1, relevant 1 | answered
  - Q-ux-02 | web | https://www.nngroup.com/articles/tabs-used-right/ | 2026-12-13 | read 1, relevant 1 | answered
  - Q-ux-02 | web | https://www.nngroup.com/articles/local-navigation/ | 2026-12-13 | read 1, relevant 1 | answered
  - Q-ux-02 | web | https://www.nngroup.com/articles/vertical-nav/ | 2026-12-13 | read 1, relevant 1 | answered
  - Q-ux-02 | web | https://code.visualstudio.com/docs/getstarted/userinterface | 2026-12-13 | read 1, relevant 1 | answered
  - Q-ux-02 | web | WebSearch "Linear docs sidebar customize Inbox My issues teams favorites" | 2026-12-13 | read 0, relevant 3 | answered
  - Q-ux-02 | web | https://linear.app/docs/conceptual-model | 2026-12-13 | read 1, relevant 0 | no result
  - Q-ux-02 | web | https://linear.app/enablement/guide/navigating-linear | 2026-12-13 | read 1, relevant 1 | answered
  - Q-ux-02 | web | https://linear.app/changelog/2024-12-18-personalized-sidebar | 2026-12-13 | read 1, relevant 1 | answered
  - Q-ux-02 | web (Gegenbeleg Aktivitätsleiste) | https://www.nngroup.com/articles/icon-usability/ | 2026-12-13 | read 1, relevant 1 | answered
  - Q-ux-02 | web (Gegenbeleg einklappbare Abschnitte) | https://www.nngroup.com/articles/accordions-on-desktop/ | 2026-12-13 | read 1, relevant 1 | answered
  - Q-ux-02 | web | https://www.nngroup.com/articles/ten-usability-heuristics/ | 2026-12-13 | read 1, relevant 1 | answered
  - Q-ux-02 | repo | PRODUCT.md (Positioning, Operating Context); DESIGN.md grep sidebar/exception/tooltip | 2026-12-13 | read 2, relevant 2 | answered
  - Q-ux-03 | repo | GLOSSARY.md (Überschriften, Umgebung, Worktree, Feature, Feature Backlog, Session-Baum, Workflow-Board, Workspace, Titelzeile, Suche, Studio) | 2026-12-13 | read 1, relevant 1 | answered
  - Q-ux-03 | repo | src/shared/i18n/de/sidebar.ts, en/sidebar.ts, de/menu.ts (go), de/environment.ts:277-312, de/workspace.ts | 2026-12-13 | read 5, relevant 5 | answered
  - Q-ux-04 | repo | src/renderer/src/composables/use-sidebar-drawer.ts, src/renderer/src/stores/drawer.ts, TitleBar.vue (Kopf, Knöpfe), EnvironmentView.vue (aside), SidebarResizer.vue, use-item-detail.ts | 2026-12-13 | read 6, relevant 6 | answered
  - Q-ux-04 | web | https://www.w3.org/WAI/ARIA/apg/patterns/tabs/ | 2026-12-13 | read 1, relevant 1 | answered
  - Q-ux-04 | web | https://www.w3.org/WAI/ARIA/apg/patterns/disclosure/ | 2026-12-13 | read 1, relevant 1 | answered
  - Q-ux-04 | web | https://www.w3.org/TR/WCAG22/ (zwei Teile, Offset 0 und 100000) | 2026-12-13 | read 1, relevant 1 | answered
  - S05 | repo | src/shared/settings.ts (sidebarTabs, perFolder) | 2026-12-13 | read 1, relevant 1 | answered
  - S01 | repo | grep -rli "usability-test|nutzertest|usability test|telemetr|analytics" docs .scratch --include=*.md | 2026-12-13 | read 1, relevant 0 | no result
  - Q-ux-04 | repo | grep "sidebar-tab-|role=\"tab\"|'Work'|sidebarTabs" tests | 2026-12-13 | read 0, relevant 1 | answered
- Sources read: SidePanel.vue, SidebarViews.vue, use-sidebar-actions.ts, stores/sidebar.ts, stores/drawer.ts, use-sidebar-drawer.ts, SessionTree.vue, SessionFilters.vue, TitleBar.vue, EnvironmentView.vue (Ausschnitt), WorktreeList.vue (Kopf), StudioPanel.vue (Kopf), use-item-detail.ts, app-menu-commands.ts, commands.ts (uiCommands), search/sources/actions.ts, settings.ts, i18n de/en sidebar, de/menu, de/environment, de/workspace, GLOSSARY.md, PRODUCT.md, DESIGN.md, docs/user-flows.md, Tickets sessions/42 und app-rahmen/31, Prototyp-READMEs (worktree-management, design-studio), fensterrahmen/index.html, main@abb81a62a (vier Dateien); Web: NN/g (Tabs, lokale Navigation, vertikale Navigation, Heuristiken, Icons, Akkordeons), VS Code UI-Doku, Linear (Navigationsleitfaden, Changelog 2024-12-18), WAI-ARIA APG (Tabs, Disclosure), WCAG 2.2.
- Negative results: keine Usability-Tests, Analytics oder Nutzerinterviews zur Seitenleiste in docs/ und .scratch/ (einzige Treffer zu "usability" betreffen andere Bereiche, etwa .scratch/native-agent-sessions/ui-discovery.md mit einem Vorschlag, nicht mit Ergebnissen); kein Menübefehl, keine Tastenkombination und keine Aktion der Suche für Inbox, Workflows, Reiter Worktrees und Reiter Studio (geprüfte Stellen in UX-E06); keine Ausnahme "nur Punkt" für die Seitenleiste in DESIGN.md (grep sidebar/exception/tooltip/dot alone); linear.app/docs/conceptual-model beschreibt die Seitenleiste nicht.
- Stop: answered, 33 Suchen bzw. Pfade, etwa 45 Quellen gelesen, etwa 40 Minuten

## Findings

### UX-F01 Aufbau heute: Reiter-Umschalter mit gemischtem Inhalt
- kind: ux
- statement: [observation] Die linke Seitenleiste ist auf dem Feature-Branch (b7a743e1b, 2026-12-13) ein Umschalter mit vier Reitern „Work | Dateien | Worktrees | Studio“ (`role="tablist"`), auf main (abb81a62a) mit drei Reitern ohne Studio. Nur der Reiter „Work“ enthält die Ortszeilen „Workspace“, „Alle Sessions“, „Feature Backlog“, „Workflows“ (nur Branch, dazu bis zu drei laufende Runs) und „Inbox“ als `<nav aria-label="Ansichten">`, die den Hauptbereich wechseln (`aria-current="page"`). Darunter folgt der Session-Baum (Feature › Ticket › Session, „Ohne Ticket“, „Terminals“), darüber noch der Filter „Filter“ als `<details>`. Die Reiter „Worktrees“ und „Studio“ wechseln per Klick auf einen Eintrag ebenfalls den Hauptbereich (Worktree-Ansicht, Studio-Seite). Stand: Seitenleiste mit drei Reitern implemented-unreleased (main@abb81a62a), Reiter Studio und Zeile Workflows in-development (Branch b7a743e1b).
- evidence: UX-E01, UX-E02, UX-E03, UX-E09, UX-E13, UX-E16, UX-E29
- confidence: high
- notes: answers: Q-ux-01, S08; assumption: A-01 neutral; Beobachtung im Code, nicht in der laufenden App geprüft

### UX-F02 Schritte für die häufigsten Aufgaben
- kind: ux
- statement: [observation] Aus dem Code abgeleitete Schritte mit der Maus (Stand b7a743e1b; „+1“ = zusätzlicher Reiterwechsel, wenn ein anderer Reiter offen ist): Session wechseln: 1 Klick im Baum, +1 aus „Dateien/Worktrees/Studio“, ggf. +1 Aufklappen einer Gruppe; Tastatur Strg+Umschalt+S, Pfeile, Enter, oder Mod+F. Neue Session: „+“ neben „Alle Sessions“ öffnet den Dialog (1, +1), ohne Seitenleiste Mod+N bzw. Mod+Umschalt+N. Datei öffnen: Reiter „Dateien“ (+1), Ordner aufklappen (n), Datei (1); Tastatur Strg+Umschalt+E oder Mod+P. Feature-Board: „Feature Backlog“ (1, +1), Feature (1); Mod+Umschalt+F; ein Ticket direkt über den Ticket-Titel im Baum. Inbox: Zeile „Inbox“ (1, +1), keine Tastenkombination. Worktree: Reiter „Worktrees“ (1), Eintrag (1), keine Tastenkombination für den Reiter; Worktrees findet die Suche. Workflows (Branch): Zeile „Workflows“ (1, +1). Studio (Branch): Reiter „Studio“ (1), Prototyp (1); danach klappt die linke Leiste unter 1440 px Fensterbreite ein. Workspace: Zeile „Workspace“ (1, +1), Wechsel über „+“ oder Mod+Umschalt+L.
- evidence: UX-E01, UX-E02, UX-E03, UX-E04, UX-E06, UX-E15, UX-E16, UX-E29
- confidence: medium
- notes: answers: Q-ux-01, S02; assumption: A-01 neutral; nur aus dem Code gezählt, nicht in der laufenden App gemessen; Häufigkeit der Aufgaben unbekannt (siehe UX-F24)

### UX-F03 Orte sind nur im Reiter „Work“ sichtbar, Standard ist „Dateien“
- kind: ux
- statement: [observation] Ohne gemerkten Reiter zeigt die Seitenleiste je Ordner den Explorer (`tabOf` liefert `'explorer'`, auf main und Branch). Die Ortszeilen (Inbox mit „braucht dich“, Feature Backlog mit „n braucht dich“) stehen im `v-show`-Tabpanel „Work“ und sind im Reiter „Dateien“ nicht zu sehen und nicht als Landmark erreichbar. Was die Aufmerksamkeit braucht, ist in der Seitenleiste also nur in einem von drei bzw. vier Reitern sichtbar.
- evidence: UX-E01, UX-E02, UX-E04, UX-E09
- confidence: high
- notes: answers: Q-ux-01, S03; assumption: A-02 supports; related: UX-F05

### UX-F04 Tastenkombinationen nur für einen Teil der Orte
- kind: ux
- statement: [observation] Menü „Gehe zu“ und Suche bieten Befehle für Explorer (Mod+Umschalt+E), Sessions-Reiter (Mod+Umschalt+S), Feature Backlog (Mod+Umschalt+F), „Zurück zu den Sessions“ (Mod+Umschalt+G), nächste Session, die dich braucht (Mod+Umschalt+A), und den Workspace-Wechsel (Mod+Umschalt+L). Für Inbox, Workflows, den Reiter „Worktrees“ und den Reiter „Studio“ gibt es weder Menübefehl noch Tastenkombination noch Aktion in der Suche; SidePanel.vue sagt selbst, Worktrees und Studio „haben kein Kürzel“.
- evidence: UX-E06, UX-E01
- confidence: high
- notes: answers: Q-ux-01, Q-ux-04, S02; assumption: A-06 neutral; die Prüfung listet die durchsuchten Stellen in UX-E06

### UX-F05 Heuristik: Navigation und Inhalt in einem Reiter vermischt
- kind: ux
- statement: [inference] Nach NN/g „Tabs, Used Right“ sollen In-Page-Reiter ähnlichen Inhalt zeigen und den Nutzer am Ort lassen; „Mixing in-page and navigation tabs within one tab control will disorient users“. Der Umschalter mischt beides: „Dateien“ ist ein reiner In-Page-Inhalt, „Work“ enthält globale Orte, die den Hauptbereich wechseln, und einen Objektbaum, „Worktrees“ und „Studio“ sind Listen, deren Klick den Hauptbereich wechselt. Dazu bricht es die Regel von NN/g, dass lokale Navigation nicht auffälliger sein soll als globale: Die globalen Orte stehen unter einem Reiter, also eine Ebene tiefer als der Umschalter. Schweregrad nach eigener Einschätzung: hoch (Nielsen Nr. 4 Konsistenz, Nr. 6 Wiedererkennen statt Erinnern).
- evidence: UX-E17, UX-E18, UX-E26, UX-E01, UX-E02
- confidence: medium
- notes: answers: Q-ux-02, S08; assumption: A-01 supports; heuristische Bewertung, keine Nutzerdaten; Test: Baumtest bzw. First-Click-Test mit „Wo findest du die Inbox?“ gegen einen Prototyp mit festen Orten

### UX-F06 Reiter verbergen gleichzeitig Benötigtes: nur teilweise
- kind: ux
- statement: [inference] NN/g rät von Reitern ab, wenn Nutzer Inhalte verschiedener Reiter gleichzeitig sehen müssen. PRODUCT.md nennt als Arbeitsalltag das Ziehen von Dateien aus dem Explorer in den Chat einer Session und den Wechsel zwischen Kacheln, Vollbild, Specs und Board. Der Code zeigt aber, dass das gleichzeitige Arbeiten heute über Seitenleiste plus Hauptbereich läuft: Eine Datei aus „Dateien“ kann in eine Session im Hauptbereich gezogen werden, ohne dass der Session-Baum sichtbar sein muss. Gleichzeitig verborgen sind vor allem die Hinweise „braucht dich“ (Inbox, Feature Backlog, amber Punkte im Baum), solange „Dateien“ offen ist. A-02 ist damit für den Statusüberblick plausibel, für „Sessions und Dateien nebeneinander“ nicht belegt.
- evidence: UX-E17, UX-E14, UX-E01, UX-E03
- confidence: low
- notes: answers: Q-ux-02, S01; assumption: A-02 neutral; Test: Tagebuch oder Protokoll der Reiterwechsel über eine Woche (wie oft „Work“ ↔ „Dateien“, in welchem Moment)

### UX-F07 Studio klappt seinen eigenen Einstieg ein
- kind: ux
- statement: [observation] Das Studio (in-development, Branch b7a743e1b) wird über den Reiter „Studio“ der linken Seitenleiste betreten; auf der Studio-Seite klappt die linke Leiste unter 1440 px Fensterbreite für diesen Aufenthalt ein (`studioFoldsLeft`), der Prototyp README nennt das ausdrücklich. Die Liste der Prototypen ist im Studio damit bei üblichen Fensterbreiten nicht sichtbar, die Seite hat dafür eine eigene Tableiste.
- evidence: UX-E04, UX-E15, UX-E29
- confidence: high
- notes: answers: Q-ux-01, S05; assumption: A-07 neutral; related: UX-F08

### UX-F08 Jeder neue Bereich bringt einen Reiter oder Zeilen
- kind: risk
- statement: [inference] Die Geschichte des Codes zeigt zwei Wachstumsmuster: neue Bereiche wurden als Reiter angehängt (Worktrees, worktree-management/09; Studio, design-studio/08) oder als Zeilen über dem Baum (Workflows mit bis zu drei Run-Zeilen). Bei 200 px Mindestbreite teilen sich vier Reiter etwa 170 px; der Code erlaubt ausdrücklich gekürzte Wörter („das Wort darf kürzen“). Die Ortszeilen schieben den Baum mit jeder neuen Zeile nach unten (Branch: bis zu 8 Zeilen à 30 px vor dem Baum). Nach NN/g skaliert eine vertikale Liste besser als horizontale Reiter, aber lange Listen schieben Einträge aus dem Blick. Schweregrad mittel.
- evidence: UX-E01, UX-E02, UX-E12, UX-E16, UX-E15, UX-E19, UX-E17
- confidence: medium
- notes: answers: Q-ux-01, Q-ux-02, S07; assumption: A-03 supports; assumption: A-07 supports; die Zeilenzahl ist aus dem Template gezählt, nicht gemessen

### UX-F09 Variante „Orte oben, Inhalt darunter“
- kind: ux
- statement: [inference] Eine feste Ortsliste (Workspace, Sessions, Feature Backlog, Inbox, Workflows, Worktrees, Studio, Dateien) oben und darunter ein Inhaltsbereich, der zum gewählten Ort passt, entspricht der Trennung von stabiler globaler und kontextbezogener lokaler Navigation bei NN/g und dem Vorbild Linear (Inbox, My Issues, Workspace, Teams, Favorites in der Seitenleiste; ausblenden, umordnen und Zähler als Zahl oder Punkt, Stand Changelog 2024-12-18: available). Dafür spricht: Orte immer sichtbar, Zähler als Wort neben dem Ort, neue Bereiche als eine Zeile. Dagegen: Die Liste kostet Höhe, und es muss festgelegt werden, was unter Orten ohne eigene Liste steht (Workspace, Inbox). Bei acht Orten in einer schmalen Leiste wird die Liste selbst lang (NN/g: weniger wichtige Einträge nach unten).
- evidence: UX-E18, UX-E19, UX-E21, UX-E22, UX-E02
- confidence: medium
- notes: answers: Q-ux-02; assumption: A-04 supports; ob Nutzer das verstehen, ist nicht getestet; Test: Baumtest mit 8 Aufgaben, Variante gegen heute

### UX-F10 Variante Aktivitätsleiste (Symbolspalte wie VS Code)
- kind: ux
- statement: [inference] Eine Symbolspalte am linken Rand wie die Activity Bar von VS Code (available, Doku vom 2026-12-09: „Lets you switch between views and gives you additional context-specific indicators“) ist Entwicklern vertraut und skaliert mit vielen Bereichen. Dagegen spricht NN/g „Icon Usability“: Beschriftungen sollen immer sichtbar sein, die meisten Symbole sind mehrdeutig. Das kollidiert mit Minimaps Regel „Status immer auch als Wort“ (Zähler wie „2 braucht dich“ passen nicht in eine Symbolspalte) und kostet im schmalen Fenster und bei 200 px Mindestbreite eine weitere Spalte. Auch hier blieben Navigation und Inhalt in einer Steuerung, wenn ein Symbol eine Seite und ein anderes einen Baum öffnet.
- evidence: UX-E20, UX-E27, UX-E14, UX-E04
- confidence: medium
- notes: answers: Q-ux-02; assumption: A-04 neutral; assumption: A-09 contradicts; Gegenbeleg-Suche für diese Variante

### UX-F11 Variante einklappbare Abschnitte
- kind: ux
- statement: [inference] Abschnitte, die zugleich offen sein können (wie die Abschnitte im Explorer von VS Code; Disclosure-Muster der APG mit `aria-expanded`), würden Session-Baum und Dateien nebeneinander zeigen und A-02 direkt bedienen. NN/g rät von Akkordeons ab, wenn die Hierarchie tief ist („users can lose track of where they are“) und wenn Nutzer den meisten Inhalt brauchen. Session-Baum und Dateibaum sind beide tief und wachsen; zwei gleichzeitig offene Bäume teilen sich die Höhe und brauchen getrennte Rollbereiche. Geeignet eher für kurze Abschnitte (Orte, Worktrees, Prototypen) als für die beiden großen Bäume.
- evidence: UX-E28, UX-E24, UX-E20, UX-E13
- confidence: medium
- notes: answers: Q-ux-02; assumption: A-02 neutral; Gegenbeleg-Suche für diese Variante

### UX-F12 Variante zwei Spalten
- kind: ux
- statement: [inference] Eine schmale Ortsspalte plus eine Listenspalte (wie Mail-Programme) trennt Orte und Inhalt am deutlichsten, verträgt sich aber schlecht mit dem Rahmen: Unter 760 px ist die Seitenleiste eine Schublade (höchstens 100vw − 24 px), die Mindestbreite ist 200 px, das Studio klappt die Leiste unter 1440 px ein, und eine rechte Seitenleiste teilt sich schon die Breite mit dem Arbeitsbereich (mindestens 320 px bleiben ihm). Schweregrad des Konflikts: hoch für kleine Fenster.
- evidence: UX-E04, UX-E10, UX-E19
- confidence: medium
- notes: answers: Q-ux-02, Q-ux-04; assumption: A-04 neutral; ohne Messung der realen Fensterbreiten der Nutzer

### UX-F13 Variante objektzentriert
- kind: ux
- statement: [inference] Ein Baum nach Objekten (Feature › Ticket › Sessions, Worktree) passt zum Domänenmodell: Der Session-Baum ordnet schon heute nach Feature und Ticket, und ein Worktree hat laut GLOSSARY ein Ticket oder Feature als Besitzer. Dateien, Inbox (Chats mit Agenten, keine Sessions) und Studio passen nicht in diesen Baum, und eine tiefe Hierarchie erschwert die Orientierung (NN/g Akkordeons). Als Inhalt unter dem Ort „Sessions“ ist sie stark, als einzige Struktur der Leiste nicht.
- evidence: UX-E07, UX-E13, UX-E28
- confidence: medium
- notes: answers: Q-ux-02; assumption: A-04 neutral

### UX-F14 Empfehlung: feste Orte mit Wörtern, ein Inhaltsbereich, Bäume als Inhalt
- kind: ux
- statement: [recommendation] Für den Clickdummy die Variante „Orte oben, Inhalt darunter“ (UX-F09) als Hauptkandidat bauen: Orte als beschriftete Zeilen mit Zähler als Wort, immer sichtbar, in fester Reihenfolge (WCAG 3.2.3); darunter genau ein Inhaltsbereich, der dem gewählten Ort folgt (Sessions: Session-Baum; Dateien: Explorer; Worktrees: Liste; Studio: Prototypen; Feature Backlog: Features mit „braucht dich“); seltene Orte am Ende oder ausblendbar wie bei Linear. Einklappbare Abschnitte (UX-F11) nur für kurze Listen. Als Gegenkandidat die heutige Leiste mit nur zwei Reitern (Sessions | Dateien) und Orten über dem Umschalter mitbauen, damit der Baumtest eine kleine Änderung gegen den Neubau stellt.
- evidence: UX-E18, UX-E17, UX-E21, UX-E25
- confidence: low
- notes: answers: Q-ux-02; assumption: A-04 untested; related: UX-F05, UX-F09, UX-F11; Test: Baumtest und First-Click-Test mit beiden Varianten, Erfolg und Zeit je Aufgabe

### UX-F15 Bezeichnungen widersprechen sich zwischen UI, Glossar, Menü und Doku
- kind: ux
- statement: [observation] Stand b7a743e1b: Der Reiter heißt in der UI „Work“ (de und en), im GLOSSARY „Sessions“ („Der Reiter **Sessions** der Seitenleiste“), im Menü „Gehe zu → Sessions“ und in docs/user-flows.md „Sessions“. Der Datei-Reiter heißt „Dateien“/„Files“, im Glossar, im Menü und in user-flows.md „Explorer“. Die Zeile heißt „Workspace“ (`environment.pane.workspace`), nicht „Arbeitsbereich“ wie im Paket; „Arbeitsbereich“ steht im Glossar unter Worktree auf der _Avoid_-Liste, im Code aber in Kommentaren für den Hauptbereich. Die Zeile heißt „Feature Backlog“, nicht „Features“; das Glossar nennt „Features“ als zu vermeidenden Seitennamen und beschreibt das Feature Backlog als „gleichnamigen Reiter der Seitenleiste“, obwohl es eine Zeile im Reiter „Work“ ist. „Alle Sessions“ öffnet das Raster, das Menü nennt den Weg dorthin „Zurück zu den Sessions“, Glossar-Einträge sprechen von „Raster“ und „Session-Übersicht“. Die Gruppe der Zeilen heißt für Vorleser „Ansichten“/„Views“. docs/user-flows.md beschreibt noch „Explorer | Sessions“, „Datei suchen“ im Explorer und eine Lupe im Explorer.
- evidence: UX-E05, UX-E07, UX-E08, UX-E02
- confidence: high
- notes: answers: Q-ux-03, S08; assumption: A-04 neutral

### UX-F16 Heuristik: mehrdeutige Bezeichnungen
- kind: ux
- statement: [inference] Nach Nielsen Nr. 4 („Users should not have to wonder whether different words ... mean the same thing“) und WCAG 3.2.4 (gleiche Funktion, gleiche Bezeichnung) sind mehrdeutig: (1) „Work“ ist ein englisches Wort in der deutschen UI und sagt nicht, dass der Reiter Sessions und Orte enthält; (2) „Workspace“ und „Alle Sessions“ führen beide zu Session-Ansichten im Hauptbereich (Felder bzw. Raster), der Unterschied steht nirgends in der Zeile; (3) „Dateien“ vs. „Explorer“ für denselben Ort; (4) „Sessions“ (Reiter laut Menü) vs. „Alle Sessions“ (Zeile) vs. „Zurück zu den Sessions“; (5) „Workspace“ kollidiert mit der Glossar-Regel, dass die Umgebung nie „Workspace“ heißt, nur als Ansicht. Schweregrad: mittel, für Vorleser höher, weil Menü-Kürzel und `aria-keyshortcuts` an einem Reiter hängen, der anders heißt als der Menüeintrag.
- evidence: UX-E26, UX-E25, UX-E05, UX-E07
- confidence: medium
- notes: answers: Q-ux-03; assumption: A-04 supports; Test: Benennungstest (Nutzer ordnen Bezeichnungen Screenshots der Zielansichten zu)

### UX-F17 Empfehlung: Namen der Orte aus dem Glossar, eine Entscheidung je Ort
- kind: ux
- statement: [recommendation] Vor dem Clickdummy je Ort einen Namen festlegen und Glossar, Katalog, Menü „Gehe zu“ und user-flows.md angleichen: „Sessions“ für den Session-Baum statt „Work“; entweder „Dateien“ oder „Explorer“ (die UI nutzt „Dateien“ schon im Reiter und in der Suche); „Feature Backlog“ (Glossar), „Inbox“, „Workflows“, „Worktrees“, „Studio“ wie im Glossar; „Workspace“ nur für die Felder-Ansicht und das Raster einheitlich benennen (heute „Alle Sessions“/„Raster“/„Session-Übersicht“/„Zurück zu den Sessions“). Die Umgebung bleibt im sichtbaren Text „Ordner“.
- evidence: UX-E07, UX-E05
- confidence: medium
- notes: answers: Q-ux-03; related: UX-F15, UX-F16

### UX-F18 Barrierefreiheit heute: solide Grundlage
- kind: ux
- statement: [observation] Stand b7a743e1b: Der Umschalter folgt dem APG-Muster Tabs (wandernder Tabindex, ← → Pos1 Ende, automatische Aktivierung, `aria-selected`, `aria-controls`, `aria-keyshortcuts` für zwei Reiter, Rahmen in `forced-colors`). Session-Baum und Explorer sind `role="tree"` mit wanderndem Tabindex, Worktrees und Studio eine Tab-Stelle mit ↑/↓. Die Ortszeilen sind Knöpfe in `<nav>` mit `aria-current="page"`; die „+“-Knöpfe sind 26 × 26 px (über WCAG 2.5.8, 24 px) mit `aria-label`. Schublade unter 760 px: geöffnet geht der Fokus in den Baum des offenen Reiters, der Rest ist `inert`, Esc schließt, der Knopf trägt `aria-expanded`/`aria-controls`; Aktionen schließen die Schublade, Session oder Datei geben den Fokus an den Hauptbereich. Einklappen im breiten Fenster setzt den Fokus auf den Knopf; Strg+Umschalt+E/S klappen wieder auf. Der Breitengriff ist `role="separator"` mit Tastatur. Nicht in der laufenden App mit Vorleser geprüft.
- evidence: UX-E01, UX-E02, UX-E10, UX-E11, UX-E13, UX-E16, UX-E23
- confidence: high
- notes: answers: Q-ux-04, S06; assumption: A-06 neutral

### UX-F19 Barrierefreiheit: Lücken und Risiken für den Umbau
- kind: risk
- statement: [inference] Gegen WCAG 2.2 und APG: (a) 1.3.1/2.4.1 – die Landmark „Ansichten“ liegt in einem Tabpanel und fehlt, solange ein anderer Reiter offen ist; eine feste Ortsliste wäre immer als `nav` erreichbar. (b) 2.1.1 – Inbox, Workflows, Worktrees und Studio sind nur über Tab-Wege erreichbar, ohne Kürzel (UX-F04). (c) 3.2.3 – eine Ortsliste muss überall in derselben Reihenfolge stehen, auch in Schublade und im Studio. (d) Die heutigen Kürzel Mod+Umschalt+E/S hängen an Reitern; fallen Reiter weg, müssen sie auf Orte zeigen, sonst bricht Muskelgedächtnis und `docs/user-flows.md`. (e) Session-Zeilen zeigen den Status nur als Punkt, das Wort steht in `aria-label` und Tooltip; Ticket sessions/42 sagt, DESIGN.md halte diese Ausnahme fest, DESIGN.md enthält aber nur „A status colour never appears alone“ ohne Ausnahme – ein Neubau muss das entscheiden (A-09). (f) 4.1.3 – Zähler wie „braucht dich“ ändern sich ohne Ansage; ob das so bleiben soll, ist offen. (g) Wechselt der Inhaltsbereich mit dem Ort, darf der Fokus nicht verloren gehen (2.4.3); heute regelt `focusTree` das je Reiter.
- evidence: UX-E25, UX-E23, UX-E01, UX-E02, UX-E06, UX-E11, UX-E14
- confidence: medium
- notes: answers: Q-ux-04, S06; assumption: A-06 untested; assumption: A-09 neutral; related: UX-F18

### UX-F20 Empfehlung: Abnahmekriterien für Tastatur, Vorleser, Schublade und Einklappen
- kind: scope
- statement: [recommendation] Für den Umbau als Mindestkriterien festhalten: jede Ortszeile als Knopf oder Link in einer immer vorhandenen `nav` mit `aria-current="page"`; ein Kürzel oder Suchbefehl für jeden Ort, Mod+Umschalt+E/S/F behalten ihre Bedeutung (Dateien, Sessions, Feature Backlog); einklappbare Abschnitte nach APG Disclosure (`aria-expanded`), Bäume weiter `role="tree"`; in der Schublade gleiche Reihenfolge, Fokus beim Öffnen in den Inhalt des gewählten Orts, Aktionen schließen sie wie heute; Einklappen gibt den Fokus an den Knopf; Status als Wort neben jedem Zähler; der gemerkte Reiter je Ordner (`sidebarTabs`) wird auf den neuen Ort abgebildet. E2E- und Komponententests, die Reiter und `sidebar-tab-*` ansprechen (mindestens 10 E2E-Dateien und SidePanel.test.ts), müssen mitwandern.
- evidence: UX-E23, UX-E24, UX-E25, UX-E10, UX-E06, UX-E30
- confidence: medium
- notes: answers: Q-ux-04, S06; related: UX-F18, UX-F19

### UX-F21 Zustände: leer, Fehler, kein Git, eingeklappt, gemerkte Wahl
- kind: ux
- statement: [observation] Die Seitenleiste kennt heute: leerer Session-Baum („In diesem Ordner laufen keine Sessions.“ mit ruhigem Knopf „Neue Session“), Zeile mit Grund und „Erneut versuchen“, wenn eine Session sich nicht öffnen lässt (für Vorleser über `role="alert"` und `aria-describedby`), „Kein Git“ und „Keine Worktrees“ im Reiter Worktrees, Zähler, die fehlen, solange die Sessions nicht geladen sind (`sessionCount` undefined), eingeklappt, Schublade, im Studio eingeklappt. Der gemerkte Reiter je Ordner wird mit einem Valibot-Picklist-Schema gelesen; ein Neubau mit anderen Werten braucht eine Abbildung der alten Werte, sonst fällt der Eintrag auf den Standard zurück.
- evidence: UX-E11, UX-E13, UX-E16, UX-E02, UX-E04, UX-E30
- confidence: medium
- notes: answers: S05; assumption: A-05 neutral; Verhalten bei ungültigen Einträgen von `perFolder` nur aus dem Schema gelesen, nicht getestet

### UX-F22 Empfehlung: Zustände des neuen Aufbaus
- kind: scope
- statement: [recommendation] Für jeden Ort im Clickdummy die Zustände durchspielen: leer (ruhiger Text plus eine Aktion), lädt (Zähler fehlt statt „0“), Fehler mit Grund und „Erneut versuchen“, „braucht dich“ als Wort, Ort im eingeklappten Zustand und in der Schublade, Studio unter 1440 px, Ort ohne Inhaltsliste (Workspace, Inbox: was steht darunter?).
- evidence: UX-E11, UX-E02
- confidence: medium
- notes: answers: S05; related: UX-F21

### UX-F23 Kognitive Last und Einstieg
- kind: ux
- statement: [inference] Heute muss man sich merken, dass Inbox, Feature Backlog und Workflows im Reiter „Work“ stehen, Worktrees und Studio aber eigene Reiter sind, und dass die Seitenleiste je Ordner einen anderen Reiter zeigt (Nielsen Nr. 6). Ein neuer Ordner öffnet im Explorer, also ohne die Orte (UX-F03). Eine feste Ortsliste nutzt vorhandene Begriffe (Glossar) und braucht keinen neuen; neu wäre nur die Regel „der Inhalt folgt dem Ort“. Gute Vorgabe: beim ersten Öffnen eines Ordners „Sessions“ statt „Dateien“, falls die Orte nicht ohnehin immer sichtbar sind.
- evidence: UX-E26, UX-E04, UX-E07, UX-E01
- confidence: low
- notes: answers: S03, S04, S07; assumption: A-04 supports; Test: Erstnutzer-Test mit fünf Aufgaben ohne Einführung

### UX-F24 Ob die Probleme Nutzer wirklich treffen, ist unbelegt
- kind: ux
- statement: [unknown] Es gibt keine Usability-Tests, Analytics oder Interviews zur Seitenleiste; wie oft Nutzer Reiter wechseln, welche Aufgaben am häufigsten sind und ob sie sich verirren, ist unbekannt. Alle Aussagen zu Nutzerverhalten in dieser Datei sind Hypothesen oder heuristische Urteile; die einzige Stimme ist die des Product Owners (E-004).
- evidence: none
- confidence: unknown
- notes: answers: S01, Q-ux-01; searched: grep -rli "usability-test|nutzertest|usability test|telemetr|analytics" in docs/ und .scratch/ (ohne dieses Dossier), 2026-12-13, no relevant result; assumption: A-01 untested; assumption: A-02 untested; assumption: A-03 untested

### UX-F25 Arbeitsablauf: wo die Seitenleiste den Nutzer trifft
- kind: ux
- statement: [hypothesis] Die Seitenleiste wird vor allem beim Wechsel zwischen laufenden Sessions und beim Reagieren auf „braucht dich“ gebraucht (PRODUCT.md: „sees at once what needs them ... picks up exactly there“), seltener zum Öffnen von Dateien, die auch Mod+P findet. Wenn das stimmt, gehören Sessions und „braucht dich“ an die immer sichtbare Stelle und Dateien in den Inhaltsbereich. Prüfbar mit Protokoll der Seitenleisten-Aktionen (lokal, mit Einwilligung) oder Tagebuchstudie über eine Woche.
- evidence: UX-E14, UX-E06
- confidence: low
- notes: answers: S01; assumption: A-02 untested; related: UX-F06

## Evidence candidates

### UX-E01
- title: SidePanel.vue, Reiter-Umschalter der Seitenleiste
- source_url: repo:src/renderer/src/components/frame/SidePanel.vue@b7a743e1b
- source_type: source-code
- publisher: Minimap
- published: 2026-12-13
- retrieved: 2026-12-13
- evidence_class: research-observation
- origin_key: repo:src/renderer/src/components/frame/SidePanel.vue@b7a743e1b
- duplicate_of: none
- confidence: high
- status: current
- iteration: ITER-01
- observed: Z. 81 `const TABS = ['sessions', 'explorer', 'worktrees', 'studio']`; Z. 85 „Kürzel haben nur Explorer und Sessions“; Z. 91-107 Pfeiltasten, Pos1/Ende, Fokus folgt dem Reiter; Z. 131-147 `role="tablist"`, `role="tab"`, `aria-selected`, `aria-controls`, `aria-keyshortcuts`; Z. 149-223 vier `role="tabpanel"` mit `v-show`; `SidebarViews` nur im Slot `above-tree` des Panels „sessions“; Z. 263 „Vier Reiter in der schmalsten Leiste: wenig Rand, das Wort darf kürzen.“
- interpretation: Orte und Session-Baum teilen sich einen Reiter; Worktrees und Studio sind eigene Reiter ohne Kürzel.
- limitations: Code gelesen, App nicht ausgeführt.

### UX-E02
- title: SidebarViews.vue, Ortszeilen über dem Session-Baum
- source_url: repo:src/renderer/src/components/frame/SidebarViews.vue@b7a743e1b
- source_type: source-code
- publisher: Minimap
- published: 2026-12-13
- retrieved: 2026-12-13
- evidence_class: research-observation
- origin_key: repo:src/renderer/src/components/frame/SidebarViews.vue@b7a743e1b
- duplicate_of: none
- confidence: high
- status: current
- iteration: ITER-01
- observed: `<nav class="views" :aria-label="t.sidebar.nav.label">` mit Zeilen Workspace (Zahl der Felder, „+“ öffnet Workspace-Wechsel), Alle Sessions (Zahl, „+“ „Neue Session mit Optionen …“), Feature Backlog („n braucht dich“ oder Zahl, „+“ „Neues Feature …“), Workflows („+“), bis zu drei Run-Zeilen mit Statuswort, Inbox (Punkt plus „n braucht dich“ oder Zahl, Slot „Alle zuklappen“); `aria-current="page"` nach `place`; `.view-add` 26 × 26 px; `.view-row` min-height 30px.
- interpretation: Globale Orte mit Zählern als Wort, aber nur im Reiter „Work“.
- limitations: Code gelesen; Zeile Workflows nur auf dem Branch.

### UX-E03
- title: use-sidebar-actions.ts, was Seitenleiste und Bäume auslösen
- source_url: repo:src/renderer/src/composables/use-sidebar-actions.ts@b7a743e1b
- source_type: source-code
- publisher: Minimap
- published: 2026-12-13
- retrieved: 2026-12-13
- evidence_class: research-observation
- origin_key: repo:src/renderer/src/composables/use-sidebar-actions.ts@b7a743e1b
- duplicate_of: none
- confidence: high
- status: current
- iteration: ITER-01
- observed: `features()` → `navigation.showFeatures()`; `workflows()`, `inbox()`, `openWorktree()` navigieren mit `[{type:'park'}, …]`; `allSessions()` ins Raster; `newSessionDialog()` ins Raster und Dialog; `openedFile` schließt die Schublade mit Fokus in den Arbeitsbereich; „Im schmalen Fenster schließt jede Aktion die Schublade.“
- interpretation: Zeilen und Listen der Seitenleiste wechseln den Hauptbereich; Grundlage der Schrittzählung.
- limitations: Code gelesen, nicht ausgeführt.

### UX-E04
- title: stores/sidebar.ts, gemerkter Reiter, Einklappen, Studio
- source_url: repo:src/renderer/src/stores/sidebar.ts@b7a743e1b
- source_type: source-code
- publisher: Minimap
- published: 2026-12-13
- retrieved: 2026-12-13
- evidence_class: research-observation
- origin_key: repo:src/renderer/src/stores/sidebar.ts@b7a743e1b
- duplicate_of: none
- confidence: high
- status: current
- iteration: ITER-01
- observed: „Der Reiter eines Ordners; ohne gemerkten der Explorer.“ `return tabs.value[folder] ?? 'explorer'`; „Das Studio klappt die linke Seitenleiste für sich ein (design-studio/16, N6).“; rechte Leiste lässt dem Arbeitsbereich 320 px.
- interpretation: Standard ist „Dateien“; Studio blendet die linke Leiste aus.
- limitations: Schwelle 1440 px aus dem README des Prototyps und dem Kommentar in SidePanel/stores, `studioFoldsLeft` nicht im Detail gelesen.

### UX-E05
- title: UI-Texte de/en der Seitenleiste, des Menüs und des Feldes
- source_url: repo:src/shared/i18n/de/sidebar.ts@b7a743e1b
- source_type: source-code
- publisher: Minimap
- published: 2026-12-13
- retrieved: 2026-12-13
- evidence_class: research-observation
- origin_key: repo:src/shared/i18n/de/sidebar.ts@b7a743e1b
- duplicate_of: none
- confidence: high
- status: current
- iteration: ITER-01
- observed: de/sidebar.ts `tabs: { sessions: 'Work', explorer: 'Dateien', worktrees: 'Worktrees', studio: 'Studio' }`, `nav: { label: 'Ansichten', allSessions: 'Alle Sessions', features: 'Feature Backlog', … }`; en/sidebar.ts `tabs: { sessions: 'Work', explorer: 'Files', … }`, `nav.label: 'Views'`; de/menu.ts `go: { backToGrid: 'Zurück zu den Sessions', features: 'Feature Backlog', explorer: 'Explorer', sessions: 'Sessions', … }`; de/environment.ts Z. 309 unter `pane`: `workspace: 'Workspace'`; de/workspace.ts `switch: 'Workspace wechseln'`.
- interpretation: Sichtbare Namen weichen vom Glossar und vom Menü ab.
- limitations: Mehrere Katalogdateien unter einem Kandidaten; Pfade im observed genannt.

### UX-E06
- title: Befehle, Kürzel und Aktionen der Suche (Prüfung auf fehlende Orte)
- source_url: repo:src/shared/app-menu-commands.ts@b7a743e1b
- source_type: source-code
- publisher: Minimap
- published: 2026-12-13
- retrieved: 2026-12-13
- evidence_class: research-observation
- origin_key: repo:src/shared/app-menu-commands.ts@b7a743e1b
- duplicate_of: none
- confidence: high
- status: current
- iteration: ITER-01
- observed: Geprüft am 2026-12-13 auf b7a743e1b: src/shared/app-menu-commands.ts (go-backToGrid Mod+Shift+G, go-features Mod+Shift+F, go-explorer Mod+Shift+E, go-sessions Mod+Shift+S, go-nextNeedsYou Mod+Shift+A, new-session Mod+N, new-session-dialog Mod+Shift+N, sidebar-toggle ohne Kürzel), src/shared/commands.ts (uiCommands, u. a. workspace-switcher Mod+Shift+L, app-search Mod+K, sessions-search Mod+F, inbox-search nur im Bereich inbox), src/renderer/src/frame/go-commands.ts, src/renderer/src/search/sources/actions.ts (Aktionen aus dem Register). Grep nach inbox, workflow, worktree, studio: kein Befehl, der Inbox, Workflows, den Reiter Worktrees oder den Reiter Studio öffnet.
- interpretation: Vier Orte sind nur über die Seitenleiste erreichbar.
- limitations: Andere Wege (Klick im Raster, Benachrichtigungen im Fenster) nicht vollständig geprüft; Worktrees als Objekte findet die Suche (search/sources/worktrees.ts).

### UX-E07
- title: GLOSSARY.md, Begriffe zu Orten der Seitenleiste
- source_url: repo:GLOSSARY.md@b7a743e1b
- source_type: internal-doc
- publisher: Minimap
- published: 2026-12-13
- retrieved: 2026-12-13
- evidence_class: research-observation
- origin_key: repo:GLOSSARY.md@b7a743e1b
- duplicate_of: none
- confidence: high
- status: current
- iteration: ITER-01
- observed: Umgebung: „Im sichtbaren Text der Oberfläche heißt sie überall **Ordner**“, _Avoid_: Workspace; Worktree: „_Avoid_: Arbeitsbereich, Workspace, Sandbox“, Besitzer ist Ticket oder Feature; Feature Backlog: „erreichbar über den gleichnamigen Reiter der Seitenleiste … Früher hieß die Seite „Features“. _Avoid_: Features (als Name der Seite)“; Session-Baum: „Der Reiter **Sessions** der Seitenleiste … Daneben der Reiter **Explorer**.“; Workspace: „„Workspace“ über „Alle Sessions“ zeigt die Zahl der Felder“.
- interpretation: Glossar nennt die Reiter „Sessions“ und „Explorer“, nicht „Work“ und „Dateien“; „Arbeitsbereich“ ist ein zu vermeidendes Wort.
- limitations: Glossar ist Soll, nicht Ist.

### UX-E08
- title: docs/user-flows.md, Abschnitt 16a und Tastenkürzel
- source_url: repo:docs/user-flows.md@b7a743e1b
- source_type: internal-doc
- publisher: Minimap
- published: 2026-12-13
- retrieved: 2026-12-13
- evidence_class: research-observation
- origin_key: repo:docs/user-flows.md@b7a743e1b
- duplicate_of: none
- confidence: high
- status: current
- iteration: ITER-01
- observed: Z. 255 „Oben in der Seitenleiste schaltet **Explorer | Sessions** zwischen Datei-Baum und Session-Baum um; **Alle zuklappen** steht im Explorer rechts neben **Datei suchen**“; Z. 376-377 Kürzel „Seitenleiste: Reiter **Explorer**“, „Reiter **Sessions**“; Sitemap ohne Inbox, Feature Backlog, Worktrees, Studio.
- interpretation: Die Doku der Abläufe ist hinter dem Stand der UI zurück.
- limitations: Nur die genannten Abschnitte gelesen.

### UX-E09
- title: Seitenleiste auf main
- source_url: repo:src/renderer/src/components/frame/SidePanel.vue@abb81a62a
- source_type: source-code
- publisher: Minimap
- published: 2026-12-13
- retrieved: 2026-12-13
- evidence_class: research-observation
- origin_key: repo:src/renderer/src/components/frame/SidePanel.vue@abb81a62a
- duplicate_of: none
- confidence: high
- status: current
- iteration: ITER-01
- observed: `git show main:…SidePanel.vue` Z. 83 `const TABS = ['sessions', 'explorer', 'worktrees']`; main SidebarViews.vue ohne „workflows“ (0 Treffer), mit Workspace, Alle Sessions, Feature Backlog, Inbox; main i18n `tabs: { sessions: 'Work', explorer: 'Dateien', worktrees: 'Worktrees' }`; main stores/sidebar.ts `?? 'explorer'`.
- interpretation: Auf main (implemented-unreleased) drei Reiter; Studio und Workflows nur auf dem Branch (in-development).
- limitations: Keine Release-Tags; „released“ gibt es nicht.

### UX-E10
- title: Schublade und Einklappen (use-sidebar-drawer.ts, drawer.ts, TitleBar.vue, EnvironmentView.vue)
- source_url: repo:src/renderer/src/composables/use-sidebar-drawer.ts@b7a743e1b
- source_type: source-code
- publisher: Minimap
- published: 2026-12-13
- retrieved: 2026-12-13
- evidence_class: research-observation
- origin_key: repo:src/renderer/src/composables/use-sidebar-drawer.ts@b7a743e1b
- duplicate_of: none
- confidence: high
- status: current
- iteration: ITER-01
- observed: „im schmalen Fenster (bis 760 px) eine Schublade, im breiten eine Spalte, die sich einklappen lässt“; Schublade „höchstens bis 24 px vor den Rand“; `toggleSidebar` setzt den Fokus in den Baum des offenen Reiters; Esc schließt; beim Einklappen geht der Fokus auf den Knopf; TitleBar: Knopf mit `aria-controls="environment-explorer"`, `aria-expanded`, „Solange die Schublade offen ist, ist alles außer ihrem Knopf `inert`“; EnvironmentView: `<aside id="environment-explorer" :aria-label="t.sidebar.label">`.
- interpretation: Gute Grundlage für Tastatur und Fokus, an Reiter gebunden (`focusCurrent`).
- limitations: Nicht in der App mit Vorleser geprüft.

### UX-E11
- title: Ticket sessions/42, Session-Baum in der Seitenleiste
- source_url: tracker:.scratch/sessions/issues/42-session-baum-in-der-seitenleiste.md
- source_type: issue-tracker
- publisher: Minimap
- published: unknown
- retrieved: 2026-12-13
- evidence_class: research-observation
- origin_key: tracker:.scratch/sessions/issues/42-session-baum-in-der-seitenleiste.md
- duplicate_of: none
- confidence: high
- status: current
- iteration: ITER-01
- observed: „Session-Zeilen zeigen Titel und rechts nur den Status-Punkt … Das Status-Wort steht im `aria-label` und im Tooltip. … DESIGN.md hält diese Ausnahme von „The Word Beside the Colour Rule“ für die Seitenleiste fest.“; „Strg+Umschalt+S ersetzt „Session wechseln““; leerer Ordner „In diesem Ordner laufen keine Sessions.“; Fehlerzeile „Grund und „Erneut versuchen““; Schublade „Geöffnet bekommt sie den Fokus, der Rest ist `inert`“.
- interpretation: Belegt Entscheidungen zu Status nur als Punkt, Kürzeln und Zuständen.
- limitations: Ticket in stage verify; Suchfeld inzwischen durch suche/07 entfernt.

### UX-E12
- title: Ticket app-rahmen/31, Seitenleiste unter der Titelzeile
- source_url: tracker:.scratch/app-rahmen/issues/31-seitenleiste-unter-der-titelzeile.md
- source_type: issue-tracker
- publisher: Minimap
- published: unknown
- retrieved: 2026-12-13
- evidence_class: research-observation
- origin_key: tracker:.scratch/app-rahmen/issues/31-seitenleiste-unter-der-titelzeile.md
- duplicate_of: none
- confidence: high
- status: current
- iteration: ITER-01
- observed: „Reiter: Explorer und Sessions als ein Schalter über die volle Breite“; „Nicht in diesem Ticket: Die flache Liste „Alle Sessions / Features / Aktiv / Beendet“ aus dem Dummy. Sie war nur Platzhalter; der Session-Baum bleibt.“; Status resolved.
- interpretation: Der Umschalter war für zwei Reiter gedacht; die Ortszeilen kamen später hinzu.
- limitations: Historie nur aus diesem Ticket, nicht aus git log.

### UX-E13
- title: SessionTree.vue, Aufbau des Reiters „Work“
- source_url: repo:src/renderer/src/components/sessions/SessionTree.vue@b7a743e1b
- source_type: source-code
- publisher: Minimap
- published: 2026-12-13
- retrieved: 2026-12-13
- evidence_class: research-observation
- origin_key: repo:src/renderer/src/components/sessions/SessionTree.vue@b7a743e1b
- duplicate_of: none
- confidence: high
- status: current
- iteration: ITER-01
- observed: Template: `SessionFilters` (details/summary), `<slot name="above-tree" />`, `.scroller` mit `role="alert"` für Fehler, `SessionTreeEmpty`, `<ul role="tree" :aria-label="t.sidebar.sessions">`; Kommentar: „Ganz unten stehen die Shells des Fensters unter „Terminals““.
- interpretation: Reihenfolge Filter → Orte → Baum in einem Rollbereich-Gefüge.
- limitations: Teile der Datei (Zeilen 140-348) nicht gelesen.

### UX-E14
- title: PRODUCT.md und DESIGN.md, Grundsätze
- source_url: repo:PRODUCT.md@b7a743e1b
- source_type: internal-doc
- publisher: Minimap
- published: 2026-12-13
- retrieved: 2026-12-13
- evidence_class: research-observation
- origin_key: repo:PRODUCT.md@b7a743e1b
- duplicate_of: none
- confidence: high
- status: current
- iteration: ITER-01
- observed: PRODUCT.md: „Success means a developer sees at once what needs them … picks up exactly there“; „The developer switches between watching tiles, typing into a session in full screen, reading Markdown specs, dragging files from the explorer into a session's chat, and moving tickets on the board.“; „Calm, not intrusive.“ DESIGN.md Z. 151: „A status colour never appears alone: the status word … is always on screen with it“; grep nach sidebar/exception/tooltip/dot alone in DESIGN.md: keine Ausnahme für die Seitenleiste.
- interpretation: Grundsätze für Status als Wort; die in sessions/42 genannte Ausnahme ist in DESIGN.md nicht zu finden.
- limitations: PRODUCT.md ist eine Selbstbeschreibung, keine Nutzerforschung.

### UX-E15
- title: README des Clickdummys Design Studio
- source_url: repo:.scratch/design-studio/prototype/design-studio/README.md@b7a743e1b
- source_type: internal-doc
- publisher: Minimap
- published: 2026-12-13
- retrieved: 2026-12-13
- evidence_class: research-observation
- origin_key: repo:.scratch/design-studio/prototype/design-studio/README.md@b7a743e1b
- duplicate_of: none
- confidence: high
- status: current
- iteration: ITER-01
- observed: „Im Studio ist die linke Seitenleiste eingeklappt (Symbol links in der Titelzeile; ab 1440 px offen).“; „**Reiter „Studio“** (linke Seitenleiste, Q17): Prototypen mit Quelle, Session und Zahl offener Rückmeldungen“.
- interpretation: Studio-Einstieg und Einklappen kollidieren.
- limitations: Prototyp, nicht die App.

### UX-E16
- title: Reiter Worktrees (WorktreeList.vue und README des Clickdummys)
- source_url: repo:src/renderer/src/components/sessions/WorktreeList.vue@b7a743e1b
- source_type: source-code
- publisher: Minimap
- published: 2026-12-13
- retrieved: 2026-12-13
- evidence_class: research-observation
- origin_key: repo:src/renderer/src/components/sessions/WorktreeList.vue@b7a743e1b
- duplicate_of: none
- confidence: high
- status: current
- iteration: ITER-01
- observed: Kommentar: „Der Reiter „Worktrees“ der Seitenleiste … Ohne Git steht „Kein Git“. Ein Suchfeld hat der Reiter nicht mehr … Die Liste ist eine Tab-Stelle: ↑/↓, Pos1/Ende wandern, Enter öffnet die Ansicht, Umschalt+F10 … das Menü“; README worktree-management: „Ein Klick auf einen Worktree öffnet rechts seine Ansicht: seine Sessions“.
- interpretation: Auch dieser Reiter navigiert den Hauptbereich.
- limitations: Nur Kopf und Tastenbehandlung gelesen.

### UX-E17
- title: NN/g, Tabs, Used Right
- source_url: https://www.nngroup.com/articles/tabs-used-right/
- source_type: research-publication
- publisher: Nielsen Norman Group
- published: 2024-08-02
- retrieved: 2026-12-13
- evidence_class: verified-fact
- origin_key: https://nngroup.com/articles/tabs-used-right/
- duplicate_of: none
- confidence: medium
- status: current
- iteration: ITER-01
- observed: „In-page tabs should have similar content and keep users where they are.“ „Navigation tabs should have dissimilar content and navigate users away from the current page.“ „Mixing in-page and navigation tabs within one tab control will disorient users.“ Reiter nicht verwenden, wenn Nutzer Inhalte verschiedener Reiter gleichzeitig sehen müssen („users must repeatedly switch between tabs to compare or reference information“). „Tab labels should usually be 1-2 words.“
- interpretation: Heuristische Grundlage gegen den gemischten Umschalter.
- limitations: Über ein zusammenfassendes Abrufwerkzeug gelesen; Zitate sind kurz gehalten und könnten leicht abweichen; Richtlinie, keine Studie zu Desktop-Apps.

### UX-E18
- title: NN/g, Local Navigation Is a Valuable Orientation and Wayfinding Aid
- source_url: https://www.nngroup.com/articles/local-navigation/
- source_type: research-publication
- publisher: Nielsen Norman Group
- published: 2021-07-04
- retrieved: 2026-12-13
- evidence_class: verified-fact
- origin_key: https://nngroup.com/articles/local-navigation/
- duplicate_of: none
- confidence: medium
- status: current
- iteration: ITER-01
- observed: „Local navigation is a type of navigation that is contextual to the user’s current location“; „The global navigation is stable — users can expect that it will remain the same throughout the site.“; „local navigation should not be more salient than the global navigation.“; „Visual hierarchy should reflect information hierarchy.“
- interpretation: Stützt feste Orte oben und kontextbezogenen Inhalt darunter.
- limitations: Für Websites geschrieben; Übertragung auf eine Desktop-Seitenleiste ist eigene Ableitung. Abruf über zusammenfassendes Werkzeug.

### UX-E19
- title: NN/g, Left-Side Vertical Navigation on Desktop
- source_url: https://www.nngroup.com/articles/vertical-nav/
- source_type: research-publication
- publisher: Nielsen Norman Group
- published: 2021-05-16
- retrieved: 2026-12-13
- evidence_class: verified-fact
- origin_key: https://nngroup.com/articles/vertical-nav/
- duplicate_of: none
- confidence: medium
- status: current
- iteration: ITER-01
- observed: „Vertical navigation is an excellent choice for sites where the navigation is likely to grow in the future.“; „visual search in a list is more efficient if the list is vertical than if it is horizontal“; Nachteil: vertikale Navigation „takes up more space“, lange Menüs schieben Einträge aus dem Blick.
- interpretation: Vertikale Ortsliste skaliert besser als horizontale Reiter.
- limitations: Websites; Abruf über zusammenfassendes Werkzeug.

### UX-E20
- title: VS Code, User Interface (Activity Bar, Primary Side Bar)
- source_url: https://code.visualstudio.com/docs/getstarted/userinterface
- source_type: first-party-docs
- publisher: Microsoft
- published: 2026-12-09
- retrieved: 2026-12-13
- evidence_class: verified-fact
- origin_key: https://code.visualstudio.com/docs/getstarted/userinterface
- duplicate_of: none
- confidence: high
- status: current
- iteration: ITER-01
- observed: Activity Bar: „Located on the far left-hand side“, „Lets you switch between views and gives you additional context-specific indicators“; Primary Side Bar: „Contains different views like the Explorer“; Outline „is a separate section at the bottom of the Explorer view“; Abschnitte lassen sich ein- und ausblenden und umordnen.
- interpretation: Vorbild für Aktivitätsleiste (available) und einklappbare Abschnitte (available).
- limitations: Beschreibt Funktion, keine Nutzerbewertung.

### UX-E21
- title: Linear, Navigating Linear (Leitfaden)
- source_url: https://linear.app/enablement/guide/navigating-linear
- source_type: first-party-docs
- publisher: Linear
- published: unknown
- retrieved: 2026-12-13
- evidence_class: verified-fact
- origin_key: https://linear.app/enablement/guide/navigating-linear
- duplicate_of: none
- confidence: medium
- status: current
- iteration: ITER-01
- observed: „**Inbox** shows updates that need your attention“; „**My Issues** shows work assigned to you“; „**Workspace** contains shared projects, initiatives, and views“; „**Your teams** contain the issues, cycles, projects, and Triage queues“; „**Favorites** lets you pin the pages you visit most“; „G then I to open Inbox“.
- interpretation: Vorbild „feste Orte plus Objektgruppen“ mit Tastenwegen zu jedem Ort (available).
- limitations: Reihenfolge der Abschnitte in der App nicht aus der Seite ableitbar; App nicht inspiziert.

### UX-E22
- title: Linear Changelog, Personalized sidebar
- source_url: https://linear.app/changelog/2024-12-18-personalized-sidebar
- source_type: release-notes
- publisher: Linear
- published: 2024-12-18
- retrieved: 2026-12-13
- evidence_class: verified-fact
- origin_key: https://linear.app/changelog/2024-12-18-personalized-sidebar
- duplicate_of: none
- confidence: medium
- status: current
- iteration: ITER-01
- observed: „You can reorder items, hide items you don’t use often,“ „and decide how unread notifications should be shown: with a count or dot.“ „You can also hide items you don’t need frequently behind a More menu.“
- interpretation: Seltene Orte ausblendbar statt neuer Reiter (available, Stand 2024-12-18).
- limitations: Älter als 365 Tage; aktueller Stand nicht neu geprüft.

### UX-E23
- title: WAI-ARIA APG, Tabs Pattern
- source_url: https://www.w3.org/WAI/ARIA/apg/patterns/tabs/
- source_type: first-party-docs
- publisher: W3C WAI
- published: unknown
- retrieved: 2026-12-13
- evidence_class: verified-fact
- origin_key: https://w3.org/WAI/ARIA/apg/patterns/tabs/
- duplicate_of: none
- confidence: high
- status: current
- iteration: ITER-01
- observed: „Tabs are a set of layered sections of content, known as tab panels, that display one panel of content at a time.“; Pfeiltasten wandern und springen am Ende um; „It is recommended that tabs activate automatically when they receive focus“.
- interpretation: Der heutige Umschalter folgt dem Muster; Tabs sind für Inhaltsebenen, nicht für Ortswechsel beschrieben.
- limitations: Abruf über zusammenfassendes Werkzeug.

### UX-E24
- title: WAI-ARIA APG, Disclosure Pattern
- source_url: https://www.w3.org/WAI/ARIA/apg/patterns/disclosure/
- source_type: first-party-docs
- publisher: W3C WAI
- published: unknown
- retrieved: 2026-12-13
- evidence_class: verified-fact
- origin_key: https://w3.org/WAI/ARIA/apg/patterns/disclosure/
- duplicate_of: none
- confidence: high
- status: current
- iteration: ITER-01
- observed: „A disclosure is a widget that enables content to be either collapsed (hidden) or expanded (visible).“; Knopf mit `aria-expanded`, optional `aria-controls`; Enter und Leertaste schalten um; Beispiele „Disclosure (Show/Hide) Navigation Menu“.
- interpretation: Muster für einklappbare Abschnitte und Ortsgruppen.
- limitations: Abruf über zusammenfassendes Werkzeug.

### UX-E25
- title: WCAG 2.2 (W3C Recommendation)
- source_url: https://www.w3.org/TR/WCAG22/
- source_type: first-party-docs
- publisher: W3C
- published: 2024-12-12
- retrieved: 2026-12-13
- evidence_class: verified-fact
- origin_key: https://w3.org/TR/WCAG22/
- duplicate_of: none
- confidence: high
- status: current
- iteration: ITER-01
- observed: 2.4.3 „focusable components receive focus in an order that preserves meaning and operability“; 2.5.8 „at least 24 by 24 CSS pixels“; 3.2.3 „Navigational mechanisms that are repeated … occur in the same relative order each time they are repeated, unless a change is initiated by the user“; 3.2.4 „Components that have the same functionality within a set of web pages are identified consistently.“; 4.1.3 Statusmeldungen „can be presented to the user by assistive technologies without receiving focus“.
- interpretation: Prüfmaßstab für den Umbau.
- limitations: Die Seite wurde in zwei Teilen und gekürzt gelesen; nur kurze, sichere Bruchstücke zitiert.

### UX-E26
- title: NN/g, 10 Usability Heuristics
- source_url: https://www.nngroup.com/articles/ten-usability-heuristics/
- source_type: research-publication
- publisher: Nielsen Norman Group
- published: 1994-04-24
- retrieved: 2026-12-13
- evidence_class: verified-fact
- origin_key: https://nngroup.com/articles/ten-usability-heuristics/
- duplicate_of: none
- confidence: high
- status: current
- iteration: ITER-01
- observed: Nr. 4 „Users should not have to wonder whether different words, situations, or actions mean the same thing.“; Nr. 6 „Minimize the user's memory load by making elements, actions, and options visible.“; Nr. 8 „Interfaces should not contain information that is irrelevant or rarely needed.“ (zuletzt geprüft 2024-01-30)
- interpretation: Benannter Heuristiksatz der Bewertungen.
- limitations: Heuristiken, keine Messung.

### UX-E27
- title: NN/g, Icon Usability
- source_url: https://www.nngroup.com/articles/icon-usability/
- source_type: research-publication
- publisher: Nielsen Norman Group
- published: 2014-07-27
- retrieved: 2026-12-13
- evidence_class: verified-fact
- origin_key: https://nngroup.com/articles/icon-usability/
- duplicate_of: none
- confidence: medium
- status: current
- iteration: ITER-01
- observed: „a text label must be present alongside an icon to clarify its meaning in that particular context.“; „Icon labels should be visible at all times, without any interaction from the user.“; „most icons continue to be ambiguous to users“.
- interpretation: Gegenbeleg zur Aktivitätsleiste nur mit Symbolen.
- limitations: Älter als 365 Tage; Grundsatzaussage, für Entwickler mit VS-Code-Gewohnheit evtl. schwächer.

### UX-E28
- title: NN/g, Accordions on Desktop
- source_url: https://www.nngroup.com/articles/accordions-on-desktop/
- source_type: research-publication
- publisher: Nielsen Norman Group
- published: 2023-07-30
- retrieved: 2026-12-13
- evidence_class: verified-fact
- origin_key: https://nngroup.com/articles/accordions-on-desktop/
- duplicate_of: none
- confidence: medium
- status: current
- iteration: ITER-01
- observed: Nicht verwenden, „When your audience requires the majority or all the content on the page“ und „When the content has a deep hierarchy with multiple sublevels“ (Nutzer verlieren die Orientierung); Vorteil: „They simplify the page, lowering users' cognitive load.“
- interpretation: Gegenbeleg zu einklappbaren Abschnitten für tiefe Bäume.
- limitations: Für Webseiten; Abruf über zusammenfassendes Werkzeug.

### UX-E29
- title: Studio-Einstieg (StudioPanel.vue, browser-tabs.ts)
- source_url: repo:src/renderer/src/components/studio/StudioPanel.vue@b7a743e1b
- source_type: source-code
- publisher: Minimap
- published: 2026-12-13
- retrieved: 2026-12-13
- evidence_class: research-observation
- origin_key: repo:src/renderer/src/components/studio/StudioPanel.vue@b7a743e1b
- duplicate_of: none
- confidence: high
- status: current
- iteration: ITER-01
- observed: StudioPanel: „Der Reiter „Studio“ der Seitenleiste … oben „Prototypen“ mit +, darunter die Prototypen, darunter „Nicht eingerichtet“ … Ein Klick wählt (`studio.open`)“; stores/browser-tabs.ts:148 `navigate([{ type: 'park' }, { type: 'page', kind: 'studio' }])`.
- interpretation: Der Studio-Reiter navigiert in die Studio-Seite.
- limitations: Nur Kopf gelesen.

### UX-E30
- title: settings.ts, gemerkter Reiter je Ordner; Tests, die Reiter ansprechen
- source_url: repo:src/shared/settings.ts@b7a743e1b
- source_type: source-code
- publisher: Minimap
- published: 2026-12-13
- retrieved: 2026-12-13
- evidence_class: research-observation
- origin_key: repo:src/shared/settings.ts@b7a743e1b
- duplicate_of: none
- confidence: medium
- status: current
- iteration: ITER-01
- observed: Z. 99 `sidebarTabs: v.optional(perFolder(v.picklist(SIDEBAR_TABS)), () => ({}))`; Z. 33 `perFolder = … v.record(folder, entry), v.maxEntries(MAX_ENTRIES)`; grep „sidebar-tab-|role="tab"|'Work'|sidebarTabs“ in tests/: 13 E2E-Dateien bzw. Hilfen und 7 Unit-Testdateien, u. a. tests/unit/renderer/src/components/frame/SidePanel.test.ts.
- interpretation: Neue Ortswerte brauchen eine Abbildung der alten; Tests müssen mitwandern.
- limitations: Verhalten bei ungültigem Wert (ganzer Eintrag oder nur Teil fällt zurück) nicht geprüft; Treffer im grep nicht einzeln gelesen.

## Assumptions spotted

- [hypothesis] A-01: gemischte Navigation und Bäume kosten Orientierung und Zeit - supported by UX-F05 (nur heuristisch), untested by UX-F24
- [hypothesis] A-02: Reiter verbergen gleichzeitig benötigte Inhalte (z. B. Sessions und Dateien) - supported by UX-F03 für den Status „braucht dich“, untested by UX-F06, UX-F24, UX-F25 für Sessions und Dateien nebeneinander
- [hypothesis] A-03: die Seitenleiste wird mit vielen Sessions, Features, Worktrees unhandlich - supported by UX-F08 (Wachstumsmuster im Code), untested by UX-F24
- [hypothesis] A-04: feste Orte getrennt von kontextabhängigem Inhalt sind leichter zu verstehen als Reiter mit gemischtem Inhalt - supported by UX-F09, UX-F16, UX-F23 (Literatur und Heuristik), untested by UX-F14
- [hypothesis] A-05: Umbau nur im Renderer plus Migration gespeicherter Einstellungen - untested by UX-F21 (Migration von `sidebarTabs` nötig)
- [hypothesis] A-06: Tastatur, Vorleser, Schublade und Einklappen bleiben mindestens so gut - untested by UX-F18, UX-F19, UX-F20
- [hypothesis] A-07: die neue Struktur nimmt künftige Bereiche ohne neue Reiter oder oberste Zeilen auf - supported by UX-F08 (heute bringt jeder Bereich Reiter oder Zeilen), untested by UX-F07
- [hypothesis] A-09: „ruhig statt aufdringlich“ und „Status immer auch als Wort“ bleiben erhalten - contradicted by UX-F10 für eine reine Symbolleiste; untested by UX-F19 (Ausnahme „nur Punkt“ nicht in DESIGN.md)
- [hypothesis] new: Die häufigsten Aufgaben in der Seitenleiste sind Session wechseln und auf „braucht dich“ reagieren, nicht Dateien öffnen - kind: desirability - importance: high - evidence: none
- [hypothesis] new: Nutzer verwenden die vorhandenen Kürzel (Mod+Umschalt+E/S/F, Mod+K, Mod+P) so oft, dass deren Bedeutung beim Umbau erhalten bleiben muss - kind: usability - importance: medium - evidence: none
- [hypothesis] new: Glossar, Menü und user-flows.md werden zusammen mit dem Umbau angeglichen; sonst wächst die Begriffslücke - kind: usability - importance: medium - evidence: some

## Open questions

- Wie oft wechseln Nutzer zwischen „Work“ und „Dateien“, und in welchem Moment? - would be answered by: Tagebuchstudie oder lokales Protokoll der Seitenleisten-Aktionen mit Einwilligung
- Verstehen Nutzer „Orte oben, Inhalt darunter“ schneller als die heutigen Reiter? - would be answered by: Baumtest und First-Click-Test mit Clickdummy beider Varianten
- Welche Namen erkennen Nutzer für Session-Raster, Felder-Ansicht und Dateibaum („Alle Sessions“/„Workspace“, „Dateien“/„Explorer“)? - would be answered by: Benennungstest mit Screenshots
- Soll der Status in Session-Zeilen weiter nur als Punkt stehen, und wird die Ausnahme in DESIGN.md nachgetragen? - would be answered by: Entscheidung des Product Owners, Abgleich mit DESIGN.md
- Was steht im Inhaltsbereich unter Orten ohne eigene Liste (Workspace, Inbox)? - would be answered by: Clickdummy-Runde
- Wie verhält sich der Fokus beim Schließen der Schublade über „Feature Backlog“, „Inbox“ oder „Workflows“ (ohne `focusWorkspace`)? - would be answered by: Test in der laufenden App im schmalen Fenster mit Vorleser
- Wie breit sind die Fenster der Nutzer (Anteil unter 760 px, unter 1440 px)? - would be answered by: Umfrage oder lokales Protokoll

## Sources unavailable

- Laufende App: nicht gestartet (nur lesen erlaubt, keine Installation oder Build); alle Produktaussagen stammen aus dem Code.
- no public sources found for: S01 (Nutzerdaten zur Seitenleiste von Minimap)
