# Wege der Importe in Rahmen-Stores

Für jeden Import eines Bereichs in einen Store des Rahmens der Ersatz (Entscheidung 117). Quelle: die Listen unter `scripts/quality/app-frame/store-importers/` auf `9778abb16`, genutzte Mitglieder per Skript aus den importierenden Dateien gelesen, am 25.12.2026. Zusammen 499 Importe; 217 davon gehen in die vier gemeinsamen Dienste `environment` (80), `settings` (50), `dialogs` (47) und `notices` (40) und bleiben (Entscheidung 97). Die übrigen 282 stehen hier. `FrameApi`, `ViewPlace` und der Vertrag: Plan [App-Rahmen als reine Hülle](../specs/app-rahmen-als-huelle.md), „Ansichts-Vertrag“.

Das Skript liest nur Zugriffe über den Namen des Stores. Wo ein Bereich ein Mitglied nutzt, das hier fehlt, gilt der Weg der Gruppe; passt keiner, ist das eine Frage an den Nutzer, kein neues Mitglied auf Verdacht.

Nachtrag vom 25.12.2026: Mit #333 und #351 aus `main` sind es 513 Importe, 498 auf den Listen und 15 nur gemeldet (Kommentar in Ticket 18). Von den 15 gehen fünf in die vier Dienste und bleiben. Drei gehören zu Ticket 50 (`AutopilotList.vue` in `view` und `plugin-slots`, `use-autopilot-templates.ts` in `plugin-slots`), sieben zu Ticket 55: `use-steered-views.ts` in `view` (mit `quiet` in `navigate`), `view-open`, `view-history` und `plugin-register`, `agent-steering.ts` in `view`, `drag` und `overlays`. Die Wege stehen unten; für `plugin-register` liest `use-steered-views` das Register über die Rahmen-API, das legt Ticket 55 fest. Ticket 25 zählt neu, bevor es die Sperre scharf stellt.

