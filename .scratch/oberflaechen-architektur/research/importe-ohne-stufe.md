# Importe ohne klare Stufe: Weg und Ticket

Stand 25.12.2026, Ticket 13. Grundlage sind die Gruppen „Keine Stufe“ (25) und „Stufe unklar“ (23) der [Nachzählung](nachzaehlung-rahmen-plan.md), per Skript gegen den Code auf `52da713dd` geprüft: 13 sind weg, 35 stehen noch. E83 bis E87 sind Entscheidungen im [Plan](../specs/app-rahmen-als-huelle.md). Die Wege ohne Nummer gelten mit Entscheidung 90. Die Liste deckt diese 48 Zeilen und die unten genannten ab, nicht jede Zeile der Ausgangslisten.

## Keine Stufe (25)

| Nr. | Datei | Ziel | Weg | Ticket |
| --- | --- | --- | --- | --- |
| 1 | `components/frame/EdgeDropZones.vue` | `explorer/file-drag` | erledigt, Modul liegt beim Rahmen | 07 |
| 2 | `components/frame/EmptyDropZone.vue` | `explorer/file-drag` | erledigt | 07 |
| 3 | `components/frame/PaneDropZones.vue` | `explorer/file-drag` | erledigt | 07 |
| 4 | `components/frame/RightSidebarContent.vue` | `explorer/file-drag` | erledigt | 07 |
| 5 | `components/frame/RightSidebarDrop.vue` | `explorer/file-drag` | erledigt | 07 |
| 6 | `components/frame/EdgeDropZones.vue` | `sessions/split-view` | erledigt, Modul liegt beim Rahmen | 19 |
| 7 | `components/frame/LayoutArea.vue` | `sessions/split-view` | erledigt | 19 |
| 8 | `components/frame/LayoutPane.vue` | `sessions/split-view` | erledigt | 19 |
| 9 | `components/frame/SplitDivider.vue` | `sessions/split-view` | erledigt | 19 |
| 10 | `frame/edge-drop.ts` | `sessions/split-view` | erledigt | 19 |
| 11 | `components/frame/TitleBarShell.vue` | `terminal/alt-alone` | erledigt | 19 |
| 12 | `components/frame/OperationStack.vue` | `sessions/status` | Der Hinweis „wird beendet“ trägt sein Wort selbst: Wer beendet, meldet Titel und Wort an `notices` | 43 |
| 13 | `components/frame/OperationStack.vue` | `agent-access/AccessRequests.vue` | Behälter für den Stapel des Fensters (Entscheidung 66) | 72 |
| 14 | `components/search/FileSearch.vue` | `explorer/FileGlyph.vue` | E86: Baustein in `ui/` | 65 |
| 15 | `components/search/SearchGroupHead.vue` | `explorer/FileGlyph.vue` | wie 14 | 65 |
| 16 | `components/search/SearchHitRow.vue` | `explorer/FileGlyph.vue` | wie 14 | 65 |
| 17 | `components/setup/SetupActions.vue` | `sessions/ProviderSegment.vue` | E84: zieht nach `setup/`, seinem einzigen Nutzer | 64 |
| 18 | `components/setup/SetupActions.vue` | `workflow/StartSessionToggle.vue` | E84: Baustein in `ui/` | 64 |
| 19 | `components/setup/SetupDialog.vue` | `workflow/WorkflowDialog.vue` | E84: Baustein in `ui/` | 64 |
| 20 | `components/setup/SetupDialog.vue` | `sessions/new-session-form` | E84: Verfügbarkeit der Anbieter wird ein gemeinsames Modul | 64 |
| 21 | `components/start/RecentCard.vue` | `sessions/status` | E85: Wort und Farbe eines Status gehören dem Rahmen | 64 |
| 22 | `components/start/StartCardDetails.vue` | `sessions/status` | wie 21 | 64 |
| 23 | `components/ui/DiffBody.vue` | `git-bar/diff-fold` | E87: Modul zieht zum Baustein | 65 |
| 24 | `components/ui/DiffTable.vue` | `git-bar/review-files` | E87: nur der Typ `ReviewLine`; er zieht nach `shared/git/diff-lines` | 65 |
| 25 | `components/ui/GitDiffNumbers.vue` | `git-bar/review-files` | wie 24 | 65 |

## Stufe unklar (23)

