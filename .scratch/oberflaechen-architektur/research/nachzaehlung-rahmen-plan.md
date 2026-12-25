# Nachzählung zum Plan „App-Rahmen als reine Hülle“

**Entwurf, automatisch erhoben.** Stand `e292a0bd1` (`git rev-parse --short HEAD`, Branch `feature/app-rahmen-als-huelle`), 24.12.2026. Nur gelesen: keine Datei im Repository geändert, kein Build, kein Test. Antwort auf `problem` 4, 6, 7 und `anforderungen` 4, 12 der zweiten Prüfung.

Kennzeichnung: **[gezählt]** = Skript über den Importgraphen (Muster steht dabei) · **[gelesen]** = Quelle geöffnet · **[Einschätzung]** = Urteil ohne zählbaren Beleg.

## Methode

- **[gezählt]** Importgraph über alle `.ts`, `.vue`, `.mts`, `.js`, `.mjs` unter `src/` (5643 Dateien, davon 2649 unter `src/renderer/src`) und `tests/` (4019). Muster: `\bfrom\s*['"]…['"]` (statisch, auch `export … from` und `import type`) und `\bimport\s*\(\s*['"]…['"]\s*\)` (nachgeladen). Gezählt wird je Anweisung: Importiert eine Datei dasselbe Ziel zweimal (Typ und Wert), sind es zwei Importe. Relative Pfade werden auf die Datei aufgelöst; in `src/` blieb keiner unaufgelöst. Tests importieren über die Aliase `@src/…` und `@tests/…` (`vitest.config.ts`); der Graph löst sie auf. `vi.mock('…')` ist getrennt erfasst und zählt nur in Abschnitt 3 mit.
- **[gelesen]** Abkürzungen: `R/` = `src/renderer/src/`, `c/` = `R/components/`, ⟳ = nachgeladen über `import()`, ⚑ = Fachdatei, die in `frame` liegt (Liste in Abschnitt 1).
- **Rahmenseite** (175 Dateien) **[gezählt]**: `c/frame` 57, `c/ui` 12, `c/start` 11, `c/setup` 11, `c/search` 7, `c/extensions` 7, `R/frame/*.ts` 58, `R/App.vue`, die 10 app-weiten Dateien aus `c/dialogs`, `c/sessions/BackgroundStatus.vue`.

## 1. Zählung nach der „Einteilung“

### Ergebnis

| Art | Importe | Dateien der Rahmenseite | ohne die 16 Fachdateien (Liste unten) | Ziel des Plans („Ziel“-Tabelle) |
| --- | --- | --- | --- | --- |
| (a) Komponenten eines Fachordners | **50** | 24 | 41 in 17 | Zeile 2 nennt 46, „61 und 3 in `App.vue`“ |
| (b) reine Module in Fachordnern unter `R/` | **39** | 29 | 36 in 26 | Zeile 5 nennt 9 (nur aus `frame/*.ts`) |
| (c) Stores der Klasse „Bereich“ | **46** auf 21 Stores | 26 | 31 in 19 | Zeile 3 nennt 19 Stores (nur `c/frame/*.vue` und `App.vue`) |
| (d) Composables der Klasse „Bereich“ | **5** auf 3 Composables | 5 | 2 in 2 | keine Zeile |
| (e) Fachmodule aus `src/shared` | **65** auf 29 Module | 42 | 48 in 33 | keine Zeile |
| Summe (a) bis (e) | **205** | 72 verschiedene | 158 in 60 | |
| dazu: `use-terminal-slots` (entfällt, Entscheidung 57) | 1 | 1 | 1 | |
| dazu: Stores, die in der Zuordnung fehlen | 9 auf 7 Stores | 8 | 8 | |
| dazu: Composables, die in der Zuordnung fehlen | 13 auf 13 | 6 | 13 | |

Alle Zeilen **[gezählt]**. Zählen die 16 Fachdateien zu ihrem Bereich, fallen 47 Importe weg, und 8 Importe der übrigen Rahmenseite in diese Dateien kommen als Importe in einen Bereich dazu (Liste am Ende des Abschnitts).

Abgleich mit Plan und zweiter Prüfung **[gezählt]**: Die 46 des Plans (`c/frame/*.vue` in alle anderen Komponentenordner außer `ui`) sind 43 in Fachordner und 3 in Ordner der Rahmenseite (`MainPages.vue` → `extensions/ExtensionPage.vue`, `TitleBar.vue` → `setup/ProjectSetup.vue`, `TitleBar.vue` → `start/FolderSwitcher.vue`). `EnvironmentView.vue` → `dialogs/EnvironmentDialogs.vue` bleibt ein Import in einen Bereich, weil der Sammelwirt nicht zu den 10 app-weiten Dateien zählt. 43 + `setup` 3 + `search` 3 + `App.vue` 1 (`WhiteboardHost`) = 50. Die 10 app-weiten Dialoge und `BackgroundStatus.vue` importieren keine Komponente eines Bereichs. Die 9 Importe aus `frame/*.ts` (Plan, „Problem“) sind hier 8 in Fachordner (Sessions 6, Terminal 1, Explorer 1); der neunte (`frame/plugin-slots.ts` → `search/app-search`) geht nach `R/search`, das zur Rahmenseite zählt. `shared/git` 7 und `shared/workflow` 6 aus der zweiten Prüfung stimmen für `c/frame`, `frame/*.ts` und `App.vue`; mit `setup` und `ui` sind es 11 Importe aus `shared/git`.

### Wie die Ordner eingeordnet sind

**Unter `R/`** (40 Ordner) **[gelesen, Einordnung ist Einschätzung, wo die „Einteilung“ schweigt]**:

- Rahmen (5): `frame`, `start`, `setup`, `search`, `extensions`. Sie spiegeln die Ordner der „Einteilung“. Als Importeure zählt der Auftrag nur `R/frame/*.ts`; die eigenen Importe von `R/search`, `R/setup`, `R/start` stehen im Nachtrag unten.
- Neutral (6): `app` (Zugang zum Hauptprozess), `errors`, `util`, `menus` (Fokus, Tasten und Menüs ohne Fach), `styles`, `assets`. **[gezählt]** `menus` (8 Dateien), `util` (9), `app` (2), `errors` (2) und `extensions` (9) importieren keinen Bereich.
- Host-API: `plugins/define.ts`, `plugins/index.ts`, `plugins/leaving.ts`. Die 14 Ordner `plugins/<name>/` sind die Renderer-Teile bestehender Kern-Erweiterungen, also Bereich.
- Nach Liste: `stores` (204 Dateien), `composables` (370): Klasse aus `zuordnung-stores-composables.md` plus Entscheidung 57.
- Bereich (25): `agent-access`, `agent-inbox`, `autopilot`, `browser`, `canvas`, `costs`, `diagrams`, `environment-file`, `explorer`, `git-bar`, `interactions`, `outside-import`, `preview`, `project-map`, `pull-requests`, `sessions`, `settings`, `studio`, `studio-assistants`, `system-monitor`, `terminal`, `whiteboard`, `work-contexts`, `workflow`, `workflows`. Die Rahmenseite importiert aus 6 davon: `sessions` 20, `explorer` 8, `terminal` 6, `git-bar` 3, `settings` 1, `workflow` 1.
- `components`: nach der „Einteilung“. Die 40 fachlichen Dateien in `c/dialogs` sind nach Namen zugeordnet (Sessions 18, Autopilot 12, Worktrees 5, Konten 2, Terminal 1, Sammelwirte 2), wie der Plan zählt.

**Unter `src/shared`** **[Einschätzung, der Plan hat keine Regel]**:

- Als Fach gezählt, soweit die Rahmenseite sie importiert: `session.ts` und `new-session.ts` (Sessions), `git/` (Git), `workflow/` (Board), `sandbox/` (kein Bereich in der „Einteilung“), `accounts/` und `provider-quota.ts` (Konten), `studio/` und `contract/ideation.ts` (Studio), `explorer.ts` (Explorer), `autopilot/` (Autopilot), `provider-settings.ts`, `agent-provider.ts`, `claude-check.ts` (Anbieter, kein Bereich), `cli-calls/` (unklar).
- Neutral: `pane`, `brands`, `commands`, `command-keys`, `app-menu-commands`, `pane-menu-commands`, `ribbon-areas`, `core-ribbon-areas`, `settings`, `environment`, `host`, `i18n`, `plugins/`, `extension-api/`, `capabilities/`, `key-catalog`, `key-overview*`, `search-icon`, `sidebar-width`, `text-search`, `setup/` (Einrichtung ist Rahmen), `util/`, `failure`, `file-problem`, `contract/` `app`, `define`, `index`, `follow-value`, `stored-layout`, `stored-tabs`, `workspace-library`, `values`.

### Die 10 app-weiten Dateien aus `dialogs` und `BackgroundStatus.vue`

- **[gezählt]** Alle 10 Dateien gibt es: `AskDialog`, `ConfirmDialog`, `ClaudeTroubleshootDialog`, `KeyOverviewDialog`, `KeyOverviewRow`, `LinkQuestionDialog`, `QuitDialogs`, `QuitQuestionDialog`, `QuitSandboxRows`, `SandboxMovingDialog`. `c/dialogs` hält 50 `.vue`-Dateien und eine CSS-Datei.
- **[gezählt]** „App-weit“ hält für (a), (b) und (d): keine der 10 importiert eine Komponente, ein reines Modul oder ein Composable eines Bereichs. Offen bleibt: `QuitDialogs`, `QuitQuestionDialog`, `QuitSandboxRows` importieren `shared/sandbox/quitting`, `ClaudeTroubleshootDialog` importiert `shared/claude-check`, `AskDialog` den Store `editing`, `SandboxMovingDialog` den Store `sandbox`. Beide Stores fehlen in der Zuordnung; für Sandbox und Anbieter-Prüfung nennt die „Einteilung“ keinen Bereich.
- **[gezählt]** `c/sessions/BackgroundStatus.vue` importiert nichts aus einem Bereich; einziger Importeur ist `App.vue`.

