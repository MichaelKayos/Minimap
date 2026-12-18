---
stage: verify
references:
  - .scratch/app-rahmen/specs/seitenleiste.md
  - .scratch/app-rahmen/prototype/seitenleiste/README.md
---

# 66: Kopfzeile je Bereich mit Weg zur Übersicht

**What to build:** Jeder Bereich hat oben in der Seitenleiste eine Kopfzeile mit seinem Namen und höchstens seinen Aktionen, bündig 16 px vom Rand mit dem Inhalt darunter. Bei Bereichen mit Übersichtsseite ist der Name ein leiser Knopf zur Übersicht, mit `aria-current` und, bei offenem Eintrag, dem Pfeil zurück davor; die Seiten von Feature und Lauf verlieren dafür ihren eigenen Link zurück.

**Type:** task

**Blocked by:** 65

**Status:** ready-for-agent

## Ausgangslage

Plan: [`specs/seitenleiste.md`](../specs/seitenleiste.md), Entscheidungen 6, 12 und 17; Clickdummy D: `AREA_ACTIONS`, `headingD`, `showsOverview`, `showsDetail` in [`clickdummy.html`](../prototype/seitenleiste/clickdummy.html), README „Entscheidungen“ 13 und 14. Stand nach 65:

- Aktionen stehen heute an verschiedenen Stellen: „Alle zuklappen“ im Explorer neben „Datei suchen“ (Slot `beside-search` in `FileExplorer.vue` über `ExplorerSearchHeader.vue`), bei Sessions am Ende der Zeile „Inbox“ (in 65 mit `SidebarViews.vue` entfallen); das Plus für Workspace (Umschalter, `stores/workspace-switcher.ts`), „Neue Session mit Optionen …“, „Neues Feature …“ und „Neuer Workflow“ hingen an den Zeilen von `SidebarViews.vue` (`use-sidebar-actions.ts`).
- `components/studio/StudioPanel.vue` hat eine eigene Kopfzeile (`h2` „Studio“ und Plus mit Menü), `components/sessions/WorktreeList.vue` eine Zeile „n Worktrees“ ohne Aktion.
- Das Muster für den Rückweg ist `.back-link` (`styles/buttons.css`, `styles/pages.css`, `FeatureEpicHeader.vue`): Pfeil und Name des Ziels.
- Eigene Links zurück auf den Seiten (Stand 2026-12-14):
  - `components/workflow/WorkflowBoard.vue`, Board eines Features: „← Feature Backlog“ (`t.workflow.board.back`, `backTitle`, `navigation.showFeatures()`), aus einem Epic geöffnet stattdessen „← <Epic>“ (`backToEpic`, `navigation.showEpic`); Abschnitt mit `has-back`.
  - `components/workflow/FeatureEpicHeader.vue`, Seite eines Epics in `FeatureList.vue` (`epic-page has-back`): „← Feature Backlog“.
  - `components/workflows/WorkflowHeading.vue`: bei gewähltem Workflow „← Workflows“ (`backLabel`, `WorkflowsView.vue` `back()`); ohne Wahl führt derselbe Knopf als „← Sessions“ (`lists.grid`) zurück ins Raster.
  - `components/workflows/monitor/RunBar.vue`, Lauf auf der Seite Workflows: „Zur Bibliothek“ (`l.return`); im Feld (`embedded`) heißt derselbe Knopf „Schließen“.
  - Tests: `tests/unit/renderer/src/components/workflow/FeatureList.epics.test.ts`, `FeatureList.epics.ssr.test.ts` (`button.back`), `FeatureList.test.ts`; E2E-Helfer `backToFeatures` in `tests/e2e/fake/support/workflow-board.mjs` (`.board-page button.back`).
  - Bleiben: `SessionListPage.vue` (zurück ins Raster), `FilePreviewBar.vue`, Stil `.back-link` (`styles/buttons.css`) und `.page.has-back` (`styles/pages.css`, weiter von der Bibliothek genutzt).
- Zurück und Vor der Titelzeile (Alt+← und Alt+→) gehen durch den Verlauf der Ansichten (`composables/use-view-history.ts`), nicht zur Übersicht eines Bereichs.
- Was der Hauptbereich zeigt: `stores/view.ts` (`page`, `view.kind`, `workflowView`); eine offene Session steht in einem Feld oder im Vollbild, ein Feature im Board, ein Lauf unter `workflows` mit `run`.

## Was gebaut wird

1. **Kopfzeile** als eine Komponente für alle Bereiche (etwa `components/frame/SidebarHeading.vue`): `h2` mit dem Namen, rechts die Aktionen als `icon-button square`. Name und Inhalt beginnen bei 16 px (Entscheidung 6); die Bäume und Listen der Bereiche rücken dafür auf diese Linie.
2. **Aktionen je Bereich** (Clickdummy `AREA_ACTIONS`):
   - Workspace: Plus (Umschalter der Workspaces)
   - Sessions: Plus („Neue Session mit Optionen …“), Platz für Filtern (kommt mit 72), Alle zuklappen
   - Feature Backlog: Plus („Neues Feature …“)
   - Inbox: keine
   - Workflows: Plus („Neuer Workflow“)
   - Dateien: Alle zuklappen (zieht aus dem Suchfeld des Explorers hierher)
   - Worktrees: keine, bis „Neuer Worktree“ als eigene Aktion entschieden ist (Spec, Offen)
   - Studio: Plus mit dem Menü von heute; die eigene Kopfzeile von `StudioPanel.vue` entfällt