| Nr. | Datei | Ziel | Weg | Ticket |
| --- | --- | --- | --- | --- |
| 26 | `frame/view-transitions.ts` | `explorer/edit-guard` | Nur der Typ `LeaveDecision`; er wird Teil des Ansichts-Vertrags (`leave`) | 23 |
| 27 | `components/frame/SidebarHeading.vue` | `sessions/SessionFilterMenu.vue` | `head` der Ansicht | 28 |
| 28 | `components/frame/EnvironmentRightSidebar.vue` | `workflow/ReviewChat.vue` | Ansicht `board.review-chat` in `right`, vorübergehend gezeigt | 36 |
| 29 | `components/frame/MovePaneDialog.vue` | `sessions/status` | `describe` | 37 |
| 30 | `components/frame/PaneActions.vue` | `sessions/SplitSessionButton.vue` | `head` der Ansicht | 35 |
| 31 | `components/frame/RightSidebarContent.vue` | `sessions/session-facts` | `describe` | 37 |
| 32 | `components/frame/RightSidebarContent.vue` | `sessions/status` | `describe` | 37 |
| 33 | `components/frame/RightSidebarContent.vue` | `terminal/shell-facts` | `describe` | 37 |
| 34 | `components/frame/RightSidebarEmpty.vue` | `sessions/status` | `candidates` und `describe` | 37 |
| 35 | `components/frame/RightSidebarEmpty.vue` | `terminal/shell-facts` | `candidates` und `describe` | 37 |
| 36 | `components/frame/SidebarWorkspaceList.vue` | `sessions/status` | `describe` | 37 |
| 37 | `components/frame/SidebarWorkspaceList.vue` | `terminal/shell-facts` | `describe` | 37 |
| 38 | `frame/pane-announcement.ts` | `sessions/session-facts` | `describe` | 37 |
| 39 | `frame/pane-announcement.ts` | `sessions/start-steps` | `describe` | 37 |
| 40 | `frame/pane-announcement.ts` | `sessions/status` | `describe` | 37 |
| 41 | `frame/pane-announcement.ts` | `terminal/shell-facts` | `describe` | 37 |
| 42 | `components/search/FileSearch.vue` | `explorer/fuzzy` | erledigt, Modul liegt in `util/` | 19 |
| 43 | `components/search/FileSearch.vue` | `terminal/mention` | E86: `visibleName` zieht nach `util/` | 65 |
| 44 | `components/search/FolderSearch.vue` | `explorer/fuzzy` | erledigt | 19 |
| 45 | `App.vue` | `whiteboard/WhiteboardHost.vue` | E83: `windowParts`, Platz „Überlagerung“ | 58 |
| 46 | `components/frame/EnvironmentView.vue` | `sessions/SessionOverview.vue` | Ansicht der Sessions, Region `main` | 45 |
| 47 | `components/frame/EnvironmentView.vue` | `sessions/SessionPicker.vue` | Beitrag zu den Überlagerungen (`dialogs`) der Erweiterung `sessions` | 45 |
| 48 | `frame/workspace-view.ts` | `sessions/start-steps` | `unfinishedBuild` zieht zu den Sessions; die Startanzeige zeichnet die Ansicht selbst | 35 |

## Weitere Zeilen der Ausgangslisten ohne Ticket

Ticket 63 verlangt leere Listen. Beim Abgleich fielen Zeilen auf, die kein Ticket nennt oder denen ein Weg fehlt:

| Zeilen | Weg | Ticket |
| --- | --- | --- |
| 35 Importe aus `shared/sandbox/`, `shared/agent-provider`, `shared/claude-check`, `shared/recent-items`, `shared/ribbon-menu-commands` (`ohne-bereich.txt`) | E85: Sie gehören keinem Bereich und kommen in `neutralShared` | 64 |
| `components/setup/GitRequirement.vue` → `shared/git/git-requirement`, `shared/git/git-version` | E85: neutral wie die Prüfung der Anbieter; Git muss vor jeder Erweiterung da sein | 64 |
| `setup/setup-state.ts` → `sessions/new-session-form`; `SetupDialog.vue` → `stores/workflow-board` | wie Nr. 20; die Einrichtungs-Session startet ein Befehl der Erweiterung `board` | 64 |
| `search/file-search-logic.ts`, `search/name-parts.ts`, `search/sources/files.ts`, `search/sources/text.ts` → `terminal/mention` | wie Nr. 43 | 65 |
| `stores/view.ts` → `frame/worktree-here.ts` | `folder` in `describe`: Die Ansicht nennt den Ordner, in dem neue Arbeit startet | 66 |
| `stores/sidebar.ts` → `frame/studio-layout.ts` | `sidebars` in den Daten der Seite | 66 |
| `frame/plugin-slots.ts` → `frame/studio-sidebar-follow.ts` | fällt mit `studioFrame` | erweiterungen/86 |
| `stores/leave-guards.ts` → `explorer/edit-guard.ts` | wie Nr. 26 | 23 |
| `App.vue` → `stores/accounts`; `App.vue` und `TitleBarShell.vue` → `stores/whiteboard` | E83: `windowParts` | 41, 58, 59 |
| `components/start/FolderSwitcher.vue` → `stores/git-branch` | Der Umschalter steht in der Titelzeile einer Umgebung; den Branch nennt Git über eine Fähigkeit `checkout-branch` | 60 |
| `components/search/AppSearch.vue` → `composables/use-investigation` | Der Sprung zu „Harness-Details“ geht über `navigate` mit Angaben | 52 |

## Was die Einordnung als neutral nicht prüft

Der Prüflauf (`.fallowrc.frame.jsonc`) hat für die Zone „neutral“ keine Regel: Ein neutrales Modul darf Bereiche importieren, ohne dass es auffällt. Das Werkzeug dafür ist Ticket 78 (`needs-triage`). Zwei der neuen täten das heute, `shared/agent-provider` (`cli-calls/types`, `provider-quota`) und `shared/git/diff-lines` (Typ `GitPatch` aus `git-bar`). Die Tickets 64 und 65 lösen diese Importe, bevor sie die Module eintragen.