### (a) Komponenten (`.vue`) eines Fachordners

- **[gezählt]** Importe: **50** in **24** Dateien der Rahmenseite (verschiedene Ziele: 44; nachgeladen über `import()`: 17).
- Ohne die 16 Fachdateien (Liste unten): **41** in 17 Dateien.
- Nach Ziel: sessions 19, workflow 5, terminal 5, explorer 4, work-contexts 3, agent-access 2, preview 2, workflows 2, settings 2, project-map 2, whiteboard 1, dialogs (Sammelwirt) 1, outside-import 1, costs 1.
- Nach Herkunft: components/frame 43, components/search 3, components/setup 3, App.vue 1.

| Datei | Ziele |
| --- | --- |
| `R/App.vue` | whiteboard/WhiteboardHost.vue ⟳ |
| `c/frame/EnvironmentRightSidebar.vue` | workflow/ReviewChat.vue ⟳ |
| `c/frame/EnvironmentStatusBar.vue` | agent-access/AccessStatus.vue |
| `c/frame/EnvironmentTerminals.vue` ⚑ | terminal/ShellTerminal.vue, terminal/TerminalPane.vue |
| `c/frame/EnvironmentView.vue` | dialogs/EnvironmentDialogs.vue [dialogs (Sammelwirt)], sessions/SessionOverview.vue, sessions/SessionPicker.vue ⟳ |
| `c/frame/LayoutPane.vue` | preview/FilePreview.vue, terminal/PaneTerminal.vue, terminal/ShellPane.vue, sessions/ReadingView.vue, sessions/NativeChat.vue ⟳, workflows/monitor/RunMonitor.vue ⟳, preview/TicketCopyPreview.vue ⟳, sessions/WorktreeDiffPane.vue ⟳ |
| `c/frame/MainPages.vue` | sessions/ArchiveList.vue, sessions/EndedList.vue, settings/SettingsPage.vue, workflow/WorkflowView.vue ⟳, workflows/WorkflowsView.vue ⟳, work-contexts/WorkContextPage.vue ⟳, outside-import/ImportView.vue ⟳, workflow/ReviewPage.vue ⟳, costs/CostsPage.vue ⟳, project-map/ProjectMapPage.vue ⟳ |
| `c/frame/OperationStack.vue` | agent-access/AccessRequests.vue |
| `c/frame/PaneActions.vue` | sessions/SplitSessionButton.vue |
| `c/frame/ProviderQuota.vue` ⚑ | sessions/NativeProviderMark.vue |
| `c/frame/ProviderQuotaDetails.vue` ⚑ | sessions/NativeProviderMark.vue |
| `c/frame/RasterNotice.vue` ⚑ | sessions/NativeHistoryNotice.vue |
| `c/frame/RightSidebarComposer.vue` ⚑ | sessions/NativeComposer.vue |
| `c/frame/RightSidebarContent.vue` | sessions/StartOverlay.vue, work-contexts/WorkContextBrief.vue |
| `c/frame/RightSidebarReading.vue` ⚑ | sessions/ReadingView.vue, sessions/NativeChat.vue ⟳ |
| `c/frame/SidePanel.vue` | explorer/FileExplorer.vue, sessions/SessionTree.vue, settings/SettingsNavigation.vue, work-contexts/WorkContextsPanel.vue, project-map/ProjectMapPanel.vue ⟳ |
| `c/frame/SidebarHeading.vue` | sessions/SessionFilterMenu.vue |
| `c/frame/StartingSessionPane.vue` ⚑ | terminal/PaneTerminal.vue |
| `c/frame/TitleBar.vue` | sessions/RemoteControl.vue ⟳ |
| `c/search/FileSearch.vue` | explorer/FileGlyph.vue |
| `c/search/SearchGroupHead.vue` | explorer/FileGlyph.vue |
| `c/search/SearchHitRow.vue` | explorer/FileGlyph.vue |
| `c/setup/SetupActions.vue` | sessions/ProviderSegment.vue, workflow/StartSessionToggle.vue |
| `c/setup/SetupDialog.vue` | workflow/WorkflowDialog.vue |

### (b) Reine Module in Fachordnern außerhalb von `components/`