3. **Name als Weg zur Übersicht** bei Sessions, Feature Backlog, Inbox, Workflows und Studio: ein leiser Knopf wie `.back-link`, Fläche bei Hover, Fokusring, `aria-current="page"`, solange die Übersicht im Hauptbereich steht. Workspace, Dateien und Worktrees: Name bleibt Text.
4. **Pfeil zurück:** Ist eine Session, ein Feature oder ein Lauf des Bereichs offen, steht vor dem Namen der Pfeil, der Knopf heißt dann „← Sessions“ (für Vorleser „Zurück zu Sessions“ oder wie `.back-link` heute). Studio bekommt den Pfeil erst mit einer Übersicht ohne gewählten Prototyp (Spec, Offen). Die Inbox zeigt Liste und Nachricht auf einer Seite und braucht ihn nicht.
5. **Rückweg nur in der Seitenleiste** (Entscheidung 17): Die Links zurück auf den Seiten von Feature (Board und Epic) und Workflow oder Lauf entfallen, aus der Liste oben: „← Feature Backlog“ und „← <Epic>“ in `WorkflowBoard.vue`, „← Feature Backlog“ in `FeatureEpicHeader.vue`, „← Workflows“ in `WorkflowHeading.vue` (nur bei gewähltem Workflow; der Link der Bibliothek ins Raster bleibt) und „Zur Bibliothek“ in `RunBar.vue` auf der Seite (im Feld bleibt „Schließen“). Katalogwörter, die danach niemand mehr nutzt (`workflow.board.back`, `backTitle`, `backToEpic`, `workflows.monitor.return`, je de und en), fallen weg. Zurück ins Epic geht dann über Zurück der Titelzeile.
6. **Seitenleiste eingeklappt** (auch im Fokusmodus und bei geschlossener Schublade, 68): Die Seite hat dann keinen Link zurück. Es bleiben Zurück der Titelzeile (Alt+←, ein Schritt im Verlauf, nicht die Übersicht), das Ribbon (Klick auf den gewählten Bereich klappt die Seitenleiste aus, dann der Pfeil) und „Gehe zu“ mit Mod+Shift+F für das Feature Backlog. Ein eigener Rückweg im Hauptbereich kommt nicht dazu.

## Abnahmekriterien

- [x] Jeder der acht Bereiche hat eine Kopfzeile mit Namen als `h2` und genau den Aktionen der Liste oben; die Seitenleiste ist als Region nach der Überschrift benannt (Unit-Test je Bereich)
- [x] Überschrift und erste Zeile des Inhalts beginnen in allen Bereichen bei 16 px vom linken Rand der Seitenleiste (Unit- oder E2E-Test über die berechnete Lage, mindestens Sessions, Dateien, Worktrees, Studio)
- [x] Bei Sessions, Feature Backlog, Inbox, Workflows und Studio öffnet ein Klick auf den Namen (oder Tab und Enter) die Übersicht; solange sie steht, trägt der Knopf `aria-current="page"` (Unit-Test)
- [x] Mit offener Session, offenem Feature oder offenem Lauf steht der Pfeil vor dem Namen, und der Knopf führt zur Übersicht des Bereichs (Unit-Test)
- [x] Board, Epic-Seite, gewählter Workflow und Lauf auf der Seite Workflows haben keinen eigenen Link zurück mehr; die Bibliothek behält ihren Link ins Raster, der Lauf im Feld „Schließen“ (Unit-Tests angepasst: `FeatureList.epics.test.ts`, `FeatureList.epics.ssr.test.ts`, `FeatureList.test.ts` und die Tests, die `WorkflowBoard.vue`, `WorkflowHeading.vue` oder `RunBar.vue` einhängen)
- [x] Ohne die Links bleibt kein toter Code und kein ungenutztes Katalogwort (fallow); `backToFeatures` in `tests/e2e/fake/support/workflow-board.mjs` geht über die Kopfzeile der Seitenleiste, die E2E mit ihm laufen grün
- [x] Bei eingeklappter Seitenleiste führt Alt+← vom Board einen Schritt im Verlauf zurück wie vorher (bestehende Tests von `use-view-history` grün)
- [x] „Alle zuklappen“ in Dateien und Sessions wirkt wie vorher; Plus in Workspace, Sessions, Feature Backlog, Workflows und Studio öffnet dasselbe wie vorher die Zeilen von `SidebarViews.vue` und `StudioPanel.vue` (Unit-Test, bestehende Tests angepasst)
- [x] Alle Namen und Tooltips aus dem Katalog de und en
- [x] `npm run check` und `npm run quality:change` grün

## Comments
- 2026-12-14: gebaut in Welle 3 auf `feature/app-rahmen-seitenleiste` (bbffb07fc, f4521f946, 352bb29fa), Prüfung am Ende. Offene Details selbst entschieden (Pfeil auch bei gewähltem Workflow und offenem Epic; Zeile „n Worktrees“ entfällt wie in Variante D); 16-px-Linie nur per E2E 22c geprüft.
- 2026-12-14: Prüfung des Ganzen auf `feature/app-rahmen-seitenleiste` (nach Zusammenführen der Basis `feature/native-agent-sessions`): CI 49323744454/49323750121 grün (Typprüfung, ESLint, Unit-Tests, fallow mit Abdeckung, E2E fake/real/sprache auf Windows und macOS); `npm run quality:change -- --base origin/feature/native-agent-sessions` ohne neuen Fund. Drei Reviews (Spezifikation, Zusammenspiel, Standards), P0/P1 behoben. Von Hand prüfen: Bildschirm gegen Clickdummy Variante D, schmales Fenster, Tastaturwege.