| Store | Importe | Mitglieder | Weg |
| --- | --- | --- | --- |
| `view` | 79 | `navigate`, `navigatePluginPage` | `FrameApi.navigate`; ganze Anordnungen `openWorkspace` |
| | | `view`, `page`, `activePane`, `activeFile`, `activeTerminal`, `panes`, `layout`, `arrangement`, `isSplit`, `terminalIds`, `contentOf`, `newSessionShown` | `FrameApi.shown` (Felder, Seiten, Tabs dahinter, was aktiv ist) |
| | | `onNavigated`, `changed` | Beobachten von `FrameApi.shown` in einem Folger der Erweiterung |
| | | `worktree`, `overviewWorktree` | `FrameApi.folder` |
| | | `hasKeys` | `ViewPlace.active` |
| | | `restorations` | entfällt: Der Rahmen stellt selbst wieder her, die Ansicht antwortet mit `resolve` |
| `plugin-slots` | 32 | alle | Fähigkeiten in Stufe 6 (Tickets 62 und 79 bis 82) oder Ansicht, je nach „Ziel je Art von Beitrag“; bis dahin erlaubt (Entscheidung 118) |
| `drawer` | 23 | `narrow`, `visible`, `rightDrawerVisible`, `rightExpanded`, `open` | `FrameApi.sidebars` (lesen) |
| | | `close`, `closeRightDrawer`, `toggleRight` | `FrameApi.sidebars.close` |
| | | `show`, `focusWorkspace` | `FrameApi.sidebars.openArea` |
| | | `revealRight`, `showGit`, `dismissGit`, `rightContent` | `FrameApi.showRight`, für Git mit `remember: false`; lesen über `shown` |
| `startup` | 22 | alle (`sessionBlock`, `sessionBlockText`, `providerState`, `requireClaude`, `recheck` …) | `FrameApi.start` |
| `view-panes` | 21 | `closePane`, `closeDeletedFiles` | `FrameApi.close`; gelöschte Dateien über `resolve` |
| | | `canClosePane`, `maximized`, `dividerMoving` | `ViewPlace` |
| | | `activate`, `fillPane`, `splitAt`, `side` | `FrameApi.navigate` mit `at` |
| | | `sessionsInArrangement`, `arrangementPanes`, `retainedPanes` | `FrameApi.shown` |
| | | `keepMissing` | `resolve` mit `'pending'` |
| | | `restore`, `balancePanes`, `isPaneLocked`, `setPaneLocked` | zieht in den Rahmen: Knöpfe und Menüeinträge für Größe und Sperre zeichnet der Kopf des Feldes |
| `view-open` | 17 | `open`, `showFile`, `showFileBeside`, `showFileFromTerminal`, `showAlone`, `showOverlay` | `FrameApi.navigate` mit `at` |
| | | `queueJump`, `takeJump`, `jumpOf` | `jump` in `navigate`; die Ansicht bekommt ihn mit den Angaben |
| `view-tabs` | 16 | `openInNewTab`, `showTab`, `showWorkspace` | `FrameApi.navigate` und `openWorkspace`; ein offener Inhalt führt zu seinem Tab |
| | | `paneOfFile`, `paneOfSession`, `paneOfTerminal`, `sessionsInPanes`, `filesInPanes`, `tabPanes`, `frontTab`, `tabList` | `FrameApi.shown`, für den Workspace des vorderen Tabs `workspace` |
| | | `refreshHidden` | `resolve` |
| | | `canMoveToTab` | zieht in den Rahmen (Menü des Feldes) |
| `right-sidebar` | 15 | `showSession`, `showShell`, `createChatShell` | `FrameApi.showRight` |
| | | `sessionId`, `shellId`, `terminalId`, `followsTab` | `FrameApi.shown` mit `place.region === 'right'` |
| | | `canDock`, `canMoveSession`, `canMoveShell` | `regions` und `candidates` der eigenen Ansicht |
| `overlays` | 11 | `covered`, `top`, `topAt`, `has`, `stack` | `FrameApi.covered` |
| `drag` | 11 | `marks`, `dragging`, `fileDragStarted`, `contentDragStarted`, `fileDragEnded` | `FrameApi.drag` |
| | | `picker`, `pickerOpen`, `pickerFor`, `openPicker`, `closePicker`, `shellAvailable` | zieht zu den Sessions, mit `SessionPicker.vue` (Ticket 45); ob das Popup offen ist, sagt `covered` |
| `sidebar` | 9 | `setArea`, `setCollapsed` | `FrameApi.sidebars.openArea` (klappt nur mit `reveal` auf), `close` |
| | | `areaOf`, `collapsed`, `shown`, `right`, `windowWidth` | `FrameApi.sidebars` (lesen, mit `widths`) |
| `leave-guards` | 6 | `guardPage`, `registerLeaveGuard`, `unregisterLeaveGuard` | `unsaved` und `leave` im Renderer-Teil |
| | | `hasGuardedUnsaved` | `FrameApi.unsaved` |
| `document-focus` | 5 | `enter`, `exit`, `pane`, `active` | zieht in den Rahmen: Den Knopf für die Dokumentansicht zeichnet der Kopf des Feldes; `navigate` verlässt sie |
| `plugin-register` | 4 | `plugins`, `running` | `capabilities.ts` und `leaving.ts` gehören zum Rahmen (Zuordnung in Ticket 84); `browser-tabs.ts` fragt die Fähigkeit |
| | | `userAreas` | Daten der Bereiche aus dem Register, lesend in den Einstellungen (Ticket 53) |
| `view-history` | 4 | `jump` | `jump` in `navigate` |
| | | `previous`, `back` | `FrameApi.previous` (nur lesen) und `back`; für den Knopf der Kosten der Befehl „Zurück“ des Rahmens (`src/shared/commands.ts`) |
| `recent-items` | 2 | `note` | entfällt: Der Rahmen notiert beim `navigate` |
| `reading-positions` | 2 | `attach`, `bindMode` | zieht zur Vorschau (Ticket 51); der Verlauf merkt je Eintrag nur eine Angabe der Ansicht |
| `start-report` | 1 | `markUsable` | entfällt: Der Rahmen meldet „bedienbar“ mit der ersten gezeichneten Ansicht links |
| `user-extensions` | 1 | `load` | Befehl des Rahmens „Erweiterungen neu laden“ |
| `workspace-library` | 1 | `openView` | `FrameApi.openWorkspace` |

Summe: 79 + 32 + 23 + 22 + 21 + 17 + 16 + 15 + 11 + 11 + 9 + 6 + 5 + 4 + 4 + 2 + 2 + 1 + 1 + 1 = 282.

## Je Bereich

| Ticket | Bereiche (Importe ohne die vier Dienste) |
| --- | --- |
| 31, 32 | `explorer` 16, `costs` 5 |
| 45 bis 47 | `sessions` 78 |
| 48 | `terminal` 21 |
| 49, 50 | `workflow` 27, `workflows` 13 |
| 51, 52, 53 | `preview` 21, `work-contexts` 10, `settings` 10 |
| 54 bis 59 | `autopilot` 2, `project-map` 3, `outside-import` 1, `whiteboard` 5, `accounts` 1 |
| 60 | `git-bar` 9, `worktrees` 6 |
| 84 | `studio` 13, `interactions` 9, `agent-inbox` 8, `browser` 5, `host` 5, `studio-assistants` 4, `common` 3, `pull-requests` 2, je 1 `canvas`, `extension-development`, `git-review`, `system-monitor`, `ohne-bereich` |