- **[gezählt]** Importe: **39** in **29** Dateien der Rahmenseite (verschiedene Ziele: 16; nachgeladen über `import()`: 0).
- Ohne die 16 Fachdateien (Liste unten): **36** in 26 Dateien.
- Nach Ziel: sessions 20, explorer 8, terminal 6, git-bar 3, settings 1, workflow 1.
- Nach Herkunft: components/frame 22, frame/*.ts 8, components/search 3, components/ui 3, components/start 2, components/setup 1.

| Datei | Ziele |
| --- | --- |
| `c/frame/EdgeDropZones.vue` | explorer/file-drag, sessions/split-view |
| `c/frame/EmptyDropZone.vue` | explorer/file-drag |
| `c/frame/LayoutArea.vue` | sessions/split-view |
| `c/frame/LayoutPane.vue` | sessions/split-view |
| `c/frame/MovePaneDialog.vue` | sessions/status |
| `c/frame/OperationStack.vue` | sessions/status |
| `c/frame/PaneDropZones.vue` | explorer/file-drag |
| `c/frame/ProviderQuota.vue` ⚑ | settings/accounts |
| `c/frame/RightSidebarContent.vue` | explorer/file-drag, sessions/session-facts, sessions/status, terminal/shell-facts |
| `c/frame/RightSidebarDrop.vue` | explorer/file-drag |
| `c/frame/RightSidebarEmpty.vue` | sessions/status, terminal/shell-facts |
| `c/frame/SidebarFeatureList.vue` ⚑ | workflow/feature-list |
| `c/frame/SidebarWorkspaceList.vue` | sessions/status, terminal/shell-facts |
| `c/frame/SplitDivider.vue` | sessions/split-view |
| `c/frame/StartingSessionPane.vue` ⚑ | sessions/build-announcement |
| `c/frame/TitleBarShell.vue` | terminal/alt-alone |
| `c/search/FileSearch.vue` | explorer/fuzzy, terminal/mention |
| `c/search/FolderSearch.vue` | explorer/fuzzy |
| `c/setup/SetupDialog.vue` | sessions/new-session-form |
| `c/start/RecentCard.vue` | sessions/status |
| `c/start/StartCardDetails.vue` | sessions/status |
| `c/ui/DiffBody.vue` | git-bar/diff-fold |
| `c/ui/DiffTable.vue` | git-bar/review-files |
| `c/ui/GitDiffNumbers.vue` | git-bar/review-files |
| `R/frame/edge-drop.ts` | sessions/split-view |
| `R/frame/pane-announcement.ts` | sessions/session-facts, sessions/start-steps, sessions/status, terminal/shell-facts |
| `R/frame/sidebar-memory.ts` | sessions/session-facts |
| `R/frame/view-transitions.ts` | explorer/edit-guard |
| `R/frame/workspace-view.ts` | sessions/start-steps |

### (c) Stores der Klasse „Bereich“

- **[gezählt]** Importe: **46** in **26** Dateien der Rahmenseite (verschiedene Ziele: 21; nachgeladen über `import()`: 0).
- Ohne die 16 Fachdateien (Liste unten): **31** in 19 Dateien.
- Nach Ziel: sessions 21, terminal 8, workflow 7, workflows 3, whiteboard 2, accounts 1, outside-import 1, git 1, agent-access 1, explorer 1.
- Nach Herkunft: components/frame 44, App.vue 2.

| Datei | Ziele |
| --- | --- |
| `R/App.vue` | accounts [accounts], whiteboard [whiteboard] |
| `c/frame/AppRibbon.vue` | outside-import [outside-import] |
| `c/frame/EmptyPane.vue` | new-session [sessions] |
| `c/frame/EmptyPaneChoices.vue` | new-session [sessions], shells [terminal] |
| `c/frame/EnvironmentRightSidebar.vue` | review-chat [workflow] |
| `c/frame/EnvironmentTerminals.vue` ⚑ | shells [terminal], terminals [sessions] |
| `c/frame/EnvironmentView.vue` | git-bar [git], sessions [sessions], terminals [sessions] |
| `c/frame/LayoutArea.vue` | terminals [sessions], shells [terminal] |
| `c/frame/LayoutPane.vue` | terminals [sessions] |
| `c/frame/MovePaneDialog.vue` | sessions [sessions], shells [terminal] |
| `c/frame/OperationStack.vue` | session-menu [sessions], agent-access [agent-access] |
| `c/frame/PaneActions.vue` | terminals [sessions] |
| `c/frame/PaneMenu.vue` | session-menu [sessions], shells [terminal], terminals [sessions] |
| `c/frame/RasterNotice.vue` ⚑ | sessions [sessions] |
| `c/frame/RightSidebarComposer.vue` ⚑ | sidebar-chat [sessions] |
| `c/frame/RightSidebarContent.vue` | shells [terminal], terminals [sessions] |
| `c/frame/RightSidebarEmpty.vue` | shells [terminal] |
| `c/frame/SidePanel.vue` | explorer [explorer], session-filters [sessions] |
| `c/frame/SidebarFeatureList.vue` ⚑ | workflow-navigation [workflow], workflow-sessions [workflow], workflow-state [workflow] |
| `c/frame/SidebarReviewList.vue` ⚑ | guide [workflow], review-actions [workflow], workflow-runs [workflows], workflow-state [workflow] |
| `c/frame/SidebarWorkflowList.vue` ⚑ | workflow-runs [workflows], workflows [workflows] |
| `c/frame/SidebarWorkspaceList.vue` | sessions [sessions], shells [terminal] |
| `c/frame/StartingSessionPane.vue` ⚑ | new-session [sessions], terminals [sessions] |
| `c/frame/TabBar.vue` | sessions [sessions] |
| `c/frame/TitleAttention.vue` | sessions [sessions] |
| `c/frame/TitleBarShell.vue` | whiteboard [whiteboard] |

### (d) Composables der Klasse „Bereich“

- **[gezählt]** Importe: **5** in **5** Dateien der Rahmenseite (verschiedene Ziele: 3; nachgeladen über `import()`: 0).
- Ohne die 16 Fachdateien (Liste unten): **2** in 2 Dateien.
- Nach Ziel: sessions 4, accounts 1.
- Nach Herkunft: components/frame 5.

| Datei | Ziele |
| --- | --- |
| `c/frame/LayoutPane.vue` | use-shown-build [sessions] |
| `c/frame/ProviderQuota.vue` ⚑ | use-provider-quota [accounts] |
| `c/frame/RightSidebarComposer.vue` ⚑ | use-page-context [sessions] |
| `c/frame/RightSidebarContent.vue` | use-shown-build [sessions] |
| `c/frame/RightSidebarReading.vue` ⚑ | use-page-context [sessions] |

### (e) Fachmodule aus `src/shared`

- **[gezählt]** Importe: **65** in **42** Dateien der Rahmenseite (verschiedene Ziele: 29; nachgeladen über `import()`: 2).
- Ohne die 16 Fachdateien (Liste unten): **48** in 33 Dateien.
- Nach Ziel: sessions 19, sandbox (kein Bereich) 12, git 11, board (workflow) 6, accounts 5, studio 4, Anbieter (unklar) 3, explorer 2, Anbieter-Prüfung (unklar) 1, cli-calls (Sessions/Terminal, unklar) 1, autopilot 1.
- Nach Herkunft: frame/*.ts 22, components/frame 20, components/start 10, components/dialogs 4, components/setup 4, components/search 2, components/ui 2, App.vue 1.

| Datei | Ziele |
| --- | --- |
| `R/App.vue` | sandbox/quitting |
| `c/dialogs/ClaudeTroubleshootDialog.vue` | claude-check |
| `c/dialogs/QuitDialogs.vue` | sandbox/quitting |
| `c/dialogs/QuitQuestionDialog.vue` | sandbox/quitting |
| `c/dialogs/QuitSandboxRows.vue` | sandbox/quitting |
| `c/frame/LayoutArea.vue` | session |
| `c/frame/LayoutPane.vue` | session |
| `c/frame/PaneMenu.vue` | session |
| `c/frame/ProviderQuota.vue` ⚑ | accounts/instance, provider-quota, provider-settings |
| `c/frame/ProviderQuotaDetails.vue` ⚑ | accounts/instance, provider-quota |
| `c/frame/RightSidebarComposer.vue` ⚑ | accounts/instance, cli-calls/types |
| `c/frame/RightSidebarContent.vue` | session |
| `c/frame/RightSidebarEmpty.vue` | session |
| `c/frame/RightSidebarReading.vue` ⚑ | session |
| `c/frame/SidebarFeatureList.vue` ⚑ | workflow/priority |
| `c/frame/SidebarReviewList.vue` ⚑ | workflow/board, workflow/repeat-check, workflow/review-verdict, workflow/model |
| `c/frame/SidebarWorkspaceList.vue` | git/worktrees |
| `c/frame/StartingSessionPane.vue` ⚑ | session |
| `c/search/FileSearch.vue` | explorer |
| `c/search/FolderSearch.vue` | new-session |
| `c/setup/GitRequirement.vue` | git/git-requirement, git/git-version |
| `c/setup/SetupActions.vue` | agent-provider |
| `c/setup/SetupDialog.vue` | agent-provider |
| `c/start/OrphanDetails.vue` | sandbox/changes, sandbox/orphan |
| `c/start/RecentCard.vue` | sandbox/changes, sandbox/orphan, session |
| `c/start/SandboxRemoveDialog.vue` | sandbox/changes, sandbox/removal |
| `c/start/StartCardDetails.vue` | sandbox/changes, sandbox/orphan, session |
| `c/ui/DiffBody.vue` | git/diff-lines |
| `c/ui/DiffTable.vue` | git/diff-lines |
| `R/frame/checkout-parts.ts` ⚑ | git/checkout-status |
| `R/frame/go-commands.ts` | session |
| `R/frame/layout-memory.ts` | session |
| `R/frame/layout.ts` | git/git-bar, git/worktree-diff |
| `R/frame/pane-announcement.ts` | explorer, git/worktrees, session |
| `R/frame/pane-showing.ts` | git/git-bar, git/worktree-diff |
| `R/frame/plugin-slots.ts` | contract/ideation, autopilot/run-waits, studio/model ⟳, studio/source ⟳ |
| `R/frame/ribbon-counts.ts` | session |
| `R/frame/sidebar-follow.ts` | session |
| `R/frame/sidebar-lists.ts` | session, workflow/model |
| `R/frame/sidebar-memory.ts` | session |
| `R/frame/studio-sidebar-follow.ts` ⚑ | session, studio/model |
| `R/frame/tab-attention.ts` | session |

### (c?) Stores, die in der Zuordnung fehlen

- **[gezählt]** Importe: **9** in **8** Dateien der Rahmenseite (verschiedene Ziele: 7; nachgeladen über `import()`: 0).
- Ohne die 16 Fachdateien (Liste unten): **8** in 7 Dateien.
- Nach Ziel: nicht in der Zuordnung 9.
- Nach Herkunft: components/setup 3, components/dialogs 2, components/extensions 2, components/start 2.

| Datei | Ziele |
| --- | --- |
| `c/dialogs/AskDialog.vue` | editing |
| `c/dialogs/SandboxMovingDialog.vue` | sandbox |
| `c/extensions/ExtensionDevelopmentSection.vue` ⚑ | extension-development |
| `c/extensions/ExtensionTrustQuestion.vue` | extension-trust |
| `c/setup/ProjectSetup.vue` | setup |
| `c/setup/SetupDialog.vue` | workflow-board, setup |
| `c/start/FolderSwitcher.vue` | git-branch |
| `c/start/StartPage.vue` | sandbox |

### (d?) Composables, die in der Zuordnung fehlen

- **[gezählt]** Importe: **13** in **6** Dateien der Rahmenseite (verschiedene Ziele: 13; nachgeladen über `import()`: 0).
- Ohne die 16 Fachdateien (Liste unten): **13** in 6 Dateien.
- Nach Ziel: nicht in der Zuordnung 13.
- Nach Herkunft: components/start 7, components/search 4, components/setup 2.

| Datei | Ziele |
| --- | --- |
| `c/search/AppSearch.vue` | use-app-search, use-investigation |
| `c/search/FileSearch.vue` | use-file-feed |
| `c/search/FolderSearch.vue` | use-combobox |
| `c/setup/SetupDialog.vue` | use-setup-plan, use-setup-run |
| `c/start/FolderSwitcher.vue` | use-folder-actions, use-popup-menu |
| `c/start/StartPage.vue` | use-start-actions, use-start-cards, use-start-environments, use-start-focus, use-start-overviews |

### (d!) `use-terminal-slots` (entfällt nach Entscheidung 57)

- **[gezählt]** Importe: **1** in **1** Dateien der Rahmenseite (verschiedene Ziele: 1; nachgeladen über `import()`: 0).
- Ohne die 16 Fachdateien (Liste unten): **1** in 1 Dateien.
- Nach Ziel: entfällt (E57/E37) 1.
- Nach Herkunft: components/frame 1.

| Datei | Ziele |
| --- | --- |
| `c/frame/EnvironmentView.vue` | use-terminal-slots |

Klassen der übrigen Stores und Composables, die die Rahmenseite importiert: Stores 20 (dialogs, document-focus, drag, drawer, environment, notices, overlays, plugin-register, plugin-slots, project-start, right-sidebar, settings, sidebar, start-report, startup, user-extensions, view, view-history, workspace-library, workspace-switcher); Composables 39.

Importe der übrigen Rahmenseite in die Fachdateien, die in `frame` liegen (werden zu Importen in einen Bereich, sobald die Datei dem Bereich zählt): **8**: `c/frame/EnvironmentStatusBar.vue` → `ProviderQuota`; `c/frame/EnvironmentView.vue` → `EnvironmentTerminals`; `c/frame/EnvironmentView.vue` → `StartingSessionPane`; `c/frame/RightSidebarContent.vue` → `RightSidebarReading`; `c/frame/RightSidebarEmpty.vue` → `RightSidebarComposer` ⟳; `c/frame/SidePanel.vue` → `SidebarFeatureList`; `c/frame/SidePanel.vue` → `SidebarWorkflowList`; `R/frame/plugin-slots.ts` → `studio-sidebar-follow`.

### Fachdateien, die in `frame` liegen

Vollständige Liste nach Namen, Kopfkommentar und Importen. **[gelesen]** für Kopf und Importeur, **[gezählt]** für die Importe, die Zuordnung zum Bereich ist **[Einschätzung]**, wo der Plan die Datei nicht nennt.

| Datei | Bereich | Beleg |
| --- | --- | --- |
| `c/frame/SidebarFeatureList.vue` | Board | Plan nennt sie. Kopf: „Der Bereich Feature Backlog der Seitenleiste“; importiert 3 Board-Stores, `workflow/feature-list`, `shared/workflow/priority` |
| `c/frame/SidebarReviewList.vue` | Board (Prüfung) | Plan nennt sie. 4 Module aus `shared/workflow`, Stores `guide`, `review-actions`, `workflow-state`, `workflow-runs`; einziger Importeur ist `SidebarFeatureList.vue` |
| `c/frame/SidebarWorkflowList.vue` | Workflows | Plan nennt sie. Kopf: „Der Bereich Workflows der Seitenleiste“; Stores `workflow-runs`, `workflows` |
| `c/frame/ProviderQuota.vue` | Konten | Plan nennt sie (Entscheidung 56). `shared/accounts`, `shared/provider-quota`, `use-provider-quota`, `settings/accounts`, `sessions/NativeProviderMark.vue` |
| `c/frame/ProviderQuotaDetails.vue` | Konten | nicht im Plan. Einziger Importeur ist `ProviderQuota.vue`; `shared/accounts`, `shared/provider-quota`, `sessions/NativeProviderMark.vue` |
| `c/frame/StartingSessionPane.vue` | Sessions | Plan nennt sie. Stores `new-session`, `terminals`, `sessions/build-announcement`, `terminal/PaneTerminal.vue` |
| `c/frame/EnvironmentTerminals.vue` | Terminal | zweite Prüfung nennt sie; nach Entscheidung 37 entfällt sie im Versuch. `terminal/TerminalPane.vue`, `terminal/ShellTerminal.vue`, Stores `terminals`, `shells` |
| `c/frame/RasterNotice.vue` | Sessions | zweite Prüfung nennt sie. Kopf: „Was im Raster neben ‚Neue Session‘ steht“; einziger Importeur ist `c/sessions/NewSessionPlace.vue`, kein Importeur im Rahmen |
| `c/frame/RightSidebarReading.vue` | Sessions | zweite Prüfung nennt sie. `sessions/ReadingView.vue`, `sessions/NativeChat.vue`, `use-page-context` |
| `c/frame/RightSidebarComposer.vue` | Sessions | zweite Prüfung nennt sie. Store `sidebar-chat`, `sessions/NativeComposer.vue`, `use-page-context` |
| `R/frame/studio-layout.ts` | Design-Studio | Plan nennt sie. Kopf: „Die Aufteilung im Studio“; 6 Importeure, alle Stores und Composables des Studios und `stores/sidebar` |
| `R/frame/studio-sidebar-follow.ts` | Design-Studio | nicht im Plan. Kopf: „Was die rechte Seitenleiste im Studio zeigt“; importiert `shared/studio/model`; Importeure `frame/plugin-slots.ts`, `stores/studio-sidebar` |
| `R/frame/checkout-parts.ts` | Git | nicht im Plan. Kopf: „Was die Statusleiste zum Checkout zeigt“; importiert `shared/git/checkout-status`; einziger Importeur ist `c/git-bar/GitStatusToggle.vue` |
| `R/frame/worktree-here.ts` | Worktrees | nicht im Plan. Kopf: „Wo man im Hauptbereich gerade ist, bezogen auf Worktrees“; einziger Importeur ist `stores/view.ts` |
| `R/frame/sidebar-activity-rows.ts` | Workflows (und Inbox) | nicht im Plan. Kopf: „Die Liste der Seitenleiste unter Workflows“; Importeure `SidebarWorkflowList.vue`, `agent-inbox/sidebar-rows.ts`, `c/agent-inbox/SidebarInboxList.vue` |
| `c/extensions/ExtensionDevelopmentSection.vue` | Kern-Erweiterung `extension-development` | Plan nennt sie. Einziger Importeur ist `R/plugins/extension-development/index.ts`; importiert den Store `extension-development` |

Grenzfälle, hier weiter als Rahmen gezählt **[Einschätzung]**: `TitleAttention.vue` (Summe aus dem Store `sessions`; Entscheidung 40 nennt „Aufmerksamkeit“ als Beitrag der Titelzeile), `OperationStack.vue` (Stapel des Fensters, zeigt Sessions und Anfragen der Agenten-API), `RightSidebarEmpty.vue`, `EmptyPane.vue`, `EmptyPaneChoices.vue` (bieten Sessions und Shells zur Wahl), `SidebarWorkspaceList.vue` (Workspaces mit dem Statuswort ihrer Sessions und Shells), `PaneMenu.vue` (Store `session-menu`), `EnvironmentRightSidebar.vue` (lädt `workflow/ReviewChat.vue`), `R/frame/ribbon-counts.ts`, `new-terminal-key.ts`, `session-search-key.ts` (Tasten des Rahmens mit Fachnamen).

Der umgekehrte Fall **[gelesen]**: Module mit Inhalt des Rahmens, die in einem Fachordner liegen. `R/sessions/split-view.ts` (Kopf: „Wie der Hauptbereich die Anordnung zeichnet“; 6 Importeure, 5 davon Rahmen und `stores/view`), `R/terminal/alt-alone.ts` (Kopf: „Alt allein öffnet das App-Menü“; einziger Importeur `TitleBarShell.vue`), `R/explorer/file-drag.ts` (Zugdaten für Dateien, Sessions, Shells und Felder; Ticket oberflaechen-architektur/07 will es nach `frame` ziehen), `R/explorer/fuzzy.ts` (unscharfe Suche; 7 der 9 Importeure liegen in der Suche). Sie tragen 13 der 39 Importe aus (b): `split-view` 5, `file-drag` 5, `fuzzy` 2, `alt-alone` 1 **[gezählt]**. Die übrigen 26 gehen an Wörter und Fakten der Bereiche: `sessions/status` 8, `terminal/shell-facts` 4, `sessions/session-facts` 3, `git-bar` 3, `sessions/start-steps` 2 und sechs einzelne.

### Nachtrag: eigene Importe von `R/search`, `R/setup`, `R/start`

Nicht in den Zahlen oben, weil der Auftrag als Importeure nur `R/frame/*.ts` nennt. **[gezählt]**, gleiche Muster:

- `R/search` (22 Dateien): 19 Importe in Bereiche. Reine Module: `explorer/fuzzy` 6, `terminal/mention` 4, `sessions/session-tree` 1. `src/shared`: `session`, `session-title`, `workflow/board` 2, `workflow/model` 2, `git/worktrees`, `explorer`. Davon liegen 14 in `search/sources/` (10 Dateien), dem Teil, den Stufe 4 zu Beiträgen der Bereiche macht.
- `R/setup` (2 Dateien): `sessions/new-session-form`, `shared/agent-provider`.
- `R/start` (2 Dateien): 8 Importe aus `shared/sandbox`, 1 aus `shared/session`.

## 2. Je Import die Stufe

Für jeden der 89 Importe aus (a) und (b). Die Zahlen sind **[gezählt]**, die Einordnung ist **[Einschätzung]** auf der Grundlage der Stufentabelle und der Entscheidungen 19, 36, 37, 40 **[gelesen]**. Zwei Regeln, die Spalte „Regel“ nennt je Zeile die angewandte. **Region:** Die importierende Datei bleibt Rahmen; eine Stufe löst den Import, wenn ihr Wortlaut die Region dieser Datei aus dem Register oder aus Beiträgen füllt. **Umzug der Fachdatei:** Die importierende Datei ist selbst eine Fachdatei (⚑); der Import verlässt den Rahmen, wenn die Datei ihrem Bereich zählt, in der Stufe ihrer Region oder ihres Bereichs. Stufe 5 („übrige Kernbereiche umziehen“) löst keinen Import einer Datei, die Rahmen bleibt: Dafür braucht es einen Mechanismus aus den Stufen 1 bis 4. Wörter für Titel und Status eines gezeigten Inhalts (`sessions/status`, `session-facts`, `terminal/shell-facts`) stehen überall unter „unklar“, weil der Ansichts-Vertrag `title` und `attention` nennt, aber kein Statuswort. Die Stufen 0, 6 und 7 lösen keinen Import aus (a) und (b); Stufe 6 trifft `frame/plugin-slots.ts` (Art e: `shared/studio`, `shared/autopilot`, `contract/ideation`).

| Gruppe | Importe | davon (a) | davon (b) | Dateien |
| --- | --- | --- | --- | --- |
| Stufe 1 | 10 | 10 | 0 | 1 |
| Stufe 2 | 6 | 5 | 1 | 2 |
| Stufe 3 | 14 | 13 | 1 | 5 |
| Stufe 4 | 6 | 5 | 1 | 5 |
| Stufe 5 | 5 | 4 | 1 | 3 |
| Stufe unklar, nächstliegend 1 | 1 | 0 | 1 | 1 |
| Stufe unklar, nächstliegend 2 | 1 | 1 | 0 | 1 |
| Stufe unklar, nächstliegend 3 | 14 | 2 | 12 | 7 |
| Stufe unklar, nächstliegend 4 | 3 | 0 | 3 | 2 |
| Stufe unklar, nächstliegend 5 | 4 | 3 | 1 | 3 |
| Keine Stufe | 25 | 7 | 18 | 21 |
| Summe | 89 | 50 | 39 | 46 |

**Stufe 1** (10)

| Datei | Ziel | Art | Regel | Grund der Einordnung |
| --- | --- | --- | --- | --- |
| `c/frame/MainPages.vue` | sessions/ArchiveList.vue, sessions/EndedList.vue, settings/SettingsPage.vue, workflow/WorkflowView.vue, workflows/WorkflowsView.vue, work-contexts/WorkContextPage.vue, outside-import/ImportView.vue, workflow/ReviewPage.vue, costs/CostsPage.vue, project-map/ProjectMapPage.vue | a | Region | „`MainPages.vue` liest nur noch das Register“ |

**Stufe 2** (6)

| Datei | Ziel | Art | Regel | Grund der Einordnung |
| --- | --- | --- | --- | --- |
| `c/frame/SidePanel.vue` | explorer/FileExplorer.vue, sessions/SessionTree.vue, settings/SettingsNavigation.vue, work-contexts/WorkContextsPanel.vue, project-map/ProjectMapPanel.vue | a | Region | „Linke Leiste und Ribbon aus dem Register“ |
| `c/frame/SidebarFeatureList.vue` ⚑ | workflow/feature-list | b | Umzug der Fachdatei | Fachdatei (Board), Liste der linken Leiste |

**Stufe 3** (14)

| Datei | Ziel | Art | Regel | Grund der Einordnung |
| --- | --- | --- | --- | --- |
| `c/frame/LayoutPane.vue` | preview/FilePreview.vue, terminal/PaneTerminal.vue, terminal/ShellPane.vue, sessions/ReadingView.vue, sessions/NativeChat.vue, workflows/monitor/RunMonitor.vue, preview/TicketCopyPreview.vue, sessions/WorktreeDiffPane.vue | a | Region | „Inhalte der Felder … aus dem Register“ |
| `c/frame/RightSidebarComposer.vue` ⚑ | sessions/NativeComposer.vue | a | Umzug der Fachdatei | Fachdatei (Sessions), Inhalt der rechten Leiste |
| `c/frame/RightSidebarContent.vue` | sessions/StartOverlay.vue, work-contexts/WorkContextBrief.vue | a | Region | „der gewählte Inhalt der rechten Leiste aus dem Register“ |
| `c/frame/RightSidebarReading.vue` ⚑ | sessions/ReadingView.vue, sessions/NativeChat.vue | a | Umzug der Fachdatei | Fachdatei (Sessions), Inhalt der rechten Leiste |
| `R/frame/sidebar-memory.ts` | sessions/session-facts | b | Region | gemerkter Inhalt der rechten Leiste (A10) |

**Stufe 4** (6)

| Datei | Ziel | Art | Regel | Grund der Einordnung |
| --- | --- | --- | --- | --- |
| `c/frame/EnvironmentStatusBar.vue` | agent-access/AccessStatus.vue | a | Region | „Statusleiste … aus Beiträgen“ |
| `c/frame/EnvironmentView.vue` | dialogs/EnvironmentDialogs.vue | a | Region | „ein Wirt des Rahmens für Dialoge“ |
| `c/frame/ProviderQuota.vue` ⚑ | settings/accounts, sessions/NativeProviderMark.vue | b, a | Umzug der Fachdatei | Fachdatei (Konten), Beitrag der Statusleiste |
| `c/frame/ProviderQuotaDetails.vue` ⚑ | sessions/NativeProviderMark.vue | a | Umzug der Fachdatei | Fachdatei (Konten), Beitrag der Statusleiste |
| `c/frame/TitleBar.vue` | sessions/RemoteControl.vue | a | Region | „Titelzeile aus Beiträgen“ (Entscheidung 40: Remote Control) |

**Stufe 5** (5)

| Datei | Ziel | Art | Regel | Grund der Einordnung |
| --- | --- | --- | --- | --- |
| `c/frame/EnvironmentTerminals.vue` ⚑ | terminal/ShellTerminal.vue, terminal/TerminalPane.vue | a | Umzug der Fachdatei | Fachdatei (Terminal); der Versuch in Stufe 1 ist zum Wegwerfen und löst in `main` nichts |
| `c/frame/RasterNotice.vue` ⚑ | sessions/NativeHistoryNotice.vue | a | Umzug der Fachdatei | Fachdatei (Sessions), zieht mit dem Bereich |
| `c/frame/StartingSessionPane.vue` ⚑ | sessions/build-announcement, terminal/PaneTerminal.vue | b, a | Umzug der Fachdatei | Fachdatei (Sessions), zieht mit dem Bereich |

**Stufe unklar, nächstliegend 1** (1)

| Datei | Ziel | Art | Regel | Grund der Einordnung |
| --- | --- | --- | --- | --- |
| `R/frame/view-transitions.ts` | explorer/edit-guard | b | Region | Rückfrage beim Verlassen; `canLeave()` im Vertrag (Stufe 1) läge nahe |

**Stufe unklar, nächstliegend 2** (1)

| Datei | Ziel | Art | Regel | Grund der Einordnung |
| --- | --- | --- | --- | --- |
| `c/frame/SidebarHeading.vue` | sessions/SessionFilterMenu.vue | a | Region | Entscheidung 36 (Kopf gehört zur Ansicht), aber keine Stufe nennt die Köpfe |

**Stufe unklar, nächstliegend 3** (14)

| Datei | Ziel | Art | Regel | Grund der Einordnung |
| --- | --- | --- | --- | --- |
| `c/frame/EnvironmentRightSidebar.vue` | workflow/ReviewChat.vue | a | Region | Prüfchat verdrängt den Inhalt der Leiste; kein „gewählter Inhalt“ |
| `c/frame/MovePaneDialog.vue` | sessions/status | b | Region | Liste der Felder mit Statuswort; der Vertrag nennt `title`, nicht den Status |
| `c/frame/PaneActions.vue` | sessions/SplitSessionButton.vue | a | Region | Entscheidung 36 (Kopf gehört zur Ansicht), aber keine Stufe nennt die Köpfe |
| `c/frame/RightSidebarContent.vue` | sessions/session-facts, sessions/status, terminal/shell-facts | b | Region | Titel und Statuswort des gezeigten Inhalts; der Vertrag nennt `title`, nicht den Status |
| `c/frame/RightSidebarEmpty.vue` | sessions/status, terminal/shell-facts | b | Region | leere Leiste bietet Sessions und Shells zur Wahl; kein „gewählter Inhalt“ |
| `c/frame/SidebarWorkspaceList.vue` | sessions/status, terminal/shell-facts | b | Region | Liste des Rahmens mit Feldern und ihrem Statuswort; wie MovePaneDialog |
| `R/frame/pane-announcement.ts` | sessions/session-facts, sessions/start-steps, sessions/status, terminal/shell-facts | b | Region | Ansage eines Feldes; der Vertrag nennt `title`, nicht Status und Aufbau |

**Stufe unklar, nächstliegend 4** (3)

| Datei | Ziel | Art | Regel | Grund der Einordnung |
| --- | --- | --- | --- | --- |
| `c/search/FileSearch.vue` | explorer/fuzzy, terminal/mention | b | Region | Stufe 4 nennt nur „Quellen der Suche“; die Datei ist eine Komponente der Suche |
| `c/search/FolderSearch.vue` | explorer/fuzzy | b | Region | Stufe 4 nennt nur „Quellen der Suche“; die Datei ist eine Komponente der Suche |

**Stufe unklar, nächstliegend 5** (4)

| Datei | Ziel | Art | Regel | Grund der Einordnung |
| --- | --- | --- | --- | --- |
| `R/App.vue` | whiteboard/WhiteboardHost.vue | a | Region | Stufe 5 nennt das Whiteboard nur als Bereich; `App.vue` bleibt Rahmen, die Art des Beitrags (Überlagerung) ist offene Frage zu G5 |
| `c/frame/EnvironmentView.vue` | sessions/SessionOverview.vue | a | Region | Raster ist eine Ansicht der Sessions (Entscheidung 19); `EnvironmentView.vue` bleibt Rahmen, und keine Stufe sagt, wann der Hauptbereich das Raster über das Register zeigt |
| `c/frame/EnvironmentView.vue` | sessions/SessionPicker.vue | a | Region | Popup über dem Hauptbereich; ob Dialog-Wirt (Stufe 4) oder Ansicht der Sessions (Stufe 5), sagt keine Stufe |
| `R/frame/workspace-view.ts` | sessions/start-steps | b | Region | Aufbau der neuen Session im Hauptbereich; hängt am Umzug von Sessions |

**Keine Stufe** (25)

| Datei | Ziel | Art | Regel | Grund der Einordnung |
| --- | --- | --- | --- | --- |
| `c/frame/EdgeDropZones.vue` | explorer/file-drag | b | – | Zugdaten; Ticket oberflaechen-architektur/07 löst es, keine Stufe nennt es |
| `c/frame/EdgeDropZones.vue` | sessions/split-view | b | – | Geometrie der Felder, liegt im Ordner `sessions`; keine Stufe nennt den Umzug |
| `c/frame/EmptyDropZone.vue` | explorer/file-drag | b | – | Zugdaten; Ticket oberflaechen-architektur/07 löst es, keine Stufe nennt es |
| `c/frame/LayoutArea.vue` | sessions/split-view | b | – | Geometrie der Felder, liegt im Ordner `sessions`; keine Stufe nennt den Umzug |
| `c/frame/LayoutPane.vue` | sessions/split-view | b | – | Geometrie der Felder, liegt im Ordner `sessions`; keine Stufe nennt den Umzug |
| `c/frame/OperationStack.vue` | sessions/status | b | – | Stapel der Hinweise bleibt Rahmen; Stufe 4 nennt nur den Wirt |
| `c/frame/OperationStack.vue` | agent-access/AccessRequests.vue | a | – | Art des Beitrags fehlt (Plan, „Offene Fragen“) |
| `c/frame/PaneDropZones.vue` | explorer/file-drag | b | – | Zugdaten; Ticket oberflaechen-architektur/07 löst es, keine Stufe nennt es |
| `c/frame/RightSidebarContent.vue` | explorer/file-drag | b | – | Zugdaten; Ticket oberflaechen-architektur/07 löst es, keine Stufe nennt es |
| `c/frame/RightSidebarDrop.vue` | explorer/file-drag | b | – | Zugdaten; Ticket oberflaechen-architektur/07 löst es, keine Stufe nennt es |
| `c/frame/SplitDivider.vue` | sessions/split-view | b | – | Geometrie der Felder, liegt im Ordner `sessions`; keine Stufe nennt den Umzug |
| `c/frame/TitleBarShell.vue` | terminal/alt-alone | b | – | Taste des App-Menüs, liegt im Ordner `terminal`; keine Stufe nennt den Umzug |
| `c/search/FileSearch.vue` | explorer/FileGlyph.vue | a | – | Symbol einer Trefferzeile, keine Quelle der Suche |
| `c/search/SearchGroupHead.vue` | explorer/FileGlyph.vue | a | – | Symbol einer Trefferzeile, keine Quelle der Suche |
| `c/search/SearchHitRow.vue` | explorer/FileGlyph.vue | a | – | Symbol einer Trefferzeile, keine Quelle der Suche |
| `c/setup/SetupActions.vue` | sessions/ProviderSegment.vue, workflow/StartSessionToggle.vue | a | – | Einrichtung bleibt Rahmen; keine Stufe nennt sie |
| `c/setup/SetupDialog.vue` | workflow/WorkflowDialog.vue, sessions/new-session-form | a, b | – | Einrichtung bleibt Rahmen; keine Stufe nennt sie |
| `c/start/RecentCard.vue` | sessions/status | b | – | Startseite bleibt Rahmen; keine Stufe nennt sie |
| `c/start/StartCardDetails.vue` | sessions/status | b | – | Startseite bleibt Rahmen; keine Stufe nennt sie |
| `c/ui/DiffBody.vue` | git-bar/diff-fold | b | – | `ui/` bleibt Rahmen (A22: Host-API); Ziel ist die bestehende Kern-Erweiterung Git |
| `c/ui/DiffTable.vue` | git-bar/review-files | b | – | `ui/` bleibt Rahmen (A22: Host-API); Ziel ist die bestehende Kern-Erweiterung Git |
| `c/ui/GitDiffNumbers.vue` | git-bar/review-files | b | – | `ui/` bleibt Rahmen (A22: Host-API); Ziel ist die bestehende Kern-Erweiterung Git |
| `R/frame/edge-drop.ts` | sessions/split-view | b | – | Geometrie der Felder, liegt im Ordner `sessions`; keine Stufe nennt den Umzug |

### Importe, für die keine Stufe zuständig ist

Die zweite Prüfung nannte `setup` → Board und Sessions (3), `search` → `explorer` (3), `OperationStack` → `agent-access`, `PaneActions` → Sessions, `SidebarHeading` → Sessions. Geprüft und ergänzt:

1. **`setup` → Sessions und Board: 4 Importe [gezählt]** (3 Komponenten: `sessions/ProviderSegment.vue`, `workflow/StartSessionToggle.vue`, `workflow/WorkflowDialog.vue`; 1 reines Modul: `sessions/new-session-form`). Bestätigt. Dazu aus (c) und (e), ohne Stufe: Store `workflow-board`, `shared/agent-provider` 2, `shared/git` 2.
2. **`search` → `explorer/FileGlyph.vue`: 3 Importe [gezählt]** (`FileSearch.vue`, `SearchGroupHead.vue`, `SearchHitRow.vue`). Bestätigt. Dazu 3 Importe reiner Module (`explorer/fuzzy` 2, `terminal/mention` 1), für die Stufe 4 nur dann gilt, wenn die Dateisuche als „Quelle“ zählt.
3. **`OperationStack.vue` → `agent-access/AccessRequests.vue` (1) und `sessions/status` (1).** Bestätigt; der Plan nennt die fehlende Art des Beitrags selbst.
4. **`PaneActions.vue` → `sessions/SplitSessionButton.vue` (1), `SidebarHeading.vue` → `sessions/SessionFilterMenu.vue` (1).** Seit Entscheidung 36 gibt es die Regel („bringt die Ansicht selbst mit“), aber keine Stufe nennt die Köpfe von Feld und Seitenleiste. Stufe 4 nennt aus Entscheidung 36 nur Statusleiste und Titelzeile.
5. **Neu: Zugdaten, 5 Importe** von `explorer/file-drag` in `EdgeDropZones`, `EmptyDropZone`, `PaneDropZones`, `RightSidebarDrop`, `RightSidebarContent`. Ticket oberflaechen-architektur/07 (Status `needs-triage`) würde sie lösen; keine Stufe hängt daran.
6. **Neu: Geometrie der Felder, 5 Importe** von `sessions/split-view` in `EdgeDropZones`, `LayoutArea`, `LayoutPane`, `SplitDivider`, `frame/edge-drop.ts`.
7. **Neu: `TitleBarShell.vue` → `terminal/alt-alone` (1).**
8. **Neu: `ui` → `git-bar`, 3 Importe** (`DiffBody` → `diff-fold`, `DiffTable` und `GitDiffNumbers` → `review-files`); dazu 2 aus `shared/git/diff-lines`. `ui/` wird mit A22 Host-API und importiert hier eine Kern-Erweiterung.
9. **Neu: `start` → `sessions/status`, 2 Importe** (`RecentCard.vue`, `StartCardDetails.vue`); dazu aus (e) 10 Importe aus `shared/sandbox` und `shared/session`.
10. **Neu, Stufe unklar (23 Importe, Tabelle oben):** die 5 aus den Punkten 2 und 4, dazu 18: `App.vue` → `WhiteboardHost` (Art des Beitrags ist offene Frage zu G5), `EnvironmentView.vue` → `SessionOverview` und `SessionPicker` (2), `EnvironmentRightSidebar.vue` → `workflow/ReviewChat.vue`, 12 Wörter für Titel und Status in `RightSidebarContent` (3), `RightSidebarEmpty` (2), `MovePaneDialog` (1), `SidebarWorkspaceList` (2) und `frame/pane-announcement.ts` (4), `frame/view-transitions.ts` → `explorer/edit-guard`, `frame/workspace-view.ts` → `sessions/start-steps`.

Zusammen: 41 der 89 Importe deckt der Wortlaut einer Stufe, 23 sind unklar, 25 hat keine Stufe.

Zwei Vorbehalte zur Einordnung **[Einschätzung]**:

- **34 der 36 Importe der Stufen 1 bis 4 zeigen in einen Bereich, der erst in Stufe 5 Erweiterung wird [gezählt: Ziel weder `explorer` noch `costs`]**; 27 davon stehen in Dateien, die Rahmen bleiben. Stufe 1 löst die 10 Importe von `MainPages.vue` nur, wenn alle 10 Seiten aus 8 Bereichen schon in Stufe 1 im Register stehen; nur Kosten zieht vor Stufe 5 um. Dasselbe gilt für `SidePanel.vue` in Stufe 2 (4 der 5 Listen gehören Bereichen der Stufe 5), `LayoutPane.vue` in Stufe 3 (alle 8) und die Beiträge für Statusleiste und Titelzeile in Stufe 4. Der Plan sagt nicht, wer diese Ansichten und Beiträge bis Stufe 5 anmeldet. Liest man die Stufen so, dass ein Import erst mit dem Umzug seines Zielbereichs fällt, lösen die Stufen 1 bis 4 zusammen 2 Importe (`CostsPage`, `FileExplorer`), und 34 wandern nach Stufe 5.
- `EnvironmentTerminals.vue` steht bei Stufe 5, weil der Versuch in Stufe 1 zum Wegwerfen ist (Entscheidung 37). Der Plan sagt nicht, in welcher Stufe die Datei in `main` entfällt.

## 3. Größe je Stufe

**Größe nach berührten Dateien, keine Schätzung des Aufwands.** „Kerndateien“ sind die bestehenden Dateien, die eine Stufe nach ihrem Wortlaut und der Tabelle „Ausgangswert“ des Plans ändern muss; die Auswahl ist **[Einschätzung]** aus **[gelesen]**. Die Spalten daneben sind **[gezählt]**: wie viele weitere Dateien eine der Kerndateien importieren (Muster wie oben, bei Tests zusätzlich `vi.mock('…')`). Das ist eine Obergrenze für Mitänderungen, nicht deren Zahl. Neue Dateien (Register, `ViewHost`, Daten der neuen Erweiterungen) sind nicht gezählt. Der Namensspiegel zählt `tests/unit/<pfad>/<name>*.test.ts` zu den Kerndateien.

Bezugsgrößen **[gezählt]**: 5643 Quelldateien unter `src`, 3504 Dateien unter `tests/unit` (3387 `*.test.ts`), 252 unter `tests/e2e`. Von den E2E-Dateien importieren 7 überhaupt etwas aus `src`, keine eine der Kerndateien: E2E fährt die gebaute App und ist über Importe nicht zuzuordnen. Betroffene E2E-Fälle nennt `node tests/e2e/run.mjs --affected` je Diff.

Nachgezählte Zahlen des Plans **[gezählt]**: Store `view` 142 Dateien unter `src` und 199 Testdateien (stimmt; `c/frame` 27, andere Komponentenordner 39, Composables 39, Stores 34, `plugins` 3); `frame/layout` 50 und 60 (stimmt); Store `plugin-slots` 45 und 21 (stimmt). Dazu: `frame/pages.ts` 29 und 7, `frame/plugin-slots.ts` 9 und 5, `MainPages.vue` 1 und 3, `SidePanel.vue` 1 und 10, `LayoutPane.vue` 1 und 0.

| Stufe | Kerndateien (müssen sich ändern) | davon unter `src` | weitere `src`-Dateien, die sie importieren | Testdateien mit Import (`tests/unit`) | Testdateien mit Import (übrige `tests/`) | `tests/e2e` mit Import | Tests nach Namensspiegel |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | 10 | 10 | 261 | 278 | 5 | 0 | 19 |
| 2 | 20 | 18 | 90 | 121 | 8 | 0 | 22 |
| 3 | 15 | 15 | 94 | 87 | 0 | 0 | 10 |
| 4 | 23 | 23 | 102 | 145 | 0 | 0 | 21 |
| 1 ohne Store `view` | 9 | 9 | 145 | 96 | 5 | 0 | 9 |

Kerndateien je Stufe:

- **Stufe 0:** keine Datei unter `src`. Ändert `.fallowrc.jsonc` (die Zone `renderer-frame` deckt heute nur `c/frame/**/*.vue`) und legt die Listen aus A13 und A17 an; 5 Dateien unter `tests/lint` lesen `.fallowrc.jsonc`. Was die Listen aufnehmen müssen, steht in Abschnitt 1: 205 Importe in 72 Dateien als Erlaubnisliste, 16 Fachdateien in `frame`, 7 Stores und 13 Composables ohne Klasse, 142 Dateien für den Store `view`.
- **Stufe 1 (10):** `MainPages.vue`, `frame/pages.ts`, `frame/view-history.ts`, `frame/view-reducer.ts`, `stores/view.ts`, `R/plugins/define.ts`, `R/plugins/index.ts`, `shared/plugins/define.ts`, `shared/plugins/registry.ts`, `shared/plugins/manifest-to-plugin.ts`. Die große Zahl kommt vom Store `view` (142 und 199); nach Entscheidung 31 steigen seine Importeure über alle Stufen verteilt um. Der Versuch mit dem Terminal (Wegwerfen) berührt zusätzlich `EnvironmentTerminals.vue`, `EnvironmentView.vue`, `LayoutArea.vue`, `LayoutPane.vue`, `RightSidebarContent.vue`, `use-terminal-slots`. Die Tickets oberflaechen-architektur/02 und /04, an denen die Stufe hängt, stehen auf `needs-triage`.
- **Stufe 2 (20, davon 18 unter `src`):** `SidePanel.vue`, `AppRibbon.vue`, `RibbonButton.vue`, `SidebarHeading.vue`, `frame/ribbon.ts`, `ribbon-entries.ts`, `ribbon-counts.ts`, `ribbon-order.ts`, `sidebar-lists.ts`, `use-ribbon-areas`, `use-ribbon-counts`, `use-ribbon-layout`, `shared/core-ribbon-areas.ts`, `shared/ribbon-areas.ts`, `shared/settings.ts`, `shared/plugins/index.ts`, `extensions/SettingsExtensions.vue`, `R/extensions/core-entries.ts`, `tests/support/ribbon-probe.ts`, `ribbon-probe-renderer.ts`. Dazu die beiden Bereiche, die umziehen (zweite Tabelle): Explorer 14 Dateien, Kosten 59.
- **Stufe 3 (15):** `frame/layout.ts`, `LayoutPane.vue`, `frame/plugin-slots.ts`, `frame/tab-bar.ts`, `MovePaneDialog.vue`, `frame/pane-showing.ts`, `frame/layout-memory.ts`, `shared/contract/stored-layout.ts`, `stores/right-sidebar.ts`, `RightSidebarContent.vue` (diese 10 nennt der Plan unter „Ausgangswert“), dazu `RightSidebarReading.vue`, `RightSidebarComposer.vue`, `RightSidebarEmpty.vue`, `frame/sidebar-memory.ts`, `frame/pane-announcement.ts`. Ticket oberflaechen-architektur/03 steht auf `needs-triage`.
- **Stufe 4 (23):** `EnvironmentStatusBar.vue`, `TitleBar.vue`, `TitleBarShell.vue`, `TitleAttention.vue`, `ProviderQuota.vue`, `ProviderQuotaDetails.vue`, `OperationStack.vue`, `stores/notices.ts`, `stores/dialogs.ts`, `dialogs/EnvironmentDialogs.vue`, `dialogs/EnvironmentQuestions.vue`, `use-search-sources`, `use-environment-search-sources`, die 10 Dateien in `R/search/sources/`. Hängt am Plan der Komponenten-Bibliothek; dessen Dateien sind nicht gezählt.
- **Stufe 5:** 12 Bereiche mit eigenem Ordner und die 40 fachlichen Dialoge, zweite Tabelle. Konten hat keinen eigenen Ordner und fehlt dort (`ProviderQuota*.vue` steht bei Stufe 4, die zwei Dialoge bei den 40). Gezählt sind die Dateien in den Ordnern der Bereiche unter `components/` und `R/`; ihre Stores und Composables liegen flach in `stores/` und `composables/` und sind nicht zugeordnet. Wie viele der 1080 Dateien sich ändern, hängt an Entscheidung 44 (Umstellung auf Basis-Komponenten im selben Schritt): Ohne sie sind es die Daten der Erweiterung, die 30 Importeure des Stores `view` und die Importpfade; mit ihr jede Datei mit eigenem Knopf, Hinweis oder Dialog.
- **Stufe 6:** die 11 Beiträge nach Maß in `R/plugins/define.ts`; Store `plugin-slots` 45 und 21, `frame/plugin-slots.ts` 9 und 5. Nicht weiter gezählt.
- **Stufe 7:** Dokumente; keine Datei unter `src`.

| Bereich (Stufe) | Dateien in seinen Ordnern | davon importieren den Store `view` | `src`-Dateien außerhalb, die hineinimportieren | Testdateien mit Import (`tests/unit`) | übrige `tests/` |
| --- | --- | --- | --- | --- | --- |
| 2 Explorer | 14 | 2 | 48 | 41 | 0 |
| 2 Kosten | 59 | 4 | 12 | 23 | 0 |
| 5 Sessions | 327 | 13 | 207 | 245 | 1 |
| 5 Terminal | 36 | 0 | 59 | 36 | 0 |
| 5 Board | 233 | 3 | 62 | 132 | 0 |
| 5 Workflows | 88 | 9 | 10 | 36 | 0 |
| 5 Arbeitsstände | 90 | 0 | 26 | 39 | 0 |
| 5 Projektkarte | 17 | 1 | 2 | 3 | 0 |
| 5 Einstellungen | 75 | 1 | 37 | 46 | 0 |
| 5 Vorschau | 122 | 3 | 62 | 111 | 1 |
| 5 Autopilot | 8 | 0 | 16 | 12 | 0 |
| 5 Agentenzugriff | 18 | 0 | 5 | 9 | 0 |
| 5 Import | 10 | 0 | 4 | 3 | 0 |
| 5 Whiteboard | 16 | 0 | 10 | 10 | 0 |
| 5 Dialoge (40 fachliche) | 40 | 0 | 2 | 22 | 0 |
| Stufe 5 zusammen | 1080 | 30 | 334 | 680 | 2 |

Lesehilfe: „davon importieren den Store `view`“ ist die Untergrenze dessen, was A17 in diesem Bereich umstellt. Die Testdateien überschneiden sich zwischen den Bereichen und Stufen; die Summen je Zeile lassen sich nicht addieren.

## 4. Warum vier Seiten direkt in `MainPages.vue` entstanden

**Für keine der vier Seiten ist ein Grund belegt.** Weder Ticket noch Commit-Nachricht, Spec oder ADR nennt den Weg über die Erweiterung oder begründet den direkten Weg. Belegt ist die Folge der Ereignisse.

Wann der Weg über die Erweiterung da war **[gelesen: `git log`]**:

- `MainPages.vue` und `frame/pages.ts` entstehen am 10.12.2026 in `366485f5a` (technik/178, „Navigation an einer Stelle, Seiten aus einem Register“), in `main` über PR #20 am 12.12.2026.
- erweiterungen/03 ist am 17.12.2026 geschrieben (`baa8aaa3b` 07:52 mit `pages` in `src/shared/plugins/define.ts`, `d34cc48e1` Renderer-Teile mit Seiten, `5b8a4555f` Rezept „Neue Kern-Erweiterung“, `8a63de035` „gebaut in Welle 3“ 08:10) und kommt mit PR #49 am **18.12.2026 10:15** nach `main` (Merge `94b02eb4a`). Seit diesem Merge gibt es `src/shared/plugins/define.ts` in `main`.

| Seite | Commit, Datum des Autors | Ticket | In `main` | Plugin-API im Baum des Commits | Grund |
| --- | --- | --- | --- | --- | --- |
| Arbeitsstände (`WorkContextPage`) | `4e9f33d97`, 17.12.2026 11:28 | native-agent-sessions/53 | PR #100, Merge `8aac74c63`, 20.12.2026 04:20 | nein: `src/shared/plugins/` fehlt, erweiterungen/03 ist kein Vorfahr | kein Grund belegt |
| Kosten (`CostsPage`) | `a15abf031` (`'costs'` in `frame/pages.ts`) und `6934a177f` (`MainPages.vue`), 19.12.2026 07:58 | kosten/06 | PR #118, Merge `834600887`, 19.12.2026 15:54 | ja | kein Grund belegt |
| Importseite (`ImportView`) | `923b81cc7`, 21.12.2026 18:12 | outside-file-sync/03 | PR #304, Merge `5e353b026`, 22.12.2026 04:37 | nein: `src/shared/plugins/` fehlt, erweiterungen/03 ist kein Vorfahr | kein Grund belegt |
| Projektkarte (`ProjectMapPage`) | `97657302c`, 21.12.2026 19:24 | Commit nennt keins. projektkarte/04: Der Nachfolger `8e3ebc997` (21.12.2026) hakt dort „Die Seite steht als Ribbon-Bereich und unter ‚Gehe zu‘“ ab; derselbe Commit führt studio-ecs/14 („Projektkarte mit Studio verbinden“) nach | PR #292, Merge `a389db1d1`, 22.12.2026 11:13 | ja | kein Grund belegt |

Alle Zeilen **[gelesen]**: `git log -S<Komponente> --reverse -- R/components/frame/MainPages.vue`, `git log -S` auf `frame/pages.ts`, `git merge-base --is-ancestor baa8aaa3b <commit>`, `git ls-tree <commit> src/shared/plugins/`, erster Merge auf der Hauptlinie von `origin/main`, der den Commit enthält.

Was die Quellen sagen **[gelesen]**:

- **Zwei der vier Seiten entstanden auf Branches ohne die Plugin-API.** Arbeitsstände wurde am selben Tag wie erweiterungen/03 geschrieben, auf einem Branch, der sie nicht enthielt, und kam zwei Tage nach PR #49 nach `main`. Die Importseite wurde am 21.12.2026 auf einem Branch geschrieben, dessen Stand vor PR #49 abzweigt (gemeinsamer Vorfahr `30fb9f4c4` vom 18.12.2026), und kam am 22.12.2026 nach `main`. Beim Merge war der Weg da; umgestellt wurde nicht.
- **Zwei entstanden mit der Plugin-API im Baum:** Kosten am 19.12.2026, einen Tag nach PR #49, und die Projektkarte am 21.12.2026. Der Commit der Projektkarte ändert selbst `tests/unit/shared/plugins/ribbon-areas.test.ts` und `ribbon-probe.test.ts`.
- **Die Projektkarte gab es vor ihrer Seite:** `components/project-map/` und `R/project-map/` entstehen in `35233d917` (21.12.2026, „Projektkarte und Baumtabelle aus dem gemeinsamen Projektstand anzeigen“); `97657302c` legt `ProjectMapPage.vue` und `ProjectMapPanel.vue` an und trägt den Bereich in `src/shared/ribbon-areas.ts`, `frame/ribbon*.ts`, `frame/pages.ts` und `MainPages.vue` ein.
- **Tickets:** native-agent-sessions/53 verlangt, „Arbeitsstände in den bestehenden Fensterrahmen und die Navigation ein[zu]fügen“. Die dort genannten Entscheidungen legen den Ort fest, nicht den Weg: D06 in `specs/m15-entscheidungen.md` („Ribbon, linke Liste, Haupteditor, Chat und vorhandenes rechtes Sidepanel nutzen“) und ADR 0027 (dieselben Regionen „verwenden denselben Bestand“); beide nennen weder Erweiterung noch Plugin. kosten/06, outside-file-sync/03 und projektkarte/04 nennen weder Erweiterung noch Plugin noch Q11 (`grep -i 'erweiterung|plugin|Q11|kern|definePlugin'` ohne Treffer zum Thema). `projektkarte/spec.md`, Entscheidung 3: „ein eigener Ribbon-Bereich mit ganzer Seite, wie das Feature Backlog“.
- **Commit-Nachrichten:** `a15abf031` sagt „Ansicht costs mit Umfang für kosten/07 im Rahmen“, ohne Begründung. `b0a12e1f6` (19.12.2026, „kosten: Architektur und Rezept ‚Seite mit Angaben‘ nachgeführt“) schreibt den direkten Weg mit Kosten als Beispiel in `docs/howto/ansicht-im-hauptbereich.md`.
- **Allgemeine Regel, in keinem der Tickets genannt:** Das Rezept `ansicht-im-hauptbereich.md` sagt seit `5b8a4555f` (erweiterungen/03): „Gehört die Seite zu einer Kern-Erweiterung, steht sie in ihren Daten …“, sonst gelten die Schritte über `pages.ts` und `MainPages.vue`. Beim Merge der Kosten hielt `corePlugins` vier Erweiterungen (Canvas, Inbox, Systemmonitor, Worktrees); keine der vier Seiten gehörte zu einer davon.
- **Q11** (`.scratch/erweiterungen/spec.md:31`) nennt als fest „Sessions, Terminal, Explorer, Board, Autopilot, Rahmen und Einrichtung“. Kosten, Arbeitsstände, Import und Projektkarte nennt Q11 nicht, und keines der vier Tickets beruft sich darauf.
- **ADR:** kein ADR unter `docs/adr/` verbindet eine der vier Seiten mit Kern-Erweiterung, Plugin oder `definePlugin` (`grep` mit beiden Wortgruppen im Abstand von 120 Zeichen, ohne Treffer).

Dazu **[Einschätzung aus gelesenem Code]**, als Grund nirgends genannt: Eine Seite einer Erweiterung war beim Merge von PR #49 nur ein Name mit `filter` und `hidden` („Eine Hauptseite: ihr Name ist die Ansicht“, `PluginPage` in `94b02eb4a`). Kosten (`{ kind: 'costs'; scope? }`) und Arbeitsstand (`workContext` mit `id`) sind Seiten mit Angaben; dafür hatte der Behälter `pages` keine Form, und er hat sie heute nicht. Importseite und Projektkarte sind einfache Seiten (`simplePages`) und hätten gepasst.

## Grenzen der Zählung

- Gezählt sind Anweisungen `from '…'` und `import('…')` nach Muster, ohne den Quelltext zu parsen. Ein Treffer in einem Kommentar oder einer Zeichenkette zählt mit; in `src/` blieb kein relativer Pfad unaufgelöst, was dagegen spricht, dass es viele sind. Seiteneffekt-Importe (`import './x.css'`) und Zugriffe ohne Import (globale Komponenten, `provide`/`inject`, Namen von Befehlen und Ereignissen) zählen nicht.
- Die Zahl ist die der Anweisungen, nicht der importierten Namen und nicht der verschiedenen Ziele; beide stehen dabei, wo sie abweichen.
- Importeure sind nur die im Auftrag genannten Teile der Rahmenseite. `R/search`, `R/setup`, `R/start`, `R/extensions`, die als Rahmen gelisteten Stores und Composables und `main.ts` sind als Importeure nicht gezählt (Nachtrag in Abschnitt 1 für die ersten drei). Die Zuordnung selbst nennt 5 Stores und 9 Composables der Klasse „Rahmen“, die Bereiche importieren.
- Die Klassen der Stores und Composables stammen aus `zuordnung-stores-composables.md` („automatisch erhoben, Klassen ungeprüft“) und Entscheidung 57. Sie decken nur, was `c/frame/*.vue` und `App.vue` importieren: 7 Stores und 13 Composables der breiteren Rahmenseite haben keine Klasse und stehen in eigenen Tabellen, nicht in (c) und (d). Nach A13 („ohne Eintrag gilt als Bereich“) kämen 22 Importe dazu.
- Die Einordnung von `src/shared` und der Ordner unter `R/` als Fach, neutral oder Rahmen ist meine, weil der Plan dafür keine Regel hat. `shared/sandbox` (12 Importe) und die Module der Anbieter (4) haben keinen Bereich in der „Einteilung“; ohne sie sind es 49 statt 65 in (e). `shared/session.ts` allein trägt 18.
- Die Liste der Fachdateien in `frame` beruht auf Namen, Kopfkommentar und Importen. Die Grenzfälle sind benannt und nicht umgebucht.
- Abschnitt 2 ordnet nach dem Wortlaut der Stufen. Ob eine Stufe einen Import wirklich löst, entscheidet der Entwurf zu G5; „unklar“ und „keine Stufe“ sind Lesarten, keine Messung.
- Abschnitt 3 zählt bestehende Dateien und ihre Importeure, keine Zeilen, keine neuen Dateien und keinen Aufwand. Die Auswahl der Kerndateien je Stufe ist eine Lesart des Plans. Tests sind nach Import zugeordnet; ein Test, der eine Datei nur über eine andere erreicht, zählt nicht, E2E gar nicht.
- Abschnitt 4 liest die Historie von `origin/main` in diesem Klon. Datum „in `main`“ ist das Commit-Datum des ersten Merges auf der Hauptlinie. Gespräche, PR-Beschreibungen auf GitHub und Sitzungsprotokolle sind nicht gelesen; ein dort genannter Grund fehlte hier.
