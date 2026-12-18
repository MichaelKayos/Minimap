# fallow: Bericht nach dem Merge von PR20 (2026-12-07)

- Werkzeug und Befehl wie im ersten Bericht (`bericht-2026-12-07.md`); maschinenlesbar: `bericht-2026-12-07-nach-pr20.json`
- Stand: Branch `claude/codebase-quality-cc12e3` nach dem Merge von `feature/new-areas-codebase-quality-session-templates` (e0529fe: Session-Vorlagen, Projekt-Einrichtung, Löschen im Explorer, Session-Raster, npm audit mit Playwright statt WebdriverIO und `@xyflow/vue` statt `@vue-flow/*`)
- Konfiguration angepasst: WebdriverIO-Einstieg und die vier `@wdio/*`-Ausnahmen entfernt, `tests/e2e/playwright.config.mjs` als Einstieg ergänzt (liegt nicht im Wurzelordner, das Playwright-Plugin findet sie darum nicht selbst)

## Zahlen je Kategorie (vorher → jetzt)

| Kategorie | Erster Bericht | Nach PR20 |
| --- | --- | --- |
| Ungenutzte Dateien | 0 | 0 |
| Ungenutzte Exporte | 49 | 58 |
| Ungenutzte Typ-Exporte | 108 | 126 |
| Ungenutzte Store-Mitglieder | 4 | 3 |
| Doppelte Exporte | 15 | 15 |
| devDependencies, die zur Laufzeit gebündelt werden | 12 | 10 |
| Duplikate (Klon-Gruppen) | 53 (21 Vue, 25 Tests, 7 übrige) | 57 (21 Vue, 29 Tests, 7 übrige) |
| Komplexität über Schwelle | 227 (56 über zyklomatisch/kognitiv) | 227 (69 über zyklomatisch/kognitiv) |
| Wartbarkeit (Durchschnitt) | 89,6 | 89,4 |

## Was sich für die Tickets ändert

- devDependencies: `@vue-flow/background`, `@vue-flow/core`, `@vue-flow/node-resizer` sind weg, `@xyflow/vue` ist neu und fehlt ebenso in `BUNDLED_IN_RENDERER` (Tickets 07, 08). Nachgeprüft: `node scripts/licenses.mjs` schreibt keinen Eintrag für `@xyflow/*` oder `@vueuse/core`.
- Ungenutzte Exporte neu: `src/main/setup/plan.ts` (`AGENT_FILES`, `PLAIN_FILES`), `src/main/setup/setup.ts` `resolveTemplates`, `components/workflow/template-form.ts` `listsWith`, `src/renderer/src/now.ts` `NOW_INTERVAL`, `src/shared/contract/explorer.ts` `MAX_DELETED`, `src/shared/explorer-delete.ts` (`SENSITIVE_FOLDERS`, `NAMED_IN_QUESTION`), `src/shared/workflow/templates.ts` (`templateOrigins`, `TEMPLATE_ID`), `tests/e2e/support/harness.mjs` (`defaultTimeout`, `electronApp`, `selector`, `centerOf`). Weggefallen: vier Helfer in `src/shared/workflow/markdown.ts`, `tests/fakes/platform.ts` `fixtureRoot`; Store-Mitglied `useWorkflowStore.phaseOf` (Ticket 09).
- Komplexität neu über zyklomatisch/kognitiv: Vorlagen im Workflow-Board (`ConfigTemplatesTab.vue` Template und zwei Pfeilfunktionen, `TemplatePicker.vue`, `NewFeatureDialog.vue`, `NewTicketDialog.vue` Template, `src/main/workflow/templates.ts` Pfeilfunktion; Ticket 14), Löschen im Explorer (`src/main/explorer/delete.ts` `deleteEntries`, `stores/deleting.ts` `remove`; Ticket 15), Projekt-Einrichtung (`SetupDialog.vue` Template, `src/main/setup/setup.ts` `runSetup`, `src/main/setup/plan.ts` `planContent`) und das Playwright-Gerüst (`tests/e2e/support/harness.mjs` `keys`; Ticket 16).
- Doppelte Exporte: unverändert 15, davon 9 i18n-Paare (Ticket 07 nannte 10; korrigiert) und 6 weitere (Ticket 10).
- Duplikate in Vue: `EditFeatureDialog`/`NewTicketDialog` aufgelöst, neu zwei Gruppen in `SetupDialog.vue` (eine davon mit `NewFeatureDialog.vue`; Ticket 11). Die übrigen 7 Gruppen sind unverändert (Ticket 12); vier Test-Gruppen mehr betreffen nur `tests/e2e/` (fallen mit Ticket 07 aus der Prüfung).
- Reine CRAP-Befunde haben sich stark verschoben; sie beruhen auf geschätzter Abdeckung und werden erst mit Ticket 13 belastbar.

---

## Fallow: 212 issues found

### Unused exports (58)

- `src/main/adapters/platform/darwin.ts`
  - :13 `MAC_FLAVOR`
- `src/main/explorer/open-entry.ts`
  - :15 `documentExtensions`
  - :33 `executableBitRuns`
- `src/main/logger.ts`
  - :70 `infoLine`
  - :88 `logUiError`
  - :111 `UI_ERRORS_PER_MINUTE`
- `src/main/new-session.ts`
  - :47 `BYPASS_POLL_MS`
- `src/main/open-environment.ts`
  - :78 `openEnvironment`
- `src/main/setup/plan.ts`
  - :48 `AGENT_FILES`
  - :50 `PLAIN_FILES`
- `src/main/setup/setup.ts`
  - :98 `resolveTemplates`
- `src/main/workflow/pending-links.ts`
  - :11 `MAX_PENDING_LINKS`
- `src/main/workflow/read.ts`
  - :17 `MAX_TICKET_BYTES`
  - :43 `readEntryText`
- `src/main/workflow/write.ts`
  - :57 `MAX_REFERENCES`
- `src/renderer/src/canvas/document.ts`
  - :20 `SAVE_DELAY_MS`
- `src/renderer/src/canvas/flow.ts`
  - :8 `COLLAPSED_HEIGHT`
- `src/renderer/src/canvas/interaction.ts`
  - :9 `ARROW_STEP`
  - :10 `ARROW_STEP_FINE`
- `src/renderer/src/components/workflow/template-form.ts`
  - :152 `listsWith`
- `src/renderer/src/now.ts`
  - :4 `NOW_INTERVAL`
- `src/renderer/src/preview/edit-model.ts`
  - :16 `isEditable`
- `src/renderer/src/preview/markdown.ts`
  - :15 `isWebAddress`
- `src/renderer/src/start-steps.ts`
  - :42 `SHOW_DURATION_MS`
  - :44 `SLOW_MS`
- `src/renderer/src/stores/terminals.ts`
  - :33 `isReadOnly`
- `src/renderer/src/stores/workflow.ts`
  - :155 `NOTICE_MS`
  - :156 `NOTICE_ACTION_MS`
  - :159 `describeChange`
  - :190 `phaseAction`
  - :194 `phaseExplain`
- `src/renderer/src/terminal-keys.ts`
  - :56 `PASTE_IMAGE`
- `src/shared/contract/app.ts`
  - :10 `uiErrorReport`
- `src/shared/contract/explorer.ts`
  - :9 `MAX_DELETED`
- `src/shared/contract/values.ts`
  - :28 `count`
- `src/shared/contract/workflow.ts`
  - :40 `MAX_REFERENCE_PATHS`
- `src/shared/explorer-delete.ts`
  - :37 `SENSITIVE_FOLDERS`
  - :45 `NAMED_IN_QUESTION`
- `src/shared/i18n/index.ts`
  - :35 `isLanguage`
- `src/shared/screen-settle.ts`
  - :2 `SETTLE_QUIET_MS`
  - :4 `SETTLE_AFTER_SYNC_MS`
  - :6 `SETTLE_AT_MOST_MS`
- `src/shared/workflow/board.ts`
  - :168 `sessionPhases`
  - :199 `startRefusal`
- `src/shared/workflow/config.ts`
  - :7 `DEFAULT_ROOT`
  - :13 `defaultColumnIds`
- `src/shared/workflow/markdown.ts`
  - :98 `legacyField`
  - :111 `ticketPart`
  - :151 `blockerId`
  - :197 `criteriaOf`
  - :254 `sectionsOf`
- `src/shared/workflow/templates.ts`
  - :41 `templateOrigins`
  - :52 `TEMPLATE_ID`
- `tests/e2e/fixtures.mjs`
  - :14 `markdownReply`
- `tests/e2e/support/harness.mjs`
  - :18 `defaultTimeout`
  - :69 `electronApp`
  - :407 `selector`
  - :456 `centerOf`

### Unused type exports (126)

- `src/main/adapters/claude-cli/index.ts`
  - :21 `Backgrounded` (re-export)
  - :21 `ClaudeCli` (re-export)
  - :21 `ListedAgent` (re-export)
  - :21 `SessionId` (re-export)
  - :21 `StartInput` (re-export)
- `src/main/adapters/claude-data/index.ts`
  - :18 `ClaudeData` (re-export)
  - :19 `DesktopArchive` (re-export)
  - :20 `FoundSubagent` (re-export)
  - :22 `TranscriptChange` (re-export)
  - :23 `TranscriptIndex` (re-export)
  - :24 `TranscriptSummary` (re-export)
  - :27 `ClaudeDataPlaces`
  - :35 `SessionStore`
- `src/main/adapters/claude-data/subagents.ts`
  - :16 `Ending` (re-export)
- `src/main/adapters/claude-data/transcript-lines.ts`
  - :81 `MessageLine`
- `src/main/adapters/claude-data/watch-folder.ts`
  - :13 `FolderWatch`
- `src/main/adapters/platform/win32.ts`
  - :61 `WindowsLaunchDependencies`
- `src/main/app/quit-drain.ts`
  - :7 `QuitDrainDependencies`
- `src/main/attention.ts`
  - :13 `Attention`
  - :42 `AttentionSignals`
- `src/main/explorer/canvas-watch.ts`
  - :58 `FilesWatcher`
- `src/main/explorer/entry-menu.ts`
  - :27 `EntryMenuActions`
- `src/main/ipc/routes/new-session.ts`
  - :43 `NewSessionRouteDependencies`
- `src/main/ipc/routes/sessions.ts`
  - :23 `SessionsDependencies`
- `src/main/ipc/sender.ts`
  - :6 `AppIpcEvent`
- `src/main/ipc/window-scope.ts`
  - :69 `ScopedPage`
- `src/main/logger.ts`
  - :15 `Logger` (re-export)
- `src/main/page-health.ts`
  - :7 `WatchedPage`
  - :17 `HealthLog`
- `src/main/ports/claude-cli.ts`
  - :18 `ClaudeRunOptions`
- `src/main/quit.ts`
  - :17 `QuitDependencies`
- `src/main/rate-limit.ts`
  - :5 `RateLimit`
- `src/main/session-history.ts`
  - :9 `HistoryDependencies`
- `src/main/sessions/activity.ts`
  - :18 `Activity`
  - :27 `ListedDetails`
- `src/main/sessions/continuations.ts`
  - :8 `Continuations`
- `src/main/sessions/index.ts`
  - :30 `SessionSources`
- `src/main/setup/plan.ts`
  - :98 `ContentInput`
- `src/main/window-state.ts`
  - :7 `Rectangle`
- `src/main/windows-pty-host.ts`
  - :14 `SwallowedErrors`
  - :51 `PtyHostDependencies`
  - :213 `FatalExitDependencies`
- `src/main/windows-pty-process.ts`
  - :7 `PtyMessage` (re-export)
  - :7 `PtyRequest` (re-export)
- `src/main/workflow/repo-config.ts`
  - :75 `RepoWriteResult`
- `src/main/workflow/templates.ts`
  - :244 `WatchTiming`
- `src/main/workflow/write.ts`
  - :268 `NewTicket`
- `src/renderer/src/attach-outcome.ts`
  - :7 `AttachOutcome`
  - :8 `AttachFollowUp`
- `src/renderer/src/attach-queue.ts`
  - :28 `AttachQueue`
- `src/renderer/src/canvas/document.ts`
  - :28 `CanvasDocumentDeps`
  - :33 `CanvasNotice`
  - :42 `CanvasDocument`
- `src/renderer/src/canvas/flow.ts`
  - :100 `Rect`
- `src/renderer/src/canvas/interaction.ts`
  - :12 `Selection`
  - :35 `KeyAction`
- `src/renderer/src/canvas/text-edit.ts`
  - :10 `TextEditDeps`
- `src/renderer/src/components/workflow/BoardRules.ts`
  - :10 `KeyboardMove`
  - :37 `ColumnInfo`
- `src/renderer/src/components/workflow/config-form.ts`
  - :10 `KeepReason`
- `src/renderer/src/components/workflow/dialog-keys.ts`
  - :7 `DialogKey`
- `src/renderer/src/components/workflow/template-form.ts`
  - :132 `DraftSource`
  - :175 `EntryState`
  - :234 `StepFailure`
  - :245 `StepsOutcome`
  - :288 `SeedOutcome`
  - :322 `TemplateListItem`
- `src/renderer/src/grid-navigation.ts`
  - :7 `GridKey`
- `src/renderer/src/new-session-options.ts`
  - :13 `Option`
  - :23 `NewSessionOptions`
- `src/renderer/src/preview/auto-saver.ts`
  - :9 `AutoSaverOptions`
- `src/renderer/src/preview/edit-model.ts`
  - :36 `EditModelOptions`
  - :202 `EditModel`
- `src/renderer/src/preview/frontmatter.ts`
  - :8 `PropertyValue`
  - :10 `Property`
  - :15 `Frontmatter`
  - :182 `PropertyHtml`
- `src/renderer/src/preview/markdown.ts`
  - :60 `MarkdownOptions`
- `src/renderer/src/preview/renderer.ts`
  - :11 `PreviewRenderer`
- `src/renderer/src/shortcuts.ts`
  - :5 `Shortcuts`
- `src/renderer/src/start-steps.ts`
  - :11 `StepKey`
  - :14 `Step`
  - :221 `TypeAheadKeys`
- `src/renderer/src/stores/deleting.ts`
  - :19 `DeleteRun`
- `src/renderer/src/stores/editing.ts`
  - :26 `HeldDraft`
  - :31 `AskChoice`
  - :53 `UnsavedChoice`
- `src/renderer/src/stores/terminals.ts`
  - :63 `BackgroundStart`
- `src/renderer/src/stores/workflow.ts`
  - :67 `WorkflowView`
  - :95 `TicketStart`
  - :106 `PendingChange`
  - :117 `Conflict`
  - :124 `NoticeActionKind`
  - :127 `SessionChoiceKind`
  - :130 `SaveConfigOutcome`
  - :135 `NoticeAction`
  - :142 `WorkflowNotice`
- `src/renderer/src/terminal-keys.ts`
  - :112 `TerminalKeys`
- `src/renderer/src/terminal-links.ts`
  - :19 `TextRange`
  - :24 `LineReader`
- `src/renderer/src/terminal-sizing.ts`
  - :3 `TerminalSize`
  - :9 `TerminalSizing`
  - :31 `FitScheduler`
- `src/renderer/src/workflow-images.ts`
  - :14 `MarkdownImage` (re-export)
- `src/renderer/src/workflow-notices.ts`
  - :7 `NoticeTone`
- `src/shared/canvas/geometry.ts`
  - :6 `PathKind`
- `src/shared/canvas/model.ts`
  - :9 `End`
- `src/shared/contract/define.ts`
  - :14 `Phantom`
  - :60 `InputOf`
- `src/shared/contract/workflow.ts`
  - :124 `StoreInRepoResult`
- `src/shared/explorer-delete.ts`
  - :38 `SensitiveFolder`
- `src/shared/i18n/de/menu.ts`
  - :6 `PerHost`
- `src/shared/screen-settle.ts`
  - :61 `PlaceholderNote`
  - :63 `SettleDetector`
- `src/shared/session.ts`
  - :120 `StartSessionFailure`
  - :135 `SessionMenuAction`
- `src/shared/setup/model.ts`
  - :60 `SetupItemKind`
- `src/shared/setup/templates.ts`
  - :18 `BuiltinTemplate`
  - :41 `SetupPlaceholders`
- `src/shared/workflow/board.ts`
  - :80 `TicketCounts`
  - :197 `StartRefusal`
- `src/shared/workflow/builtin-templates.ts`
  - :35 `BuiltinSource`
- `src/shared/workflow/config.ts`
  - :14 `DefaultColumnId`
  - :177 `TemplateKey`
- `src/shared/workflow/prompt.ts`
  - :11 `SessionPhase` (re-export)
  - :193 `PromptTicket`

### Unused store members (3)

- `src/renderer/src/stores/terminals.ts`
  - :1336 `useTerminalsStore.showFileBeside`
- `src/renderer/src/stores/workflow.ts`
  - :1234 `useWorkflowStore.conflict`
  - :1251 `useWorkflowStore.sessionsOf`

### Duplicate exports (15)

- `SaveResult` in `src/shared/canvas/model.ts`, `src/shared/explorer.ts`
- `TerminalSize` in `src/renderer/src/terminal-sizing.ts`, `src/shared/terminal.ts`
- `currentLanguage` in `src/main/language.ts`, `src/shared/i18n/current.ts`
- `dialogs` in `src/shared/i18n/de/dialogs.ts`, `src/shared/i18n/en/dialogs.ts`
- `environment` in `src/shared/i18n/de/environment.ts`, `src/shared/i18n/en/environment.ts`
- `failures` in `src/shared/i18n/de/failures.ts`, `src/shared/i18n/en/failures.ts`
- `files` in `src/shared/i18n/de/files.ts`, `src/shared/i18n/en/files.ts`
- `hashOf` in `src/main/explorer/canvas-file.ts`, `src/main/explorer/preview.ts`
- `language` in `src/shared/i18n/de/language.ts`, `src/shared/i18n/en/language.ts`
- `menu` in `src/shared/i18n/de/menu.ts`, `src/shared/i18n/en/menu.ts`
- `sessionDialogs` in `src/shared/i18n/de/sessionDialogs.ts`, `src/shared/i18n/en/sessionDialogs.ts`
- `start` in `src/shared/i18n/de/start.ts`, `src/shared/i18n/en/start.ts`
- `status` in `src/shared/i18n/de/status.ts`, `src/shared/i18n/en/status.ts`
- `statusWord` in `src/renderer/src/status.ts`, `src/shared/workflow/markdown.ts`
- `uiErrorReport` in `src/renderer/src/report-error.ts`, `src/shared/contract/app.ts`

### Dev dependencies used in production (consider moving to dependencies) (10)

- `@xterm/addon-fit`
- `@xterm/addon-web-links`
- `@xterm/addon-webgl`
- `@xterm/xterm`
- `@xyflow/vue`
- `markdown-it`
- `pele`
- `pinia`
- `shiki`
- `vue`


## Fallow: 57 clone groups found (1.7% duplication)

### Duplicates

**Clone group 1** (7 lines, 3 instances, test)

- `tests/e2e/minimap.e2e.mjs:3927-3931`
- `tests/e2e/minimap.e2e.mjs:5945-5949`
- `tests/e2e/sprache/gemerkt.e2e.mjs:11-17`

**Clone group 2** (45 lines, 2 instances)

- `src/renderer/src/components/ArchiveList.vue:59-103`
- `src/renderer/src/components/EndedList.vue:70-114`

**Clone group 3** (9 lines, 2 instances, test)

- `tests/e2e/minimap.e2e.mjs:854-862`
- `tests/e2e/minimap.e2e.mjs:3554-3562`

**Clone group 4** (14 lines, 2 instances, test)

- `tests/e2e/minimap.e2e.mjs:5470-5483`
- `tests/e2e/minimap.e2e.mjs:5993-6006`

**Clone group 5** (9 lines, 2 instances)

- `src/renderer/src/components/NewSessionDialog.vue:194-202`
- `src/renderer/src/components/NewSessionDialog.vue:278-286`

**Clone group 6** (10 lines, 2 instances, test)

- `tests/e2e/minimap.e2e.mjs:5942-5949`
- `tests/e2e/sprache/gemerkt.e2e.mjs:8-17`

**Clone group 7** (22 lines, 2 instances, test)

- `tests/e2e/minimap.e2e.mjs:5458-5477`
- `tests/e2e/minimap.e2e.mjs:5790-5811`

**Clone group 8** (13 lines, 3 instances)

- `src/renderer/src/components/LinkQuestionDialog.vue:61-73`
- `src/renderer/src/components/StopQuestionDialog.vue:66-78`
- `src/renderer/src/components/TakeOverHint.vue:64-76`

**Clone group 9** (5 lines, 2 instances)

- `scripts/diagnose-terminal-colors.mjs:47-51`
- `scripts/measure-terminal.mjs:59-63`

**Clone group 10** (14 lines, 3 instances, test)

- `tests/e2e/minimap.e2e.mjs:4841-4854`
- `tests/e2e/minimap.e2e.mjs:5461-5473`
- `tests/e2e/minimap.e2e.mjs:5793-5804`

**Clone group 11** (12 lines, 2 instances)

- `src/renderer/src/components/workflow/BoardNewMenu.vue:54-65`
- `src/renderer/src/components/workflow/TicketStatusMenu.vue:100-111`

**Clone group 12** (6 lines, 2 instances)

- `scripts/diagnose-terminal-colors.mjs:47-52`
- `scripts/measure-pty-start.mjs:42-47`

**Clone group 13** (11 lines, 2 instances, test)

- `tests/e2e/minimap.e2e.mjs:5486-5496`
- `tests/e2e/minimap.e2e.mjs:6010-6019`

**Clone group 14** (26 lines, 2 instances)

- `src/renderer/src/components/LinkQuestionDialog.vue:73-98`
- `src/renderer/src/components/RenameDialog.vue:135-160`

**Clone group 15** (11 lines, 2 instances, test)

- `tests/e2e/minimap.e2e.mjs:4171-4181`
- `tests/e2e/minimap.e2e.mjs:5497-5506`

**Clone group 16** (8 lines, 2 instances)

- `src/main/adapters/platform/unix.ts:206-211`
- `src/main/adapters/platform/unix.ts:243-250`

**Clone group 17** (8 lines, 2 instances, test)

- `tests/e2e/minimap.e2e.mjs:1831-1838`
- `tests/e2e/minimap.e2e.mjs:1917-1924`

**Clone group 18** (5 lines, 2 instances)

- `src/main/workflow/write.ts:506-510`
- `src/main/workflow/write.ts:610-614`

**Clone group 19** (5 lines, 2 instances, test)

- `tests/e2e/minimap.e2e.mjs:3731-3735`
- `tests/e2e/minimap.e2e.mjs:3745-3749`

**Clone group 20** (10 lines, 2 instances, test)

- `tests/e2e/minimap.e2e.mjs:3133-3142`
- `tests/e2e/minimap.e2e.mjs:3346-3355`

**Clone group 21** (8 lines, 2 instances, test)

- `tests/e2e/minimap.e2e.mjs:2000-2007`
- `tests/e2e/minimap.e2e.mjs:5080-5086`

**Clone group 22** (7 lines, 2 instances, test)

- `tests/e2e/minimap.e2e.mjs:1345-1351`
- `tests/e2e/minimap.e2e.mjs:2108-2114`

**Clone group 23** (16 lines, 2 instances)

- `src/renderer/src/components/FilePreview.vue:576-591`
- `src/renderer/src/components/canvas/CanvasView.vue:783-798`

**Clone group 24** (7 lines, 2 instances)

- `src/renderer/src/components/canvas/CanvasStyleBar.vue:169-175`
- `src/renderer/src/components/canvas/CanvasStyleBar.vue:177-183`

**Clone group 25** (5 lines, 2 instances, test)

- `tests/e2e/minimap.e2e.mjs:1294-1298`
- `tests/e2e/minimap.e2e.mjs:6920-6924`

**Clone group 26** (9 lines, 2 instances, test)

- `tests/e2e/minimap.e2e.mjs:4677-4685`
- `tests/e2e/minimap.e2e.mjs:4710-4718`

**Clone group 27** (7 lines, 2 instances, test)

- `tests/e2e/minimap.e2e.mjs:1563-1568`
- `tests/e2e/minimap.e2e.mjs:2108-2114`

**Clone group 28** (22 lines, 2 instances)

- `src/renderer/src/components/setup/SetupDialog.vue:310-331`
- `src/renderer/src/components/workflow/NewFeatureDialog.vue:191-212`

**Clone group 29** (24 lines, 2 instances)

- `src/renderer/src/components/LinkQuestionDialog.vue:80-103`
- `src/renderer/src/components/StopQuestionDialog.vue:86-109`

**Clone group 30** (6 lines, 2 instances, test)

- `tests/e2e/minimap.e2e.mjs:862-866`
- `tests/e2e/minimap.e2e.mjs:3563-3568`

**Clone group 31** (7 lines, 2 instances, test)

- `tests/e2e/minimap.e2e.mjs:2625-2631`
- `tests/e2e/minimap.e2e.mjs:2667-2673`

**Clone group 32** (6 lines, 2 instances)

- `src/renderer/src/components/StartPage.vue:250-255`
- `src/renderer/src/components/StartPage.vue:278-283`

**Clone group 33** (18 lines, 2 instances)

- `src/renderer/src/components/EnvironmentView.vue:1290-1306`
- `src/renderer/src/components/workflow/WorkflowBoard.vue:773-790`

**Clone group 34** (7 lines, 2 instances, test)

- `tests/e2e/minimap.e2e.mjs:1294-1300`
- `tests/e2e/minimap.e2e.mjs:1357-1362`

**Clone group 35** (9 lines, 2 instances, test)

- `tests/e2e/minimap.e2e.mjs:2952-2959`
- `tests/e2e/minimap.e2e.mjs:3376-3384`

**Clone group 36** (23 lines, 2 instances)

- `src/renderer/src/components/RenameDialog.vue:142-164`
- `src/renderer/src/components/TakeOverHint.vue:87-109`

**Clone group 37** (5 lines, 2 instances, test)

- `tests/e2e/minimap.e2e.mjs:1995-1999`
- `tests/e2e/minimap.e2e.mjs:5076-5080`

**Clone group 38** (8 lines, 2 instances)

- `src/renderer/src/components/ArchiveList.vue:28-35`
- `src/renderer/src/components/EndedList.vue:36-43`

**Clone group 39** (6 lines, 2 instances)

- `src/renderer/src/components/setup/SetupDialog.vue:181-186`
- `src/renderer/src/components/setup/SetupDialog.vue:189-194`

**Clone group 40** (5 lines, 2 instances, test)

- `tests/e2e/minimap.e2e.mjs:2293-2296`
- `tests/e2e/minimap.e2e.mjs:3382-3386`

**Clone group 41** (9 lines, 2 instances)

- `src/renderer/src/components/NewSessionDialog.vue:313-321`
- `src/renderer/src/components/workflow/WorkflowDialog.vue:83-91`

**Clone group 42** (6 lines, 2 instances, test)

- `tests/e2e/minimap.e2e.mjs:2496-2501`
- `tests/e2e/minimap.e2e.mjs:2550-2554`

**Clone group 43** (7 lines, 2 instances, test)

- `tests/e2e/minimap.e2e.mjs:1871-1877`
- `tests/e2e/minimap.e2e.mjs:2125-2129`

**Clone group 44** (5 lines, 2 instances, test)

- `tests/e2e/minimap.e2e.mjs:5062-5066`
- `tests/e2e/minimap.e2e.mjs:5133-5137`

**Clone group 45** (9 lines, 2 instances)

- `src/main/adapters/platform/unix.ts:215-222`
- `src/main/adapters/platform/unix.ts:261-269`

**Clone group 46** (5 lines, 2 instances, test)

- `tests/e2e/minimap.e2e.mjs:2475-2479`
- `tests/e2e/minimap.e2e.mjs:2616-2620`

**Clone group 47** (6 lines, 2 instances)

- `src/main/workflow/write.ts:528-533`
- `src/main/workflow/write.ts:624-629`

**Clone group 48** (5 lines, 2 instances)

- `src/shared/workflow/markdown.ts:390-394`
- `src/shared/workflow/markdown.ts:532-536`

**Clone group 49** (11 lines, 2 instances)

- `src/renderer/src/components/NewSessionDialog.vue:569-579`
- `src/renderer/src/components/workflow/LinkTicketDialog.vue:94-104`

**Clone group 50** (17 lines, 2 instances)

- `src/renderer/src/components/workflow/BoardNewMenu.vue:167-183`
- `src/renderer/src/components/workflow/TicketStatusMenu.vue:247-263`

**Clone group 51** (6 lines, 2 instances, test)

- `tests/e2e/minimap.e2e.mjs:4325-4329`
- `tests/e2e/minimap.e2e.mjs:4708-4713`

**Clone group 52** (8 lines, 2 instances, test)

- `tests/e2e/minimap.e2e.mjs:5499-5506`
- `tests/e2e/minimap.e2e.mjs:6022-6029`

**Clone group 53** (6 lines, 2 instances, test)

- `tests/e2e/minimap.e2e.mjs:4778-4783`
- `tests/e2e/minimap.e2e.mjs:4816-4821`

**Clone group 54** (7 lines, 2 instances)

- `src/renderer/src/components/ReadingView.vue:29-34`
- `src/renderer/src/components/SessionHeader.vue:25-31`

**Clone group 55** (6 lines, 2 instances)

- `src/renderer/src/components/ArchiveList.vue:23-28`
- `src/renderer/src/components/EndedList.vue:31-36`

**Clone group 56** (12 lines, 2 instances)

- `src/renderer/src/components/LoadingNotice.vue:25-36`
- `src/renderer/src/components/StartPage.vue:646-657`

**Clone group 57** (16 lines, 2 instances)

- `src/renderer/src/components/ArchiveList.vue:155-170`
- `src/renderer/src/components/EndedList.vue:155-170`

### Clone Families

**Family 1** (1 group, 6 lines across `scripts/diagnose-terminal-colors.mjs`, `scripts/measure-pty-start.mjs`)

- Extract shared function (6 lines) from diagnose-terminal-colors.mjs, measure-pty-start.mjs (~6 lines saved)

**Family 2** (1 group, 5 lines across `scripts/diagnose-terminal-colors.mjs`, `scripts/measure-terminal.mjs`)

- Extract shared function (5 lines) from diagnose-terminal-colors.mjs, measure-terminal.mjs (~5 lines saved)

**Family 3** (2 groups, 17 lines across `src/main/adapters/platform/unix.ts`)

- Extract shared function (8 lines) from unix.ts, unix.ts (~8 lines saved)
- Extract shared function (9 lines) from unix.ts, unix.ts (~9 lines saved)

**Family 4** (2 groups, 11 lines across `src/main/workflow/write.ts`)

- Extract shared function (5 lines) from write.ts, write.ts (~5 lines saved)
- Extract shared function (6 lines) from write.ts, write.ts (~6 lines saved)

**Family 5** (4 groups, 75 lines across `src/renderer/src/components/ArchiveList.vue`, `src/renderer/src/components/EndedList.vue`)

- Extract 4 shared clone groups (75 lines) from ArchiveList.vue, EndedList.vue into src\renderer\src\components (~75 lines saved)

**Family 6** (1 group, 18 lines across `src/renderer/src/components/EnvironmentView.vue`, `src/renderer/src/components/workflow/WorkflowBoard.vue`)

- Extract shared function (18 lines) from EnvironmentView.vue, WorkflowBoard.vue (~18 lines saved)

**Family 7** (1 group, 16 lines across `src/renderer/src/components/FilePreview.vue`, `src/renderer/src/components/canvas/CanvasView.vue`)

- Extract shared function (16 lines) from FilePreview.vue, CanvasView.vue (~16 lines saved)

**Family 8** (1 group, 26 lines across `src/renderer/src/components/LinkQuestionDialog.vue`, `src/renderer/src/components/RenameDialog.vue`)

- Extract shared function (26 lines) from LinkQuestionDialog.vue, RenameDialog.vue (~26 lines saved)

**Family 9** (1 group, 24 lines across `src/renderer/src/components/LinkQuestionDialog.vue`, `src/renderer/src/components/StopQuestionDialog.vue`)

- Extract shared function (24 lines) from LinkQuestionDialog.vue, StopQuestionDialog.vue (~24 lines saved)

**Family 10** (1 group, 13 lines across `src/renderer/src/components/LinkQuestionDialog.vue`, `src/renderer/src/components/StopQuestionDialog.vue`, `src/renderer/src/components/TakeOverHint.vue`)

- Extract shared function (13 lines) from LinkQuestionDialog.vue, StopQuestionDialog.vue, TakeOverHint.vue (~26 lines saved)

**Family 11** (1 group, 12 lines across `src/renderer/src/components/LoadingNotice.vue`, `src/renderer/src/components/StartPage.vue`)

- Extract shared function (12 lines) from LoadingNotice.vue, StartPage.vue (~12 lines saved)

**Family 12** (1 group, 9 lines across `src/renderer/src/components/NewSessionDialog.vue`)

- Extract shared function (9 lines) from NewSessionDialog.vue, NewSessionDialog.vue (~9 lines saved)

**Family 13** (1 group, 11 lines across `src/renderer/src/components/NewSessionDialog.vue`, `src/renderer/src/components/workflow/LinkTicketDialog.vue`)

- Extract shared function (11 lines) from NewSessionDialog.vue, LinkTicketDialog.vue (~11 lines saved)

**Family 14** (1 group, 9 lines across `src/renderer/src/components/NewSessionDialog.vue`, `src/renderer/src/components/workflow/WorkflowDialog.vue`)

- Extract shared function (9 lines) from NewSessionDialog.vue, WorkflowDialog.vue (~9 lines saved)

**Family 15** (1 group, 7 lines across `src/renderer/src/components/ReadingView.vue`, `src/renderer/src/components/SessionHeader.vue`)

- Extract shared function (7 lines) from ReadingView.vue, SessionHeader.vue (~7 lines saved)

**Family 16** (1 group, 23 lines across `src/renderer/src/components/RenameDialog.vue`, `src/renderer/src/components/TakeOverHint.vue`)

- Extract shared function (23 lines) from RenameDialog.vue, TakeOverHint.vue (~23 lines saved)

**Family 17** (1 group, 6 lines across `src/renderer/src/components/StartPage.vue`)

- Extract shared function (6 lines) from StartPage.vue, StartPage.vue (~6 lines saved)

**Family 18** (1 group, 7 lines across `src/renderer/src/components/canvas/CanvasStyleBar.vue`)

- Extract shared function (7 lines) from CanvasStyleBar.vue, CanvasStyleBar.vue (~7 lines saved)

**Family 19** (1 group, 6 lines across `src/renderer/src/components/setup/SetupDialog.vue`)

- Extract shared function (6 lines) from SetupDialog.vue, SetupDialog.vue (~6 lines saved)

**Family 20** (1 group, 22 lines across `src/renderer/src/components/setup/SetupDialog.vue`, `src/renderer/src/components/workflow/NewFeatureDialog.vue`)

- Extract shared function (22 lines) from SetupDialog.vue, NewFeatureDialog.vue (~22 lines saved)

**Family 21** (2 groups, 29 lines across `src/renderer/src/components/workflow/BoardNewMenu.vue`, `src/renderer/src/components/workflow/TicketStatusMenu.vue`)

- Extract shared function (12 lines) from BoardNewMenu.vue, TicketStatusMenu.vue (~12 lines saved)
- Extract shared function (17 lines) from BoardNewMenu.vue, TicketStatusMenu.vue (~17 lines saved)

**Family 22** (1 group, 5 lines across `src/shared/workflow/markdown.ts`)

- Extract shared function (5 lines) from markdown.ts, markdown.ts (~5 lines saved)

**Family 23** (27 groups, 222 lines across `tests/e2e/minimap.e2e.mjs`)

- Extract 27 shared clone groups (222 lines) from minimap.e2e.mjs into tests\e2e (~236 lines saved)

**Family 24** (2 groups, 17 lines across `tests/e2e/minimap.e2e.mjs`, `tests/e2e/sprache/gemerkt.e2e.mjs`)

- Extract shared function (7 lines) from minimap.e2e.mjs, minimap.e2e.mjs, gemerkt.e2e.mjs (~14 lines saved)
- Extract shared function (10 lines) from minimap.e2e.mjs, gemerkt.e2e.mjs (~10 lines saved)

**Summary:** 1078 duplicated lines (1.7%) across 30 files

## Vital Signs

| Metric | Value |
|:-------|------:|
| Total LOC | 80268 |
| Avg Cyclomatic | 1.9 |
| P90 Cyclomatic | 3 |
| Cyclomatic units | Functions: 8961, module scopes: 37, templates: 64 |
| Module-scope max cyclomatic (aggregate only) | 26 |
| Dead Files | 0.0% |
| Dead Exports | 13.5% |
| Maintainability (avg) | 89.4 |
| Hotspots (since 6 months) | 0 |
| Circular Deps | 0 |
| Unused Deps | 0 |

## Fallow: 227 high complexity findings

| File | Entry | Severity | Cyclomatic | Cognitive | CRAP | Lines |
|:-----|:---------|:---------|:-----------|:----------|:-----|:------|
| `src/renderer/src/components/EnvironmentView.vue:555` | `<template> (template complexity)` | critical | 77 **!** | 82 **!** | - | 387 |
| `src/renderer/src/components/workflow/WorkflowBoard.vue:334` | `<template> (template complexity)` | critical | 72 **!** | 145 **!** | - | 312 |
| `src/renderer/src/components/workflow/TicketDetails.vue:240` | `<template> (template complexity)` | critical | 57 **!** | 146 **!** | - | 259 |
| `src/renderer/src/components/workflow/ConfigTemplatesTab.vue:417` | `<template> (template complexity)` | critical | 53 **!** | 83 **!** | - | 204 |
| `src/renderer/src/components/FileExplorer.vue:279` | `navigate` | critical | 50 **!** | 39 **!** | 2550.0 **!** | 76 |
| `src/main/workflow/write.ts:135` | `applyChange` | critical | 42 **!** | 47 **!** | 423.0 **!** | 74 |
| `src/renderer/src/components/workflow/WorkflowConfigDialog.vue:237` | `<template> (template complexity)` | critical | 38 **!** | 92 **!** | - | 205 |
| `src/renderer/src/components/canvas/CanvasStyleBar.vue:74` | `<template> (template complexity)` | critical | 37 **!** | 62 **!** | - | 131 |
| `src/renderer/src/components/setup/SetupDialog.vue:117` | `<template> (template complexity)` | critical | 33 **!** | 59 **!** | - | 100 |
| `src/shared/workflow/config.ts:78` | `normalizeConfig` | high | 32 **!** | 38 **!** | 35.5 **!** | 47 |
| `src/renderer/src/components/workflow/FeatureList.vue:94` | `<template> (template complexity)` | critical | 31 **!** | 83 **!** | - | 139 |
| `src/renderer/src/components/FilePreview.vue:331` | `<template> (template complexity)` | critical | 29 **!** | 49 **!** | - | 126 |
| `src/renderer/src/canvas/document.ts:274` | `cycle` | critical | 27 **!** | 41 **!** | 184.5 **!** | 51 |
| `src/renderer/src/components/NewSessionDialog.vue:166` | `<template> (template complexity)` | high | 25 **!** | 32 **!** | - | 154 |
| `src/renderer/src/components/workflow/ConfigSourceLine.vue:46` | `<template> (template complexity)` | critical | 24 **!** | 40 **!** | - | 46 |
| `src/renderer/src/components/workflow/NewTicketDialog.vue:123` | `<template> (template complexity)` | high | 24 **!** | 30 **!** | - | 83 |
| `src/main/workflow/write.ts:419` | `createFeature` | high | 23 **!** | 26 **!** | - | 64 |
| `src/renderer/src/components/workflow/WorkflowBoard.vue:306` | `onKeydown` | critical | 23 **!** | 15 | 552.0 **!** | 18 |
| `src/main/adapters/claude-data/jsonl-reader.ts:22` | `summarizeTranscript` | moderate | 22 **!** | 22 **!** | - | 34 |
| `src/main/setup/setup.ts:266` | `runSetup` | high | 22 **!** | 25 **!** | - | 50 |
| `src/renderer/src/components/workflow/TicketState.vue:65` | `<template> (template complexity)` | high | 22 **!** | 35 **!** | - | 68 |
| `src/renderer/src/components/FileSearch.vue:205` | `<template> (template complexity)` | moderate | 21 **!** | 22 **!** | - | 81 |
| `src/renderer/src/components/SessionTile.vue:129` | `<template> (template complexity)` | high | 21 **!** | 30 **!** | - | 72 |
| `src/renderer/src/components/canvas/CanvasView.vue:560` | `onKeydown` | critical | 21 **!** | 11 | 462.0 **!** | 44 |
| `src/main/adapters/claude-data/transcripts.ts:96` | `update` | critical | 20 | 22 **!** | 106.4 **!** | 26 |
| `src/renderer/src/components/SessionHeader.vue:79` | `<template> (template complexity)` | moderate | 20 | 16 **!** | - | 78 |
| `src/renderer/src/components/StartPage.vue:190` | `<template> (template complexity)` | high | 20 | 33 **!** | - | 131 |
| `src/renderer/src/terminal-keys.ts:67` | `keyActionOf` | moderate | 20 | 19 **!** | - | 18 |
| `src/main/explorer/canvas-file.ts:132` | `saveCanvas` | high | 19 | 30 **!** | - | 60 |
| `src/renderer/src/canvas/interaction.ts:54` | `keyAction` | moderate | 19 | 22 **!** | - | 17 |
| `src/renderer/src/preview/frontmatter.ts:39` | `parseProperties` | high | 19 | 38 **!** | - | 40 |
| `src/renderer/src/stores/workflow.ts:916` | `startTicketSession` | high | 19 | 15 | 97.0 **!** | 36 |
| `src/main/workflow/read.ts:88` | `readFeature` | high | 18 | 16 **!** | 88.0 **!** | 43 |
| `src/main/workflow/write.ts:323` | `writeNewTicket` | high | 18 | 31 **!** | 88.0 **!** | 66 |
| `src/renderer/src/components/canvas/CanvasNode.vue:143` | `<template> (template complexity)` | critical | 18 | 44 **!** | - | 89 |
| `src/renderer/src/components/workflow/EditFeatureDialog.vue:82` | `<template> (template complexity)` | moderate | 18 | 20 **!** | - | 60 |
| `src/renderer/src/components/workflow/NewTicketDialog.vue:83` | `create` | critical | 18 | 24 **!** | 342.0 **!** | 37 |
| `src/renderer/src/components/workflow/TemplatePicker.vue:127` | `<template> (template complexity)` | high | 18 | 26 **!** | - | 46 |
| `src/shared/canvas/merge.ts:33` | `mergeRecord` | high | 18 | 22 **!** | 88.0 **!** | 36 |
| `scripts/scratch-migration/rewrite.mjs:78` | `<arrow>` | critical | 16 | 17 **!** | 272.0 **!** | 20 |
| `src/main/explorer/file-list.ts:61` | `listFiles` | high | 16 | 26 **!** | - | 39 |
| `src/main/workflow/repo-config.ts:101` | `<arrow>` | high | 16 | 18 **!** | 71.3 **!** | 37 |
| `src/main/workflow/write.ts:499` | `setFeatureSunset` | moderate | 16 | 20 **!** | - | 59 |
| `src/renderer/src/canvas/interaction.ts:172` | `conflictLabel` | moderate | 16 | 16 **!** | - | 16 |
| `src/renderer/src/components/FolderSearch.vue:122` | `<template> (template complexity)` | high | 16 | 25 **!** | - | 55 |
| `src/renderer/src/components/workflow/TicketStatusMenu.vue:74` | `onMenuKey` | critical | 16 | 17 **!** | 272.0 **!** | 28 |
| `src/main/explorer/delete.ts:84` | `deleteEntries` | high | 15 | 27 **!** | - | 40 |
| `src/main/stop-from-window.ts:24` | `stopFromWindow` | moderate | 15 | 21 **!** | - | 47 |
| `src/renderer/src/canvas/flow.ts:113` | `visiblePaths` | moderate | 15 | 21 **!** | - | 21 |
| `src/renderer/src/components/ReadingView.vue:163` | `<template> (template complexity)` | high | 15 | 28 **!** | - | 50 |
| `src/renderer/src/components/workflow/ConfigTemplatesTab.vue:348` | `<arrow>` | critical | 15 | 16 **!** | 240.0 **!** | 21 |
| `src/renderer/src/components/workflow/TicketBrief.vue:45` | `<template> (template complexity)` | high | 15 | 37 **!** | - | 21 |
| `src/renderer/src/components/workflow/TicketDetails.vue:220` | `keydown` | critical | 15 | 12 | 240.0 **!** | 17 |
| `tests/fakes/platform.ts:28` | `runClaude` | high | 15 | 9 | 63.6 **!** | 55 |
| `src/main/windows-pty.ts:48` | `handleMessage` | high | 14 | 19 **!** | 56.3 **!** | 42 |
| `src/renderer/src/components/SessionSwitcher.vue:184` | `<template> (template complexity)` | high | 14 | 28 **!** | - | 90 |
| `src/renderer/src/stores/deleting.ts:100` | `remove` | high | 14 | 18 **!** | 56.3 **!** | 28 |
| `src/renderer/src/stores/workflow.ts:1008` | `startFeatureSession` | high | 14 | 12 | 56.3 **!** | 25 |
| `tests/e2e/run.mjs:26` | `runStage` | critical | 14 | 8 | 210.0 **!** | 24 |
| `src/main/adapters/claude-data/history.ts:25` | `readHistory` | high | 13 | 25 **!** | - | 24 |
| `src/main/workflow/templates.ts:141` | `<arrow>` | moderate | 13 | 16 **!** | 49.5 **!** | 36 |
| `src/renderer/src/components/FileExplorer.vue:400` | `<template> (template complexity)` | moderate | 13 | 24 **!** | - | 101 |
| `src/renderer/src/components/canvas/CanvasMarkers.vue:19` | `<template> (template complexity)` | high | 13 | 31 **!** | - | 33 |
| `src/renderer/src/components/canvas/CanvasView.vue:238` | `sources` | critical | 13 | 12 | 182.0 **!** | 14 |
| `src/renderer/src/components/workflow/WorkflowBoard.vue:172` | `keyMove` | critical | 13 | 13 | 182.0 **!** | 23 |
| `src/renderer/src/preview/frontmatter.ts:170` | `kindOf` | moderate | 13 | 11 | 49.5 **!** | 11 |
| `src/renderer/src/stores/workflow.ts:159` | `describeChange` | moderate | 13 | 1 | 49.5 **!** | 17 |
| `tests/e2e/support/harness.mjs:407` | `selector` | critical | 13 | 14 | 182.0 **!** | 16 |
| `src/main/adapters/claude-data/settings.ts:187` | `effortOf` | moderate | 12 | 14 | 43.1 **!** | 30 |
| `src/main/explorer/save.ts:40` | `whereToWrite` | moderate | 12 | 12 | 43.1 **!** | 29 |
| `src/main/ipc/routes/workflow.ts:121` | `<arrow>` | moderate | 12 | 13 | 43.1 **!** | 34 |
| `src/main/sessions/activity.ts:107` | `track` | moderate | 12 | 9 | 43.1 **!** | 22 |
| `src/renderer/src/components/FileSearch.vue:103` | `nameParts` | critical | 12 | 19 **!** | 156.0 **!** | 34 |
| `src/renderer/src/components/workflow/ConfigTemplatesTab.vue:225` | `save` | critical | 12 | 12 | 156.0 **!** | 49 |
| `src/renderer/src/components/workflow/TicketDetails.vue:97` | `footerHint` | critical | 12 | 11 | 156.0 **!** | 12 |
| `src/renderer/src/components/workflow/TicketReferences.vue:125` | `<template> (template complexity)` | moderate | 12 | 19 **!** | - | 57 |
| `src/renderer/src/preview/edit-model.ts:71` | `accept` | moderate | 12 | 14 | 43.1 **!** | 38 |
| `src/renderer/src/preview/edit-model.ts:133` | `saveNow` | moderate | 12 | 14 | 43.1 **!** | 35 |
| `src/renderer/src/preview/frontmatter.ts:197` | `rows` | moderate | 12 | 15 | 43.1 **!** | 25 |
| `src/renderer/src/stores/terminals.ts:502` | `followSecondReading` | moderate | 12 | 10 | 43.1 **!** | 17 |
| `src/renderer/src/stores/terminals.ts:981` | `launch` | moderate | 12 | 6 | 43.1 **!** | 28 |
| `src/renderer/src/stores/workflow.ts:1061` | `writeLink` | moderate | 12 | 15 | 43.1 **!** | 25 |
| `scripts/scratch-migration/mapping.mjs:58` | `ticketInfo` | critical | 11 | 9 | 132.0 **!** | 14 |
| `scripts/scratch-migration/rewrite.mjs:55` | `mapPath` | critical | 11 | 10 | 132.0 **!** | 16 |
| `src/main/rename/rename.ts:69` | `typeRename` | moderate | 11 | 10 | 37.1 **!** | 30 |
| `src/main/setup/plan.ts:133` | `planContent` | moderate | 11 | 17 **!** | - | 29 |
| `src/main/workflow/watch.ts:139` | `read` | moderate | 11 | 12 | 37.1 **!** | 42 |
| `src/renderer/src/canvas/document.ts:205` | `update` | moderate | 11 | 10 | 37.1 **!** | 27 |
| `src/renderer/src/components/FileExplorer.vue:184` | `pointed` | critical | 11 | 11 | 132.0 **!** | 21 |
| `src/renderer/src/components/NewSessionDialog.vue:134` | `submit` | critical | 11 | 8 | 132.0 **!** | 14 |
| `src/renderer/src/components/ReadingView.vue:145` | `onKeydown` | critical | 11 | 7 | 132.0 **!** | 8 |
| `src/renderer/src/components/canvas/CanvasView.vue:690` | `<template> (template complexity)` | moderate | 11 | 19 **!** | - | 74 |
| `src/renderer/src/components/setup/SetupDialog.vue:84` | `submit` | critical | 11 | 10 | 132.0 **!** | 14 |
| `src/renderer/src/stores/terminals.ts:836` | `resume` | moderate | 11 | 10 | 37.1 **!** | 32 |
| `src/renderer/src/stores/workflow.ts:1039` | `startBoardSession` | moderate | 11 | 6 | 37.1 **!** | 15 |
| `src/renderer/src/stores/workflow.ts:1156` | `setSunset` | moderate | 11 | 15 | 37.1 **!** | 18 |
| `src/shared/canvas/merge.ts:16` | `sameValue` | moderate | 11 | 8 | 37.1 **!** | 12 |
| `src/shared/workflow/markdown.ts:111` | `ticketPart` | moderate | 11 | 18 **!** | 37.1 **!** | 26 |
| `scripts/measure-terminal.mjs:91` | `attach` | critical | 10 | 10 | 110.0 **!** | 44 |
| `src/main/explorer/canvas-watch.ts:102` | `check` | moderate | 10 | 11 | 31.6 **!** | 26 |
| `src/main/workflow/write.ts:227` | `writeTicket` | moderate | 10 | 10 | 31.6 **!** | 39 |
| `src/main/workflow/write.ts:616` | `<arrow>` | moderate | 10 | 10 | 31.6 **!** | 33 |
| `src/renderer/src/components/EnvironmentView.vue:370` | `backToGrid` | critical | 10 | 6 | 110.0 **!** | 13 |
| `src/renderer/src/components/TerminalPane.vue:316` | `attach` | critical | 10 | 11 | 110.0 **!** | 74 |
| `src/renderer/src/components/canvas/CanvasView.vue:182` | `<arrow>` | critical | 10 | 9 | 110.0 **!** | 17 |
| `src/renderer/src/components/canvas/CanvasView.vue:372` | `knownVault` | critical | 10 | 10 | 110.0 **!** | 8 |
| `src/renderer/src/components/workflow/NewFeatureDialog.vue:89` | `create` | critical | 10 | 7 | 110.0 **!** | 26 |
| `src/renderer/src/components/workflow/NewFeatureDialog.vue:118` | `<template> (template complexity)` | moderate | 10 | 17 **!** | - | 72 |
| `src/renderer/src/components/workflow/TicketNotices.vue:46` | `<template> (template complexity)` | moderate | 10 | 19 **!** | - | 31 |
| `src/renderer/src/components/workflow/WorkflowConfigDialog.vue:205` | `save` | critical | 10 | 8 | 110.0 **!** | 29 |
| `src/renderer/src/stores/terminals.ts:415` | `activate` | moderate | 10 | 7 | 31.6 **!** | 15 |
| `src/renderer/src/stores/workflow.ts:737` | `update` | moderate | 10 | 12 | 31.6 **!** | 45 |
| `scripts/scratch-migration/rewrite.mjs:117` | `<arrow>` | high | 9 | 13 | 90.0 **!** | 21 |
| `scripts/scratch-migration/rewrite.mjs:157` | `<arrow>` | high | 9 | 7 | 90.0 **!** | 10 |
| `src/main/sessions/activity.ts:242` | `pollOnce` | moderate | 9 | 17 **!** | - | 24 |
| `src/renderer/src/components/EnvironmentView.vue:189` | `moveInRaster` | high | 9 | 5 | 90.0 **!** | 11 |
| `src/renderer/src/components/FileExplorer.vue:270` | `isDeleteKey` | high | 9 | 5 | 90.0 **!** | 5 |
| `src/renderer/src/components/FileSearch.vue:85` | `received` | high | 9 | 7 | 90.0 **!** | 12 |
| `src/renderer/src/components/FileSearch.vue:138` | `keydown` | high | 9 | 10 | 90.0 **!** | 18 |
| `src/renderer/src/components/TerminalPane.vue:392` | `activate` | high | 9 | 7 | 90.0 **!** | 15 |
| `src/renderer/src/components/canvas/CanvasView.vue:345` | `centerOfSurface` | high | 9 | 4 | 90.0 **!** | 4 |
| `src/renderer/src/components/canvas/CanvasView.vue:485` | `onConnectEnd` | high | 9 | 6 | 90.0 **!** | 11 |
| `src/renderer/src/components/setup/SetupDialog.vue:38` | `load` | high | 9 | 10 | 90.0 **!** | 19 |
| `src/renderer/src/components/workflow/EditFeatureDialog.vue:58` | `save` | high | 9 | 7 | 90.0 **!** | 21 |
| `src/renderer/src/components/workflow/WorkflowConfigDialog.vue:101` | `tabKey` | high | 9 | 9 | 90.0 **!** | 8 |
| `src/renderer/src/stores/explorer.ts:36` | `addFolder` | high | 9 | 9 | 90.0 **!** | 19 |
| `tests/e2e/minimap.e2e.mjs:5309` | `<arrow>` | high | 9 | 6 | 90.0 **!** | 18 |
| `src/main/adapters/claude-data/settings.ts:94` | `repositoryRoot` | moderate | 8 | 17 **!** | - | 19 |
| `src/renderer/src/components/EnvironmentView.vue:278` | `goTo` | high | 8 | 7 | 72.0 **!** | 11 |
| `src/renderer/src/components/FileExplorer.vue:96` | `<arrow>` | high | 8 | 6 | 72.0 **!** | 14 |
| `src/renderer/src/components/FileExplorer.vue:116` | `<arrow>` | high | 8 | 5 | 72.0 **!** | 13 |
| `src/renderer/src/components/FilePreview.vue:247` | `nothing` | high | 8 | 6 | 72.0 **!** | 21 |
| `src/renderer/src/components/ReadingView.vue:59` | `keepingPlace` | high | 8 | 7 | 72.0 **!** | 16 |
| `src/renderer/src/components/SessionHeader.vue:51` | `titleText` | high | 8 | 3 | 72.0 **!** | 4 |
| `src/renderer/src/components/SessionSwitcher.vue:113` | `navigate` | high | 8 | 5 | 72.0 **!** | 24 |
| `src/renderer/src/components/TerminalPane.vue:181` | `perform` | high | 8 | 9 | 72.0 **!** | 16 |
| `src/renderer/src/components/canvas/CanvasNode.vue:89` | `cardReason` | high | 8 | 8 | 72.0 **!** | 12 |
| `src/renderer/src/components/canvas/CanvasNode.vue:104` | `scrollToHeading` | high | 8 | 7 | 72.0 **!** | 11 |
| `src/renderer/src/components/canvas/CanvasShape.vue:15` | `geometry` | high | 8 | 1 | 72.0 **!** | 37 |
| `src/renderer/src/components/canvas/CanvasView.vue:391` | `<arrow>` | high | 8 | 8 | 72.0 **!** | 14 |
| `src/renderer/src/components/canvas/CanvasView.vue:460` | `onReconnect` | high | 8 | 6 | 72.0 **!** | 8 |
| `src/renderer/src/components/canvas/CanvasView.vue:472` | `dropTarget` | high | 8 | 7 | 72.0 **!** | 8 |
| `src/renderer/src/components/canvas/CanvasView.vue:532` | `dragMove` | high | 8 | 7 | 72.0 **!** | 10 |
| `src/renderer/src/components/workflow/ConfigTemplatesTab.vue:202` | `shadowNote` | high | 8 | 6 | 72.0 **!** | 7 |
| `src/renderer/src/components/workflow/NewTicketImages.vue:43` | `add` | high | 8 | 9 | 72.0 **!** | 18 |
| `tests/e2e/minimap.e2e.mjs:3433` | `<arrow>` | high | 8 | 6 | 72.0 **!** | 18 |
| `tests/e2e/support/harness.mjs:173` | `<arrow>` | high | 8 | 5 | 72.0 **!** | 6 |
| `tests/e2e/support/harness.mjs:272` | `keys` | high | 8 | 17 **!** | 72.0 **!** | 21 |
| `scripts/scratch-migration/rewrite.mjs:103` | `<arrow>` | high | 7 | 6 | 56.0 **!** | 10 |
| `src/renderer/src/components/EnvironmentView.vue:334` | `onKeydown` | high | 7 | 4 | 56.0 **!** | 6 |
| `src/renderer/src/components/FileExplorer.vue:246` | `typeAhead` | high | 7 | 7 | 56.0 **!** | 18 |
| `src/renderer/src/components/FilePreview.vue:284` | `onKeydown` | high | 7 | 5 | 56.0 **!** | 10 |
| `src/renderer/src/components/ReadingView.vue:104` | `<arrow>` | high | 7 | 4 | 56.0 **!** | 5 |
| `src/renderer/src/components/SessionTile.vue:82` | `surface` | high | 7 | 6 | 56.0 **!** | 8 |
| `src/renderer/src/components/SessionTile.vue:92` | `titleText` | high | 7 | 3 | 56.0 **!** | 2 |
| `src/renderer/src/components/SessionTile.vue:94` | `statusText` | high | 7 | 5 | 56.0 **!** | 5 |
| `src/renderer/src/components/canvas/CanvasView.vue:542` | `dragStop` | high | 7 | 7 | 56.0 **!** | 13 |
| `src/renderer/src/components/workflow/ConfigTemplatesTab.vue:186` | `<arrow>` | high | 7 | 16 **!** | 56.0 **!** | 9 |
| `src/renderer/src/components/workflow/ConfigTemplatesTab.vue:303` | `remove` | high | 7 | 5 | 56.0 **!** | 27 |
| `src/renderer/src/components/workflow/FeatureList.vue:79` | `onKey` | high | 7 | 4 | 56.0 **!** | 7 |
| `src/renderer/src/components/workflow/WorkflowBoard.vue:95` | `infoText` | high | 7 | 6 | 56.0 **!** | 13 |
| `src/renderer/src/terminal-screen.ts:15` | `<arrow>` | high | 7 | 8 | 56.0 **!** | 14 |
| `tests/e2e/support/harness.mjs:220` | `waitUntil` | high | 7 | 11 | 56.0 **!** | 18 |
| `scripts/scratch-migration/rewrite.mjs:202` | `<arrow>` | moderate | 6 | 4 | 42.0 **!** | 5 |
| `scripts/smoke-win-package.mjs:144` | `evaluate` | moderate | 6 | 2 | 42.0 **!** | 12 |
| `src/renderer/src/components/NewSessionDialog.vue:81` | `load` | moderate | 6 | 4 | 42.0 **!** | 12 |
| `src/renderer/src/components/SessionHeader.vue:44` | `failed` | moderate | 6 | 3 | 42.0 **!** | 2 |
| `src/renderer/src/components/SessionSwitcher.vue:80` | `focusRow` | moderate | 6 | 3 | 42.0 **!** | 8 |
| `src/renderer/src/components/SessionSwitcher.vue:165` | `<arrow>` | moderate | 6 | 4 | 42.0 **!** | 8 |
| `src/renderer/src/components/SplitDivider.vue:41` | `onKeydown` | moderate | 6 | 6 | 42.0 **!** | 11 |
| `src/renderer/src/components/TerminalPane.vue:233` | `fit` | moderate | 6 | 4 | 42.0 **!** | 6 |
| `src/renderer/src/components/TerminalPane.vue:437` | `drop` | moderate | 6 | 5 | 42.0 **!** | 10 |
| `src/renderer/src/components/canvas/CanvasView.vue:521` | `dragStart` | moderate | 6 | 3 | 42.0 **!** | 11 |
| `src/renderer/src/components/canvas/CanvasView.vue:606` | `notice` | moderate | 6 | 6 | 42.0 **!** | 12 |
| `src/renderer/src/components/workflow/ConfigTemplatesTab.vue:88` | `canSave` | moderate | 6 | 2 | 42.0 **!** | 1 |
| `src/renderer/src/components/workflow/TicketDetails.vue:88` | `openFirst` | moderate | 6 | 4 | 42.0 **!** | 5 |
| `src/renderer/src/components/workflow/TicketDetails.vue:111` | `primary` | moderate | 6 | 4 | 42.0 **!** | 7 |
| `src/renderer/src/components/workflow/TicketStatusMenu.vue:49` | `choose` | moderate | 6 | 4 | 42.0 **!** | 9 |
| `src/renderer/src/components/workflow/WorkflowConfigDialog.vue:64` | `<arrow>` | moderate | 6 | 4 | 42.0 **!** | 12 |
| `src/renderer/src/components/workflow/WorkflowDialog.vue:46` | `keydown` | moderate | 6 | 5 | 42.0 **!** | 10 |
| `tests/e2e/minimap.e2e.mjs:339` | `<arrow>` | moderate | 6 | 7 | 42.0 **!** | 25 |
| `tests/e2e/minimap.e2e.mjs:4825` | `test.describe("Datei aufs Terminal ziehen")` | moderate | 6 | 5 | 42.0 **!** | 468 |
| `scripts/measure-pty-start.mjs:68` | `<arrow>` | moderate | 5 | 7 | 30.0 **!** | 19 |
| `src/renderer/src/components/EnvironmentView.vue:208` | `startsInTerminal` | moderate | 5 | 1 | 30.0 **!** | 2 |
| `src/renderer/src/components/EnvironmentView.vue:312` | `toggleSidebar` | moderate | 5 | 4 | 30.0 **!** | 10 |
| `src/renderer/src/components/FileExplorer.vue:225` | `moveCursor` | moderate | 5 | 5 | 30.0 **!** | 14 |
| `src/renderer/src/components/FilePreview.vue:125` | `canvasBanner` | moderate | 5 | 4 | 30.0 **!** | 6 |
| `src/renderer/src/components/FilePreview.vue:163` | `received` | moderate | 5 | 4 | 30.0 **!** | 18 |
| `src/renderer/src/components/NewSessionDialog.vue:149` | `keydown` | moderate | 5 | 4 | 30.0 **!** | 5 |
| `src/renderer/src/components/SessionHeader.vue:43` | `fresh` | moderate | 5 | 2 | 30.0 **!** | 1 |
| `src/renderer/src/components/SessionSwitcher.vue:37` | `startsFresh` | moderate | 5 | 3 | 30.0 **!** | 7 |
| `src/renderer/src/components/SessionTile.vue:48` | `<arrow>` | moderate | 5 | 4 | 30.0 **!** | 4 |
| `src/renderer/src/components/SessionTile.vue:74` | `failed` | moderate | 5 | 2 | 30.0 **!** | 2 |
| `src/renderer/src/components/TerminalPane.vue:218` | `keepRightButton` | moderate | 5 | 2 | 30.0 **!** | 3 |
| `src/renderer/src/components/TerminalPane.vue:303` | `calm` | moderate | 5 | 3 | 30.0 **!** | 10 |
| `src/renderer/src/components/TerminalPane.vue:412` | `takes` | moderate | 5 | 4 | 30.0 **!** | 4 |
| `src/renderer/src/components/TerminalPane.vue:448` | `<arrow>` | moderate | 5 | 5 | 30.0 **!** | 46 |
| `src/renderer/src/components/canvas/CanvasNode.vue:31` | `rootStyle` | moderate | 5 | 6 | 30.0 **!** | 11 |
| `src/renderer/src/components/canvas/CanvasView.vue:448` | `onConnect` | moderate | 5 | 4 | 30.0 **!** | 6 |
| `src/renderer/src/components/canvas/CanvasView.vue:498` | `onDoubleClick` | moderate | 5 | 4 | 30.0 **!** | 6 |
| `src/renderer/src/components/workflow/ConfigTemplatesTab.vue:101` | `open` | moderate | 5 | 6 | 30.0 **!** | 15 |
| `src/renderer/src/components/workflow/ConfigTemplatesTab.vue:126` | `request` | moderate | 5 | 4 | 30.0 **!** | 9 |
| `src/renderer/src/components/workflow/ConfigTemplatesTab.vue:210` | `reasonOf` | moderate | 5 | 1 | 30.0 **!** | 9 |
| `src/renderer/src/components/workflow/EditFeatureDialog.vue:44` | `revive` | moderate | 5 | 5 | 30.0 **!** | 13 |
| `src/renderer/src/components/workflow/LinkTicketDialog.vue:33` | `tickets` | moderate | 5 | 2 | 30.0 **!** | 3 |
| `src/renderer/src/components/workflow/NewFeatureDialog.vue:48` | `root` | moderate | 5 | 1 | 30.0 **!** | 1 |
| `src/renderer/src/components/workflow/NewFeatureDialog.vue:75` | `describe` | moderate | 5 | 7 | 30.0 **!** | 6 |
| `src/renderer/src/components/workflow/NewTicketImages.vue:77` | `paste` | moderate | 5 | 3 | 30.0 **!** | 8 |
| `src/renderer/src/components/workflow/NewTicketImages.vue:101` | `drop` | moderate | 5 | 3 | 30.0 **!** | 6 |
| `src/renderer/src/components/workflow/TicketDetails.vue:153` | `<arrow>` | moderate | 5 | 3 | 30.0 **!** | 4 |
| `src/renderer/src/components/workflow/TicketLink.vue:25` | `failed` | moderate | 5 | 4 | 30.0 **!** | 7 |
| `src/renderer/src/components/workflow/TicketStatusMenu.vue:59` | `onToggleKey` | moderate | 5 | 3 | 30.0 **!** | 9 |
| `src/renderer/src/components/workflow/WorkflowBoard.vue:51` | `<arrow>` | moderate | 5 | 2 | 30.0 **!** | 4 |
| `src/renderer/src/components/workflow/WorkflowBoard.vue:150` | `emptyText` | moderate | 5 | 3 | 30.0 **!** | 6 |
| `src/renderer/src/components/workflow/WorkflowBoard.vue:287` | `revive` | moderate | 5 | 4 | 30.0 **!** | 9 |
| `src/renderer/src/components/workflow/WorkflowConfigDialog.vue:190` | `blocker` | moderate | 5 | 4 | 30.0 **!** | 8 |
| `src/renderer/src/workflow-images.ts:43` | `ticketImageOf` | moderate | 5 | 7 | 30.0 **!** | 11 |
| `tests/e2e/fixtures.mjs:73` | `seedFixtures` | moderate | 5 | 7 | 30.0 **!** | 52 |
| `tests/e2e/minimap.e2e.mjs:722` | `test("löscht über „Löschen …“ im Menü und eine...")` | moderate | 5 | 4 | 30.0 **!** | 93 |
| `tests/e2e/minimap.e2e.mjs:2318` | `<arrow>` | moderate | 5 | 3 | 30.0 **!** | 8 |
| `tests/e2e/minimap.e2e.mjs:2717` | `<arrow>` | moderate | 5 | 5 | 30.0 **!** | 8 |
| `tests/e2e/minimap.e2e.mjs:2769` | `<arrow>` | moderate | 5 | 1 | 30.0 **!** | 11 |
| `tests/e2e/minimap.e2e.mjs:3585` | `target` | moderate | 5 | 7 | 30.0 **!** | 11 |
| `tests/e2e/minimap.e2e.mjs:4931` | `<arrow>` | moderate | 5 | 8 | 30.0 **!** | 16 |
| `tests/e2e/real/start.e2e.mjs:22` | `<arrow>` | moderate | 5 | 3 | 30.0 **!** | 8 |
| `tests/e2e/support/harness.mjs:475` | `minimapTest` | moderate | 5 | 4 | 30.0 **!** | 13 |
| `tests/e2e/support/harness.mjs:522` | `contents.on("console-message")` | moderate | 5 | 3 | 30.0 **!** | 4 |

**!** marks the dimension that breached.

**551** files, **9025** functions analyzed (thresholds: cyclomatic > 20, cognitive > 15, CRAP >= 30.0)

### File Health Scores (499 files)

| File | Maintainability | Fan-in | Fan-out | Dead Code | Density | Risk |
|:-----|:---------------|:-------|:--------|:----------|:--------|:-----|
| `src/renderer/src/components/FileExplorer.vue` | 82.2 | 1 | 12 | 0% | 0.25 | 2550.0 |
| `src/renderer/src/components/workflow/WorkflowBoard.vue` | 85.6 | 1 | 11 | 0% | 0.15 | 552.0 |
| `src/renderer/src/components/canvas/CanvasView.vue` | 76.1 | 1 | 22 | 0% | 0.38 | 462.0 |
| `src/main/workflow/write.ts` | 76.6 | 5 | 12 | 13% | 0.35 | 423.0 |
| `src/renderer/src/components/workflow/NewTicketDialog.vue` | 79.5 | 1 | 12 | 0% | 0.34 | 342.0 |
| `scripts/scratch-migration/rewrite.mjs` | 81.6 | 0 | 1 | 0% | 0.52 | 272.0 |
| `src/renderer/src/components/workflow/TicketStatusMenu.vue` | 87.3 | 1 | 4 | 0% | 0.21 | 272.0 |
| `src/renderer/src/components/workflow/TicketDetails.vue` | 82.3 | 1 | 19 | 0% | 0.19 | 240.0 |
| `src/renderer/src/components/workflow/ConfigTemplatesTab.vue` | 85.4 | 1 | 7 | 0% | 0.21 | 240.0 |
| `tests/e2e/run.mjs` | 85.5 | 0 | 3 | 0% | 0.30 | 210.0 |
| `src/renderer/src/canvas/document.ts` | 72.8 | 3 | 4 | 50% | 0.36 | 184.5 |
| `tests/e2e/support/harness.mjs` | 88.0 | 4 | 0 | 12% | 0.32 | 182.0 |
| `src/renderer/src/components/FileSearch.vue` | 83.4 | 3 | 13 | 0% | 0.20 | 156.0 |
| `src/renderer/src/components/ReadingView.vue` | 81.9 | 1 | 13 | 0% | 0.25 | 132.0 |
| `src/renderer/src/components/setup/SetupDialog.vue` | 83.4 | 1 | 8 | 0% | 0.26 | 132.0 |
| `scripts/scratch-migration/mapping.mjs` | 84.3 | 0 | 1 | 0% | 0.43 | 132.0 |
| `src/renderer/src/components/NewSessionDialog.vue` | 85.9 | 1 | 11 | 0% | 0.14 | 132.0 |
| `src/renderer/src/components/EnvironmentView.vue` | 79.3 | 1 | 48 | 0% | 0.19 | 110.0 |
| `src/renderer/src/components/TerminalPane.vue` | 80.7 | 1 | 18 | 0% | 0.25 | 110.0 |
| `src/renderer/src/components/workflow/NewFeatureDialog.vue` | 82.5 | 1 | 12 | 0% | 0.24 | 110.0 |
| `src/renderer/src/components/workflow/WorkflowConfigDialog.vue` | 83.8 | 1 | 15 | 0% | 0.17 | 110.0 |
| `scripts/measure-terminal.mjs` | 89.1 | 0 | 1 | 0% | 0.27 | 110.0 |
| `src/main/adapters/claude-data/transcripts.ts` | 80.1 | 2 | 8 | 0% | 0.37 | 106.4 |
| `src/renderer/src/stores/workflow.ts` | 67.3 | 23 | 14 | 63% | 0.31 | 97.0 |
| `src/renderer/src/components/workflow/EditFeatureDialog.vue` | 84.1 | 1 | 6 | 0% | 0.27 | 90.0 |
| `tests/e2e/minimap.e2e.mjs` | 88.2 | 0 | 3 | 0% | 0.21 | 90.0 |
| `src/renderer/src/stores/explorer.ts` | 89.0 | 3 | 2 | 0% | 0.22 | 90.0 |
| `src/main/workflow/read.ts` | 72.8 | 7 | 6 | 40% | 0.38 | 88.0 |
| `src/shared/canvas/merge.ts` | 85.5 | 3 | 1 | 0% | 0.39 | 88.0 |
| `src/renderer/src/components/FilePreview.vue` | 81.8 | 1 | 20 | 0% | 0.20 | 72.0 |
| `src/renderer/src/components/SessionHeader.vue` | 84.1 | 2 | 11 | 0% | 0.20 | 72.0 |
| `src/renderer/src/components/canvas/CanvasNode.vue` | 85.3 | 1 | 10 | 0% | 0.17 | 72.0 |
| `src/renderer/src/components/SessionSwitcher.vue` | 86.8 | 1 | 6 | 0% | 0.18 | 72.0 |
| `src/renderer/src/components/workflow/NewTicketImages.vue` | 88.0 | 1 | 5 | 0% | 0.16 | 72.0 |
| `src/renderer/src/components/canvas/CanvasShape.vue` | 93.0 | 1 | 1 | 0% | 0.14 | 72.0 |
| `src/main/workflow/repo-config.ts` | 82.7 | 3 | 9 | 0% | 0.27 | 71.3 |
| `tests/fakes/platform.ts` | 84.0 | 1 | 4 | 0% | 0.32 | 63.6 |
| `src/renderer/src/stores/deleting.ts` | 81.1 | 3 | 6 | 0% | 0.37 | 56.3 |
| `src/main/windows-pty.ts` | 84.8 | 2 | 7 | 0% | 0.23 | 56.3 |
| `src/renderer/src/components/SessionTile.vue` | 84.9 | 1 | 12 | 0% | 0.16 | 56.0 |
| `src/renderer/src/components/workflow/FeatureList.vue` | 88.7 | 1 | 7 | 0% | 0.10 | 56.0 |
| `src/renderer/src/terminal-screen.ts` | 90.7 | 1 | 1 | 0% | 0.35 | 56.0 |
| `src/main/workflow/templates.ts` | 82.4 | 4 | 7 | 0% | 0.31 | 49.5 |
| `src/renderer/src/preview/frontmatter.ts` | 88.0 | 2 | 0 | 0% | 0.40 | 49.5 |
| `src/renderer/src/stores/terminals.ts` | 74.3 | 32 | 15 | 25% | 0.32 | 43.1 |
| `src/main/ipc/routes/workflow.ts` | 78.0 | 1 | 23 | 0% | 0.31 | 43.1 |
| `src/main/explorer/save.ts` | 82.9 | 2 | 6 | 0% | 0.31 | 43.1 |
| `src/renderer/src/preview/edit-model.ts` | 84.0 | 2 | 1 | 33% | 0.22 | 43.1 |
| `src/main/sessions/activity.ts` | 85.3 | 9 | 5 | 0% | 0.25 | 43.1 |
| `src/main/adapters/claude-data/settings.ts` | 86.0 | 2 | 2 | 0% | 0.32 | 43.1 |
| `scripts/smoke-win-package.mjs` | 89.8 | 0 | 0 | 0% | 0.34 | 42.0 |
| `src/renderer/src/components/SplitDivider.vue` | 90.3 | 1 | 3 | 0% | 0.14 | 42.0 |
| `src/renderer/src/components/workflow/WorkflowDialog.vue` | 92.1 | 10 | 4 | 0% | 0.05 | 42.0 |
| `src/main/workflow/watch.ts` | 83.9 | 1 | 7 | 0% | 0.26 | 37.1 |
| `src/shared/workflow/markdown.ts` | 84.4 | 11 | 1 | 13% | 0.34 | 37.1 |
| `src/main/rename/rename.ts` | 85.7 | 4 | 7 | 0% | 0.20 | 37.1 |
| `src/shared/workflow/config.ts` | 77.0 | 16 | 4 | 14% | 0.46 | 35.5 |
| `src/main/explorer/canvas-watch.ts` | 84.8 | 2 | 9 | 0% | 0.20 | 31.6 |
| `tests/e2e/real/start.e2e.mjs` | 87.0 | 0 | 1 | 0% | 0.34 | 30.0 |
| `src/renderer/src/workflow-images.ts` | 87.1 | 3 | 5 | 0% | 0.19 | 30.0 |
| `src/renderer/src/components/workflow/LinkTicketDialog.vue` | 88.3 | 1 | 5 | 0% | 0.15 | 30.0 |
| `src/renderer/src/components/workflow/TicketLink.vue` | 88.3 | 2 | 5 | 0% | 0.15 | 30.0 |
| `scripts/measure-pty-start.mjs` | 91.0 | 0 | 0 | 0% | 0.30 | 30.0 |
| `tests/e2e/fixtures.mjs` | 95.4 | 2 | 0 | 14% | 0.06 | 30.0 |
| `src/main/setup/setup.ts` | 75.2 | 3 | 14 | 25% | 0.30 | 26.5 |
| `src/main/menu.ts` | 79.4 | 1 | 20 | 0% | 0.28 | 26.5 |
| `src/main/ipc/routes/terminal.ts` | 80.8 | 3 | 19 | 0% | 0.24 | 26.5 |
| `src/main/sessions/index.ts` | 81.8 | 4 | 16 | 0% | 0.23 | 26.5 |
| `src/main/adapters/claude-data/history.ts` | 82.1 | 2 | 2 | 0% | 0.45 | 26.5 |
| `src/main/open-environment.ts` | 83.1 | 3 | 6 | 17% | 0.19 | 26.5 |
| `src/main/explorer/preview-watch.ts` | 83.9 | 3 | 9 | 0% | 0.23 | 26.5 |
| `src/main/resume.ts` | 84.0 | 5 | 8 | 0% | 0.24 | 26.5 |
| `src/shared/canvas/serialize.ts` | 84.1 | 3 | 1 | 0% | 0.52 | 26.5 |
| `src/main/rename/prompt-screen.ts` | 84.6 | 2 | 1 | 0% | 0.42 | 26.5 |
| `src/main/stop.ts` | 84.9 | 8 | 8 | 0% | 0.21 | 26.5 |
| `src/main/explorer/canvas-file.ts` | 85.5 | 10 | 3 | 0% | 0.30 | 26.5 |
| `src/renderer/src/attach-queue.ts` | 88.2 | 2 | 1 | 0% | 0.30 | 26.5 |
| `src/renderer/src/stores/editing.ts` | 88.8 | 7 | 3 | 0% | 0.19 | 26.5 |
| `src/main/windows-pty-host.ts` | 91.5 | 3 | 1 | 0% | 0.19 | 26.5 |
| `src/main/adapters/claude-data/jsonl-reader.ts` | 83.1 | 3 | 3 | 0% | 0.38 | 23.6 |
| `src/renderer/src/preview/markdown.ts` | 71.2 | 3 | 7 | 50% | 0.35 | 21.8 |
| `src/shared/canvas/parse.test.ts` | 79.4 | 0 | 2 | 0% | 0.54 | 21.8 |
| `src/main/adapters/claude-data/subagents.ts` | 85.2 | 2 | 3 | 0% | 0.31 | 21.8 |
| `src/main/explorer/watch.ts` | 85.2 | 1 | 8 | 0% | 0.20 | 21.8 |
| `src/main/adapters/claude-data/desktop-archive.ts` | 85.5 | 1 | 3 | 0% | 0.30 | 21.8 |
| `src/shared/canvas/edit.ts` | 86.1 | 4 | 1 | 0% | 0.37 | 21.8 |
| `src/renderer/src/canvas/document.test.ts` | 86.4 | 0 | 4 | 0% | 0.24 | 21.8 |
| `src/renderer/src/grid-navigation.ts` | 88.5 | 2 | 0 | 0% | 0.40 | 21.8 |
| `src/shared/canvas/parse.ts` | 91.2 | 4 | 1 | 0% | 0.20 | 21.8 |
| `src/renderer/src/terminal-keys.ts` | 84.7 | 2 | 2 | 17% | 0.25 | 21.4 |
| `src/renderer/src/canvas/interaction.ts` | 79.7 | 3 | 4 | 11% | 0.39 | 20.2 |
| `src/renderer/src/components/canvas/CanvasStyleBar.vue` | 84.4 | 1 | 5 | 0% | 0.28 | 20.0 |
| `src/renderer/src/components/workflow/TicketState.vue` | 84.7 | 1 | 11 | 0% | 0.18 | 20.0 |
| `src/renderer/src/components/workflow/TemplatePicker.vue` | 85.4 | 2 | 7 | 0% | 0.21 | 20.0 |
| `src/renderer/src/components/workflow/TicketReferences.vue` | 85.6 | 1 | 10 | 0% | 0.16 | 20.0 |
| `src/renderer/src/components/setup/ProjectSetup.vue` | 85.9 | 1 | 5 | 0% | 0.23 | 20.0 |
| `src/renderer/src/components/StartPage.vue` | 86.5 | 1 | 14 | 0% | 0.09 | 20.0 |
| `src/renderer/src/components/RenameDialog.vue` | 86.9 | 1 | 7 | 0% | 0.16 | 20.0 |
| `src/renderer/src/components/FolderSearch.vue` | 87.1 | 1 | 5 | 0% | 0.19 | 20.0 |
| `src/renderer/src/components/StartTerminal.vue` | 87.9 | 1 | 4 | 0% | 0.19 | 20.0 |
| `src/renderer/src/components/workflow/TicketNotices.vue` | 88.0 | 1 | 5 | 0% | 0.16 | 20.0 |
| `scripts/licenses.mjs` | 88.3 | 0 | 0 | 0% | 0.39 | 20.0 |
| `src/renderer/src/components/SessionPicker.vue` | 88.3 | 1 | 6 | 0% | 0.13 | 20.0 |
| `src/renderer/src/components/StopButton.vue` | 88.5 | 1 | 4 | 0% | 0.17 | 20.0 |
| `src/renderer/src/components/StartSteps.vue` | 88.6 | 1 | 6 | 0% | 0.12 | 20.0 |
| `src/renderer/src/components/workflow/TicketImageView.vue` | 88.6 | 1 | 5 | 0% | 0.14 | 20.0 |
| `src/renderer/src/components/workflow/SunsetFeatureDialog.vue` | 89.2 | 1 | 5 | 0% | 0.12 | 20.0 |
| `src/renderer/src/preview/renderer.ts` | 89.4 | 3 | 3 | 0% | 0.17 | 20.0 |
| `src/renderer/src/components/workflow/BoardNewMenu.vue` | 91.4 | 1 | 2 | 0% | 0.14 | 20.0 |
| `scripts/scratch-migration/move.mjs` | 92.9 | 0 | 0 | 0% | 0.34 | 20.0 |
| `src/renderer/src/file-icon.ts` | 95.5 | 1 | 0 | 0% | 0.15 | 20.0 |
| `src/renderer/src/components/MarkdownView.vue` | 99.7 | 3 | 0 | 0% | 0.01 | 20.0 |
| `src/renderer/src/canvas/flow.ts` | 82.1 | 4 | 3 | 17% | 0.30 | 17.6 |
| `src/main/sessions/session-list.ts` | 83.2 | 3 | 6 | 0% | 0.30 | 17.6 |
| `src/shared/workflow/session-start.test.ts` | 83.8 | 0 | 6 | 0% | 0.28 | 17.6 |
| `src/main/explorer/file-list.ts` | 87.5 | 2 | 2 | 0% | 0.27 | 17.6 |
| `src/main/adapters/claude-data/transcript-lines.ts` | 87.7 | 4 | 0 | 0% | 0.41 | 17.6 |
| `src/main/explorer/preview.ts` | 89.0 | 6 | 2 | 0% | 0.22 | 17.6 |
| `src/shared/workflow/prompt.ts` | 89.4 | 14 | 3 | 0% | 0.17 | 17.6 |
| `tests/lint/feste-texte.test.ts` | 90.4 | 0 | 0 | 0% | 0.32 | 17.6 |
| `src/renderer/src/fuzzy.ts` | 91.6 | 4 | 0 | 0% | 0.28 | 17.6 |
| `src/renderer/src/canvas/text-edit.ts` | 91.9 | 3 | 0 | 0% | 0.27 | 17.6 |
| `src/main/git/branch.ts` | 92.5 | 3 | 0 | 0% | 0.25 | 17.6 |
| `src/main/workflow/images.ts` | 82.6 | 2 | 6 | 0% | 0.39 | 16.9 |
| `src/main/stop-from-window.ts` | 82.7 | 2 | 7 | 0% | 0.30 | 15.8 |
| `src/main/explorer/delete.ts` | 87.3 | 2 | 3 | 0% | 0.24 | 15.8 |
| `src/shared/screen-settle.ts` | 84.3 | 3 | 0 | 50% | 0.19 | 13.8 |
| `src/shared/workflow/templates.ts` | 85.0 | 19 | 4 | 10% | 0.22 | 13.8 |
| `src/main/adapters/claude-data/jobs.ts` | 85.8 | 2 | 1 | 0% | 0.38 | 13.8 |
| `src/main/explorer/preview-watch.test.ts` | 86.7 | 0 | 4 | 0% | 0.23 | 13.8 |
| `src/shared/canvas/geometry.ts` | 87.3 | 4 | 1 | 0% | 0.33 | 13.8 |
| `src/main/adapters/platform/win32-launch.ts` | 92.5 | 5 | 0 | 0% | 0.25 | 13.8 |
| `src/main/json-file.ts` | 92.8 | 9 | 0 | 0% | 0.24 | 13.8 |
| `tests/skipped-reporter.ts` | 96.4 | 0 | 0 | 0% | 0.26 | 13.8 |
| `src/main/sessions/continuations.ts` | 89.7 | 2 | 1 | 0% | 0.25 | 12.5 |
| `src/renderer/src/mention.ts` | 92.5 | 5 | 0 | 0% | 0.25 | 12.5 |
| `tests/e2e/sprache/gemerkt.e2e.mjs` | 83.4 | 0 | 1 | 0% | 0.59 | 12.0 |
| `src/renderer/src/components/workflow/StartQuestionDialog.vue` | 84.1 | 1 | 6 | 0% | 0.27 | 12.0 |
| `src/renderer/src/components/workflow/TicketBrief.vue` | 84.7 | 1 | 6 | 0% | 0.25 | 12.0 |
| `src/renderer/src/components/ResumeButton.vue` | 87.6 | 2 | 4 | 0% | 0.33 | 12.0 |
| `src/renderer/src/components/EndedList.vue` | 87.9 | 1 | 12 | 0% | 0.06 | 12.0 |
| `scripts/record-cold-start.mjs` | 88.3 | 0 | 0 | 0% | 0.39 | 12.0 |
| `src/renderer/src/components/canvas/CanvasEdge.vue` | 88.3 | 1 | 6 | 0% | 0.13 | 12.0 |
| `scripts/diagnose-terminal-colors.mjs` | 88.5 | 0 | 1 | 0% | 0.29 | 12.0 |
| `src/renderer/src/components/EdgeDropZones.vue` | 90.3 | 1 | 4 | 0% | 0.11 | 12.0 |
| `src/renderer/src/search/search.worker.ts` | 92.5 | 1 | 2 | 0% | 0.13 | 12.0 |
| `scripts/quality.mjs` | 96.3 | 0 | 0 | 0% | 0.15 | 12.0 |
| `src/main/setup/plan.ts` | 83.5 | 3 | 2 | 20% | 0.27 | 11.4 |
| `src/renderer/src/announcer.ts` | 86.5 | 3 | 2 | 0% | 0.38 | 11.4 |
| `src/main/explorer/open-entry.ts` | 78.5 | 3 | 4 | 50% | 0.17 | 10.4 |
| `src/main/new-session.ts` | 78.7 | 4 | 12 | 25% | 0.20 | 10.4 |
| `src/main/windows.ts` | 80.9 | 19 | 17 | 0% | 0.25 | 10.4 |
| `src/main/ipc/routes/sessions.ts` | 81.4 | 1 | 19 | 0% | 0.22 | 10.4 |
| `src/shared/workflow/board.ts` | 81.9 | 19 | 3 | 6% | 0.38 | 10.4 |
| `src/renderer/src/stores/sessions.ts` | 82.2 | 8 | 4 | 0% | 0.38 | 10.4 |
| `src/main/adapters/platform/win32.ts` | 82.3 | 3 | 6 | 0% | 0.33 | 10.4 |
| `src/renderer/src/start-steps.ts` | 82.4 | 13 | 4 | 8% | 0.32 | 10.4 |
| `src/main/attention-window.ts` | 82.6 | 1 | 6 | 0% | 0.32 | 10.4 |
| `src/main/explorer/canvas-watch.test.ts` | 83.2 | 0 | 5 | 0% | 0.32 | 10.4 |
| `src/main/quit.ts` | 83.3 | 1 | 9 | 0% | 0.25 | 10.4 |
| `src/main/adapters/platform/unix.ts` | 85.8 | 3 | 4 | 0% | 0.26 | 10.4 |
| `src/main/git/branch-watch.ts` | 87.3 | 2 | 4 | 0% | 0.21 | 10.4 |
| `src/renderer/src/components/workflow/template-form.ts` | 87.3 | 2 | 1 | 6% | 0.29 | 10.4 |
| `src/shared/workflow/paths.ts` | 88.6 | 10 | 0 | 0% | 0.43 | 10.4 |
| `src/main/git/branch-watch.test.ts` | 89.9 | 0 | 2 | 0% | 0.19 | 10.4 |
| `src/renderer/src/canvas/text-edit.test.ts` | 91.5 | 0 | 1 | 0% | 0.19 | 10.4 |
| `src/renderer/src/terminal-sizing.ts` | 92.1 | 2 | 1 | 0% | 0.17 | 10.4 |
| `src/renderer/src/components/workflow/dialog-keys.ts` | 92.7 | 2 | 0 | 0% | 0.31 | 10.4 |
| `src/main/app/quit-drain.ts` | 94.1 | 2 | 0 | 0% | 0.26 | 10.4 |
| `tests/e2e/fake-claude-prompt.cjs` | 95.2 | 1 | 0 | 0% | 0.19 | 10.4 |
| `src/main/app-page.ts` | 95.8 | 2 | 0 | 0% | 0.27 | 10.4 |
| `src/main/adapters/platform/darwin-runtime.ts` | 94.9 | 6 | 0 | 0% | 0.17 | 10.3 |
| `src/shared/workflow/images.ts` | 85.8 | 4 | 1 | 0% | 0.38 | 9.3 |
| `src/renderer/src/components/workflow/BoardRules.ts` | 86.9 | 2 | 2 | 0% | 0.29 | 9.3 |
| `src/renderer/src/format.ts` | 89.1 | 5 | 1 | 0% | 0.27 | 9.3 |
| `src/renderer/src/readable-error.ts` | 89.7 | 15 | 2 | 0% | 0.26 | 9.3 |
| `src/shared/failure.ts` | 93.1 | 19 | 0 | 0% | 0.23 | 9.3 |
| `src/main/workflow/preferences.ts` | 84.7 | 1 | 5 | 0% | 0.27 | 8.2 |
| `src/main/clipboard-paste.ts` | 86.9 | 3 | 2 | 0% | 0.29 | 8.2 |
| `src/renderer/src/workflow-notices.ts` | 88.0 | 5 | 0 | 0% | 0.40 | 8.2 |
| `src/main/explorer/entries.ts` | 88.4 | 16 | 2 | 0% | 0.24 | 8.2 |
| `src/main/window-state.ts` | 93.4 | 3 | 0 | 0% | 0.22 | 8.2 |
| `src/main/ipc/routes/setup.ts` | 81.7 | 1 | 14 | 0% | 0.25 | 7.5 |
| `src/renderer/src/components/workflow/config-form.ts` | 82.1 | 5 | 2 | 0% | 0.45 | 7.5 |
| `src/shared/workflow/builtin-templates.test.ts` | 82.6 | 0 | 5 | 0% | 0.34 | 7.5 |
| `src/main/logger.ts` | 83.6 | 38 | 2 | 30% | 0.20 | 7.5 |
| `src/main/menu-template.test.ts` | 83.6 | 0 | 2 | 0% | 0.40 | 7.5 |
| `src/renderer/src/new-session-options.test.ts` | 83.7 | 0 | 3 | 0% | 0.39 | 7.5 |
| `src/main/ipc/router.test.ts` | 84.8 | 0 | 7 | 0% | 0.23 | 7.5 |
| `src/shared/canvas/serialize.test.ts` | 85.2 | 0 | 4 | 0% | 0.28 | 7.5 |
| `src/shared/i18n/i18n.test.ts` | 85.2 | 0 | 3 | 0% | 0.31 | 7.5 |
| `src/renderer/src/raster-tiles.ts` | 85.4 | 3 | 2 | 0% | 0.34 | 7.5 |
| `src/main/workflow/workflow.test.ts` | 85.9 | 0 | 10 | 0% | 0.15 | 7.5 |
| `src/main/adapters/platform/linux.ts` | 86.1 | 2 | 3 | 0% | 0.28 | 7.5 |
| `src/main/adapters/claude-cli/index.ts` | 87.0 | 11 | 3 | 0% | 0.25 | 7.5 |
| `src/main/setup/setup.test.ts` | 87.7 | 0 | 5 | 0% | 0.17 | 7.5 |
| `src/renderer/src/stores/terminals.test.ts` | 87.7 | 0 | 5 | 0% | 0.17 | 7.5 |
| `src/main/ipc/router.ts` | 88.5 | 3 | 4 | 0% | 0.17 | 7.5 |
| `tests/lint/gestaltung.test.ts` | 90.1 | 0 | 0 | 0% | 0.33 | 7.5 |
| `src/shared/i18n/en/setup.ts` | 90.2 | 1 | 2 | 0% | 0.18 | 7.5 |
| `src/main/adapters/claude-data/subagents.test.ts` | 90.6 | 0 | 1 | 0% | 0.22 | 7.5 |
| `src/main/ipc/window-scope.ts` | 91.2 | 34 | 1 | 0% | 0.20 | 7.5 |
| `src/shared/session-title.ts` | 91.2 | 3 | 1 | 0% | 0.37 | 7.5 |
| `src/shared/i18n/de/setup.ts` | 91.5 | 1 | 1 | 0% | 0.19 | 7.5 |
| `src/renderer/src/file-drag.ts` | 91.9 | 6 | 0 | 0% | 0.27 | 7.5 |
| `src/renderer/src/search/file-index.ts` | 92.7 | 4 | 1 | 0% | 0.15 | 7.5 |
| `src/main/window-title.ts` | 96.4 | 3 | 0 | 0% | 0.16 | 7.5 |
| `src/main/claude-check.ts` | 85.0 | 1 | 6 | 0% | 0.24 | 7.2 |
| `src/renderer/src/canvas/style.ts` | 88.2 | 4 | 1 | 0% | 0.32 | 7.2 |
| `src/shared/session.ts` | 92.0 | 57 | 2 | 0% | 0.12 | 7.2 |
| `src/main/explorer/context-menu.ts` | 81.3 | 1 | 8 | 0% | 0.33 | 4.1 |
| `src/main/terminals.ts` | 82.5 | 18 | 12 | 0% | 0.24 | 6.1 |
| `src/renderer/src/preview/run-job.ts` | 89.3 | 2 | 4 | 0% | 0.22 | 6.1 |
| `src/main/window-notice.ts` | 89.7 | 4 | 3 | 0% | 0.36 | 6.1 |
| `src/renderer/src/report-error.ts` | 90.0 | 11 | 1 | 0% | 0.24 | 6.1 |
| `src/main/menu-template.ts` | 90.3 | 2 | 4 | 0% | 0.11 | 6.1 |
| `src/main/external-url.ts` | 96.4 | 2 | 0 | 0% | 0.38 | 6.1 |
| `src/main/ipc/routes/new-session.ts` | 81.8 | 1 | 16 | 0% | 0.23 | 4.9 |
| `src/renderer/src/now.ts` | 88.2 | 3 | 0 | 50% | 0.17 | 6.0 |
| `src/renderer/src/components/workflow/WorkflowView.vue` | 88.6 | 1 | 10 | 0% | 0.06 | 6.0 |
| `src/renderer/src/components/workflow/ConfigSourceLine.vue` | 89.7 | 1 | 4 | 0% | 0.13 | 6.0 |
| `src/renderer/src/components/workflow/TemplateSplitButton.vue` | 90.1 | 6 | 6 | 0% | 0.07 | 6.0 |
| `src/renderer/src/canvas/context.ts` | 91.5 | 4 | 3 | 0% | 0.11 | 6.0 |
| `src/renderer/src/components/SplitSessionButton.vue` | 91.8 | 2 | 3 | 0% | 0.09 | 6.0 |
| `src/renderer/src/components/canvas/CanvasToolbar.vue` | 93.5 | 1 | 2 | 0% | 0.07 | 6.0 |
| `src/renderer/src/components/StopQuestionDialog.vue` | 93.6 | 1 | 3 | 0% | 0.03 | 6.0 |
| `tests/e2e/sprache/englisch.e2e.mjs` | 93.6 | 0 | 1 | 0% | 0.40 | 6.0 |
| `src/renderer/src/components/workflow/ConfigColorPicker.vue` | 93.8 | 1 | 2 | 0% | 0.06 | 6.0 |
| `src/renderer/src/components/TakeOverHint.vue` | 94.4 | 1 | 2 | 0% | 0.04 | 6.0 |
| `src/renderer/src/components/LinkQuestionDialog.vue` | 94.7 | 1 | 2 | 0% | 0.03 | 6.0 |
| `src/renderer/src/components/FileGlyph.vue` | 96.0 | 3 | 1 | 0% | 0.06 | 6.0 |
| `tests/fake-claude/install.mjs` | 96.1 | 1 | 1 | 0% | 0.04 | 6.0 |
| `src/main/app/compose.ts` | 82.1 | 4 | 35 | 0% | 0.12 | 2.9 |
| `src/shared/contract/workflow.ts` | 82.5 | 6 | 5 | 50% | 0.01 | 2.9 |
| `src/main/ipc/routes/app.ts` | 82.6 | 1 | 12 | 0% | 0.27 | 2.9 |
| `src/main/terminals.test.ts` | 82.6 | 0 | 5 | 0% | 0.34 | 2.9 |
| `src/main/ipc/routes/clipboard.test.ts` | 82.7 | 0 | 5 | 0% | 0.36 | 2.9 |
| `src/main/ipc/routes/terminal.test.ts` | 83.1 | 0 | 12 | 0% | 0.22 | 4.9 |
| `src/main/setup/session-templates.ts` | 83.8 | 2 | 6 | 0% | 0.38 | 4.9 |
| `src/main/recent-environments.ts` | 84.2 | 2 | 2 | 0% | 0.38 | 4.9 |
| `src/main/adapters/claude-data/index.ts` | 84.3 | 4 | 8 | 0% | 0.23 | 1.2 |
| `src/main/start-terminal.ts` | 85.2 | 2 | 8 | 0% | 0.20 | 5.1 |
| `src/preload/contract.ts` | 91.2 | 2 | 1 | 0% | 0.28 | 5.1 |
| `src/shared/workflow/builtin-templates.ts` | 91.3 | 6 | 5 | 0% | 0.05 | 5.1 |
| `src/main/sessions/subagent-status.ts` | 92.6 | 2 | 2 | 0% | 0.36 | 5.1 |
| `src/renderer/src/message-markdown.ts` | 94.2 | 2 | 1 | 0% | 0.24 | 5.1 |
| `src/main/adapters/claude-data/host-app.ts` | 94.3 | 1 | 1 | 0% | 0.12 | 5.1 |
| `src/renderer/src/terminal-links.ts` | 94.6 | 2 | 0 | 0% | 0.23 | 5.1 |
| `src/shared/host.ts` | 97.0 | 10 | 0 | 0% | 0.33 | 5.1 |
| `src/main/new-session.test.ts` | 84.7 | 0 | 5 | 0% | 0.27 | 2.9 |
| `src/renderer/src/status.ts` | 85.2 | 15 | 4 | 0% | 0.28 | 4.1 |
| `src/main/workflow/templates.test.ts` | 85.9 | 0 | 5 | 0% | 0.23 | 4.9 |
| `src/main/diagnostics.ts` | 86.1 | 2 | 4 | 0% | 0.25 | 4.9 |
| `src/main/terminal-timings.ts` | 87.2 | 2 | 2 | 0% | 0.28 | 4.9 |
| `src/shared/i18n/de/workflow.ts` | 87.3 | 1 | 3 | 0% | 0.24 | 4.9 |
| `src/main/rename/rename.test.ts` | 87.9 | 0 | 4 | 0% | 0.19 | 4.9 |
| `src/main/adapters/platform/win32-command.ts` | 88.1 | 1 | 2 | 0% | 0.25 | 4.9 |
| `src/renderer/src/new-session-options.ts` | 88.1 | 3 | 2 | 0% | 0.25 | 4.9 |
| `src/shared/i18n/en/workflow.ts` | 88.1 | 1 | 2 | 0% | 0.25 | 4.9 |
| `src/main/explorer/save.test.ts` | 88.2 | 0 | 4 | 0% | 0.18 | 4.9 |
| `src/main/setup/plan.test.ts` | 88.2 | 0 | 3 | 0% | 0.21 | 4.9 |
| `src/main/sessions/activity.test.ts` | 88.7 | 0 | 2 | 0% | 0.23 | 4.9 |
| `src/shared/workflow/templates.test.ts` | 88.7 | 0 | 2 | 0% | 0.23 | 4.9 |
| `src/main/adapters/claude-data/watch-folder.ts` | 88.8 | 3 | 1 | 0% | 0.28 | 4.9 |
| `tests/fake-claude/claude.test.ts` | 89.1 | 0 | 3 | 0% | 0.18 | 4.9 |
| `src/shared/canvas/merge.test.ts` | 89.3 | 0 | 2 | 0% | 0.21 | 4.9 |
| `src/main/explorer/preview.test.ts` | 89.4 | 0 | 3 | 0% | 0.17 | 4.9 |
| `tests/e2e/terminal-fixture.cjs` | 90.1 | 1 | 0 | 0% | 0.33 | 4.9 |
| `src/renderer/src/preview/auto-saver.test.ts` | 90.6 | 0 | 1 | 0% | 0.22 | 4.9 |
| `src/renderer/src/terminal-look.test.ts` | 90.7 | 0 | 1 | 0% | 0.26 | 4.9 |
| `src/main/explorer/file-list.test.ts` | 90.8 | 0 | 2 | 0% | 0.16 | 4.9 |
| `src/shared/i18n/en/environment.ts` | 90.8 | 1 | 2 | 0% | 0.16 | 4.9 |
| `src/main/json-file.test.ts` | 90.9 | 0 | 1 | 0% | 0.21 | 4.9 |
| `src/renderer/src/start-steps.test.ts` | 90.9 | 0 | 1 | 0% | 0.21 | 4.9 |
| `src/main/explorer/entries.test.ts` | 91.1 | 0 | 2 | 0% | 0.15 | 4.9 |
| `src/main/git/branch.test.ts` | 91.2 | 0 | 1 | 0% | 0.20 | 4.9 |
| `src/renderer/src/preview/frontmatter.test.ts` | 91.4 | 0 | 2 | 0% | 0.14 | 4.9 |
| `src/shared/i18n/de/environment.ts` | 93.0 | 2 | 1 | 0% | 0.14 | 4.9 |
| `src/shared/screen-settle.test.ts` | 93.0 | 0 | 1 | 0% | 0.14 | 4.9 |
| `src/shared/recent-cache.test.ts` | 93.7 | 0 | 1 | 0% | 0.21 | 4.9 |
| `src/renderer/src/preview/highlight.ts` | 94.3 | 3 | 0 | 0% | 0.19 | 4.9 |
| `src/main/page-health.ts` | 94.7 | 2 | 0 | 0% | 0.20 | 4.9 |
| `tests/lint/grenzen.test.ts` | 95.2 | 0 | 0 | 0% | 0.16 | 4.9 |
| `src/main/rate-limit.ts` | 95.7 | 4 | 0 | 0% | 0.15 | 4.9 |
| `src/renderer/src/preview/auto-saver.ts` | 95.7 | 2 | 0 | 0% | 0.18 | 4.9 |
| `tests/e2e/fake-claude-bg.cjs` | 98.3 | 1 | 0 | 0% | 0.10 | 4.9 |
| `src/main/resume.test.ts` | 85.3 | 0 | 5 | 0% | 0.25 | 2.9 |
| `src/main/stop.test.ts` | 85.5 | 0 | 8 | 0% | 0.19 | 1.2 |
| `src/main/explorer/file-search.ts` | 85.6 | 1 | 7 | 0% | 0.22 | 2.9 |
| `src/shared/explorer-delete.ts` | 86.0 | 5 | 0 | 22% | 0.32 | 3.0 |
| `src/renderer/src/stores/workflow.test.ts` | 86.1 | 0 | 8 | 0% | 0.17 | 2.9 |
| `src/main/ipc/routes/clipboard.ts` | 86.3 | 2 | 6 | 0% | 0.38 | 2.9 |
| `src/shared/contract/values.test.ts` | 86.3 | 0 | 7 | 0% | 0.19 | 1.2 |
| `src/renderer/src/stores/deleting.test.ts` | 86.4 | 0 | 4 | 0% | 0.24 | 1.2 |
| `src/main/ipc/routes/preview.ts` | 86.5 | 1 | 11 | 0% | 0.22 | 2.9 |
| `src/main/windows-pty.test.ts` | 86.5 | 0 | 5 | 0% | 0.21 | 2.9 |
| `src/main/windows-pty-process.ts` | 86.6 | 2 | 2 | 0% | 0.30 | 2.9 |
| `src/main/adapters/platform/darwin.ts` | 86.6 | 2 | 3 | 33% | 0.07 | 1.2 |
| `src/main/workflow/pending-links.ts` | 86.9 | 1 | 1 | 25% | 0.26 | 4.1 |
| `src/main/ipc/routes/explorer.ts` | 86.9 | 1 | 10 | 0% | 0.19 | 2.9 |
| `src/main/ipc/routes/canvas.ts` | 87.0 | 1 | 8 | 0% | 0.27 | 2.9 |
| `src/shared/workflow/board.test.ts` | 87.1 | 0 | 6 | 0% | 0.17 | 2.9 |
| `src/renderer/src/components/workflow/config-form.test.ts` | 87.5 | 0 | 2 | 0% | 0.27 | 2.9 |
| `src/main/language.ts` | 87.6 | 5 | 4 | 0% | 0.20 | 2.9 |
| `src/main/folders.ts` | 88.5 | 16 | 1 | 0% | 0.29 | 4.1 |
| `src/main/auto-save.ts` | 88.7 | 2 | 4 | 0% | 0.18 | 4.1 |
| `src/main/leave.ts` | 89.6 | 3 | 2 | 0% | 0.25 | 4.1 |
| `src/main/adapters/platform/index.ts` | 91.2 | 2 | 4 | 0% | 0.21 | 4.1 |
| `src/renderer/src/split-view.ts` | 92.2 | 10 | 0 | 0% | 0.26 | 4.1 |
| `src/main/ipc/sender.ts` | 93.2 | 16 | 2 | 0% | 0.22 | 4.1 |
| `src/renderer/src/terminal-look.ts` | 94.5 | 6 | 1 | 0% | 0.09 | 4.1 |
| `src/shared/timing.ts` | 94.5 | 21 | 0 | 0% | 0.20 | 4.1 |
| `src/renderer/src/preview/line-count.ts` | 94.6 | 3 | 0 | 0% | 0.29 | 4.1 |
| `src/renderer/src/insert-target.ts` | 94.8 | 2 | 1 | 0% | 0.17 | 4.1 |
| `src/main/about.ts` | 94.9 | 2 | 1 | 0% | 0.44 | 4.1 |
| `src/renderer/src/preview/language.ts` | 95.2 | 3 | 0 | 0% | 0.16 | 4.1 |
| `src/renderer/src/attach-outcome.ts` | 97.6 | 2 | 0 | 0% | 0.25 | 4.1 |
| `src/renderer/src/canvas/colors.ts` | 97.6 | 6 | 0 | 0% | 0.24 | 4.1 |
| `tests/file-symlink.ts` | 97.6 | 6 | 0 | 0% | 0.31 | 4.1 |
| `src/main/start-terminal.test.ts` | 87.7 | 0 | 5 | 0% | 0.17 | 2.9 |
| `src/main/new-session-choices.ts` | 87.9 | 2 | 3 | 0% | 0.22 | 3.0 |
| `src/renderer/src/components/workflow/BoardRules.test.ts` | 87.9 | 0 | 3 | 0% | 0.26 | 1.2 |
| `src/renderer/src/format.test.ts` | 87.9 | 0 | 3 | 0% | 0.22 | 1.2 |
| `src/main/stop-question.ts` | 88.0 | 4 | 4 | 0% | 0.20 | 3.0 |
| `src/shared/i18n/index.ts` | 88.2 | 31 | 2 | 10% | 0.18 | 3.0 |
| `src/main/adapters/platform/linux.test.ts` | 88.2 | 0 | 3 | 0% | 0.21 | 2.9 |
| `src/main/explorer/canvas-file.test.ts` | 88.2 | 0 | 4 | 0% | 0.18 | 2.9 |
| `src/renderer/src/canvas/flow.test.ts` | 88.5 | 0 | 3 | 0% | 0.20 | 1.2 |
| `tests/fake-claude/claude.cjs` | 88.6 | 2 | 0 | 0% | 0.38 | 2.9 |
| `src/main/attention.test.ts` | 88.7 | 0 | 2 | 0% | 0.23 | 1.2 |
| `src/main/sessions/read-model.test.ts` | 88.8 | 0 | 3 | 0% | 0.19 | 1.2 |
| `src/main/adapters/platform/win32.test.ts` | 89.1 | 0 | 3 | 0% | 0.18 | 2.9 |
| `src/main/clipboard-paste.test.ts` | 89.1 | 0 | 1 | 0% | 0.27 | 2.9 |
| `src/shared/i18n/en/dialogs.ts` | 89.1 | 1 | 1 | 0% | 0.27 | 2.9 |
| `src/main/ipc/routes/window.ts` | 89.2 | 8 | 6 | 0% | 0.24 | 3.0 |
| `src/main/explorer/entry-menu.test.ts` | 89.3 | 0 | 2 | 0% | 0.21 | 2.9 |
| `src/main/windows-pty-host.test.ts` | 89.3 | 0 | 2 | 0% | 0.21 | 2.9 |
| `src/main/ipc/routes/environments.ts` | 89.3 | 1 | 5 | 0% | 0.21 | 1.2 |
| `src/main/language.test.ts` | 89.3 | 0 | 2 | 0% | 0.21 | 1.2 |
| `src/renderer/src/raster-tiles.test.ts` | 89.4 | 0 | 3 | 0% | 0.17 | 1.2 |
| `src/renderer/src/readable-error.test.ts` | 89.4 | 0 | 3 | 0% | 0.17 | 1.2 |
| `src/main/window-state-store.ts` | 89.5 | 1 | 3 | 0% | 0.21 | 2.9 |
| `src/renderer/src/App.vue` | 89.5 | 1 | 10 | 0% | 0.03 | 2.0 |
| `src/renderer/src/components/ArchiveList.vue` | 89.5 | 1 | 10 | 0% | 0.03 | 0.0 |
| `src/renderer/src/status.test.ts` | 89.7 | 0 | 3 | 0% | 0.16 | 2.9 |
| `src/shared/explorer-delete.test.ts` | 89.7 | 0 | 1 | 0% | 0.25 | 1.2 |
| `src/main/ipc/routes/search.ts` | 89.8 | 1 | 6 | 0% | 0.22 | 2.9 |
| `src/main/adapters/platform/darwin.test.ts` | 89.9 | 0 | 2 | 0% | 0.19 | 2.9 |
| `src/shared/i18n/en/failures.ts` | 89.9 | 1 | 2 | 0% | 0.19 | 2.9 |
| `src/shared/canvas/geometry.test.ts` | 89.9 | 0 | 2 | 0% | 0.19 | 1.2 |
| `src/renderer/src/components/canvas/CanvasMarkers.vue` | 89.9 | 1 | 2 | 0% | 0.19 | 0.0 |
| `src/main/explorer/open-entry.test.ts` | 90.0 | 0 | 1 | 0% | 0.28 | 2.9 |
| `src/main/ipc/routes/window.test.ts` | 90.0 | 0 | 4 | 0% | 0.30 | 2.9 |
| `src/renderer/src/attach-queue.test.ts` | 90.0 | 0 | 1 | 0% | 0.24 | 2.9 |
| `src/main/stop-question.test.ts` | 90.0 | 0 | 3 | 0% | 0.15 | 1.2 |
| `src/renderer/src/preview/render.test.ts` | 90.0 | 0 | 3 | 0% | 0.15 | 1.2 |
| `src/preload/index.ts` | 90.1 | 1 | 8 | 0% | 0.04 | 1.2 |
| `src/main/window-guards.test.ts` | 90.2 | 0 | 2 | 0% | 0.18 | 2.9 |
| `src/renderer/src/i18n.ts` | 90.2 | 76 | 2 | 0% | 0.19 | 2.0 |
| `src/shared/contract/preview.test.ts` | 90.3 | 0 | 3 | 0% | 0.17 | 1.2 |
| `src/main/ipc/routes/git.ts` | 90.4 | 1 | 6 | 0% | 0.18 | 2.9 |
| `src/main/workflow/config-store.ts` | 90.4 | 4 | 5 | 0% | 0.13 | 2.0 |
| `src/main/rename/prompt-screen.test.ts` | 90.5 | 0 | 2 | 0% | 0.17 | 2.9 |
| `src/renderer/src/components/workflow/template-form.test.ts` | 90.5 | 0 | 2 | 0% | 0.17 | 2.9 |
| `src/renderer/src/main.ts` | 90.5 | 1 | 7 | 0% | 0.10 | 2.0 |
| `src/main/terminal-timings.test.ts` | 90.5 | 0 | 2 | 0% | 0.17 | 1.2 |
| `src/renderer/src/insert-target.test.ts` | 90.5 | 0 | 2 | 0% | 0.17 | 1.2 |
| `src/renderer/src/split-view.test.ts` | 90.6 | 0 | 1 | 0% | 0.22 | 2.9 |
| `src/shared/i18n/en/start.ts` | 90.6 | 1 | 1 | 0% | 0.25 | 2.9 |
| `src/main/page-health.test.ts` | 90.6 | 0 | 1 | 0% | 0.22 | 1.2 |
| `src/renderer/src/workflow-notices.test.ts` | 90.6 | 0 | 1 | 0% | 0.23 | 1.2 |
| `src/shared/canvas/edit.test.ts` | 90.8 | 0 | 2 | 0% | 0.16 | 2.9 |
| `src/shared/setup/templates.ts` | 90.8 | 3 | 2 | 0% | 0.16 | 2.9 |
| `src/renderer/src/canvas/interaction.test.ts` | 90.8 | 0 | 2 | 0% | 0.16 | 1.2 |
| `src/main/session-menu.ts` | 90.9 | 1 | 3 | 0% | 0.21 | 3.0 |
| `src/main/adapters/claude-cli/claude-cli.test.ts` | 90.9 | 0 | 1 | 0% | 0.21 | 2.9 |
| `src/main/attention.ts` | 91.1 | 3 | 2 | 0% | 0.15 | 3.0 |
| `src/renderer/src/terminal-font.ts` | 92.0 | 5 | 2 | 0% | 0.18 | 3.0 |
| `src/main/explorer/entry-menu.ts` | 94.1 | 2 | 2 | 0% | 0.05 | 3.0 |
| `src/main/window-guards.ts` | 94.2 | 2 | 1 | 0% | 0.16 | 3.0 |
| `src/renderer/src/reconnect.ts` | 95.4 | 2 | 1 | 0% | 0.16 | 3.0 |
| `src/renderer/src/preview/diagram.ts` | 97.0 | 1 | 0 | 0% | 0.14 | 3.0 |
| `src/main/sessions/continuations.test.ts` | 91.1 | 0 | 2 | 0% | 0.15 | 2.9 |
| `src/renderer/src/preview/edit-model.test.ts` | 91.1 | 0 | 2 | 0% | 0.15 | 2.9 |
| `src/main/adapters/claude-data/history.test.ts` | 91.1 | 0 | 2 | 0% | 0.15 | 1.2 |
| `src/renderer/src/terminal-keys.test.ts` | 91.2 | 0 | 1 | 0% | 0.20 | 2.9 |
| `src/renderer/src/components/RenameButton.vue` | 91.2 | 3 | 4 | 0% | 0.08 | 2.0 |
| `src/renderer/src/fuzzy.test.ts` | 91.3 | 0 | 1 | 0% | 0.20 | 1.2 |
| `src/renderer/src/reconnect.test.ts` | 91.4 | 0 | 2 | 0% | 0.25 | 2.9 |
| `src/main/logger.test.ts` | 91.5 | 0 | 1 | 0% | 0.19 | 2.9 |
| `src/preload/by-session.test.ts` | 91.5 | 0 | 1 | 0% | 0.19 | 2.9 |
| `src/preload/contract.test.ts` | 91.7 | 0 | 2 | 0% | 0.13 | 2.9 |
| `src/renderer/src/file-drag.test.ts` | 91.8 | 0 | 1 | 0% | 0.18 | 2.9 |
| `src/shared/i18n/en/files.ts` | 91.8 | 1 | 1 | 0% | 0.18 | 2.9 |
| `src/renderer/src/report-error.test.ts` | 91.9 | 0 | 1 | 0% | 0.19 | 2.9 |
| `src/renderer/src/mention.test.ts` | 92.1 | 0 | 1 | 0% | 0.17 | 2.9 |
| `src/shared/i18n/de/failures.ts` | 92.1 | 2 | 1 | 0% | 0.17 | 2.9 |
| `src/main/adapters/claude-data/settings.test.ts` | 92.4 | 0 | 1 | 0% | 0.16 | 2.9 |
| `src/main/explorer/delete.test.ts` | 92.4 | 0 | 1 | 0% | 0.16 | 2.9 |
| `src/renderer/src/terminal-sizing.test.ts` | 92.4 | 0 | 1 | 0% | 0.16 | 2.9 |
| `src/main/adapters/claude-data/jsonl-reader.test.ts` | 92.7 | 0 | 1 | 0% | 0.15 | 2.9 |
| `src/shared/i18n/de/dialogs.ts` | 92.8 | 2 | 0 | 0% | 0.24 | 2.9 |
| `src/shared/contract/explorer.test.ts` | 92.9 | 0 | 1 | 0% | 0.23 | 2.9 |
| `src/main/adapters/platform/win32-launch.test.ts` | 93.0 | 0 | 1 | 0% | 0.14 | 2.9 |
| `src/main/diagnostics-prune.test.ts` | 93.0 | 0 | 1 | 0% | 0.22 | 2.9 |
| `src/main/window-state.test.ts` | 93.0 | 0 | 1 | 0% | 0.17 | 2.9 |
| `src/preload/leave.test.ts` | 93.0 | 0 | 1 | 0% | 0.17 | 2.9 |
| `src/renderer/src/terminal-links.test.ts` | 93.1 | 0 | 1 | 0% | 0.24 | 2.9 |
| `src/shared/i18n/de/start.ts` | 93.4 | 2 | 0 | 0% | 0.22 | 2.9 |
| `src/renderer/src/window-notices.ts` | 93.6 | 4 | 1 | 0% | 0.24 | 2.9 |
| `src/renderer/src/canvas/colors.test.ts` | 93.7 | 0 | 1 | 0% | 0.19 | 2.9 |
| `src/shared/i18n/en/sessionDialogs.ts` | 93.9 | 1 | 1 | 0% | 0.11 | 2.9 |
| `src/shared/i18n/en/status.ts` | 94.3 | 1 | 1 | 0% | 0.10 | 2.9 |
| `src/shared/i18n/de/files.ts` | 94.9 | 3 | 0 | 0% | 0.17 | 2.9 |
| `src/preload/by-session.ts` | 95.2 | 2 | 0 | 0% | 0.22 | 2.9 |
| `src/shared/menu-keys.ts` | 95.4 | 5 | 1 | 0% | 0.06 | 2.9 |
| `src/preload/leave.ts` | 95.8 | 2 | 0 | 0% | 0.21 | 2.9 |
| `src/shared/recent-cache.ts` | 95.8 | 2 | 0 | 0% | 0.20 | 2.9 |
| `src/main/permissions.test.ts` | 96.0 | 0 | 1 | 0% | 0.18 | 2.9 |
| `src/main/diagnostics-prune.ts` | 96.4 | 2 | 0 | 0% | 0.30 | 2.9 |
| `src/shared/i18n/de/status.ts` | 96.7 | 2 | 0 | 0% | 0.11 | 2.9 |
| `src/shared/i18n/de/sessionDialogs.ts` | 97.3 | 2 | 0 | 0% | 0.09 | 2.9 |
| `src/renderer/src/clipboard-paste.ts` | 98.2 | 2 | 0 | 0% | 0.38 | 2.9 |
| `tests/lint/session-namen.test.ts` | 98.7 | 0 | 0 | 0% | 0.11 | 2.9 |
| `src/renderer/src/announcer.test.ts` | 91.4 | 0 | 3 | 0% | 0.12 | 1.2 |
| `src/main/app/quit-drain.test.ts` | 91.5 | 0 | 1 | 0% | 0.19 | 1.2 |
| `src/renderer/src/grid-navigation.test.ts` | 91.5 | 0 | 1 | 0% | 0.19 | 1.2 |
| `src/renderer/src/terminal-font.test.ts` | 91.8 | 0 | 1 | 0% | 0.22 | 1.2 |
| `src/renderer/src/shortcuts.ts` | 92.0 | 6 | 2 | 0% | 0.26 | 2.0 |
| `src/main/new-session-choices.test.ts` | 92.1 | 0 | 1 | 0% | 0.17 | 1.2 |
| `src/renderer/src/message-markdown.test.ts` | 92.1 | 0 | 2 | 0% | 0.16 | 1.2 |
| `src/renderer/src/components/StartupHint.vue` | 92.4 | 1 | 3 | 0% | 0.07 | 2.0 |
| `src/main/recent-environments.test.ts` | 92.7 | 0 | 1 | 0% | 0.15 | 1.2 |
| `src/renderer/src/search/file-index.test.ts` | 92.7 | 0 | 1 | 0% | 0.15 | 1.2 |
| `src/renderer/src/components/workflow/dialog-keys.test.ts` | 92.9 | 0 | 1 | 0% | 0.18 | 1.2 |
| `src/shared/session-name.test.ts` | 92.9 | 0 | 1 | 0% | 0.16 | 1.2 |
| `src/main/ipc/window-scope.test.ts` | 93.0 | 0 | 1 | 0% | 0.14 | 1.2 |
| `src/main/app/host-parts.ts` | 93.0 | 2 | 4 | 0% | 0.10 | 1.0 |
| `src/main/session-history.test.ts` | 93.1 | 0 | 1 | 0% | 0.33 | 1.2 |
| `src/main/sessions/session-list.test.ts` | 93.1 | 0 | 1 | 0% | 0.15 | 1.2 |
| `src/shared/workflow/images.test.ts` | 93.1 | 0 | 2 | 0% | 0.13 | 1.2 |
| `src/main/adapters/platform/index.test.ts` | 93.2 | 0 | 2 | 0% | 0.25 | 1.2 |
| `src/main/app/pty-spawner.test.ts` | 93.2 | 0 | 2 | 0% | 0.25 | 1.2 |
| `src/main/session-history.ts` | 93.3 | 2 | 3 | 0% | 0.08 | 2.0 |
| `src/renderer/src/components/SubagentList.vue` | 93.3 | 2 | 3 | 0% | 0.04 | 0.0 |
| `src/main/adapters/platform/darwin-runtime.test.ts` | 93.6 | 0 | 1 | 0% | 0.16 | 1.2 |
| `src/renderer/src/preview/line-count.test.ts` | 93.6 | 0 | 1 | 0% | 0.16 | 1.2 |
| `src/shared/workflow/markdown.test.ts` | 93.6 | 0 | 1 | 0% | 0.12 | 1.2 |
| `src/main/adapters/claude-data/transcripts.test.ts` | 93.8 | 0 | 2 | 0% | 0.15 | 1.2 |
| `src/renderer/src/components/ErrorDetails.vue` | 93.9 | 6 | 2 | 0% | 0.07 | 0.0 |
| `src/main/app/pty-spawner.ts` | 94.4 | 2 | 2 | 0% | 0.18 | 2.0 |
| `src/renderer/src/components/AskDialog.vue` | 94.8 | 1 | 1 | 0% | 0.08 | 2.0 |
| `src/renderer/src/preview/render.worker.ts` | 95.0 | 1 | 2 | 0% | 0.14 | 2.0 |
| `src/renderer/src/components/workflow/ConfigDiscardConfirm.vue` | 96.7 | 2 | 1 | 0% | 0.03 | 2.0 |
| `src/renderer/src/performance.ts` | 98.2 | 3 | 0 | 0% | 0.30 | 2.0 |
| `src/main/windows-pty-da1.ts` | 98.7 | 3 | 0 | 0% | 0.10 | 2.0 |
| `src/main/message-box.ts` | 98.8 | 6 | 0 | 0% | 0.17 | 2.0 |
| `src/shared/canvas/fixture.testutil.ts` | 98.8 | 2 | 0 | 0% | 0.40 | 2.0 |
| `src/shared/terminal.ts` | 99.1 | 21 | 0 | 0% | 0.03 | 2.0 |
| `src/shared/explorer.ts` | 99.4 | 28 | 0 | 0% | 0.02 | 2.0 |
| `src/renderer/src/preview/run-job.test.ts` | 94.1 | 0 | 1 | 0% | 0.13 | 1.2 |
| `src/main/external-url.test.ts` | 94.2 | 0 | 1 | 0% | 0.18 | 1.2 |
| `src/main/window-title.test.ts` | 94.2 | 0 | 1 | 0% | 0.22 | 1.2 |
| `src/shared/contract/terminal.test.ts` | 94.2 | 0 | 1 | 0% | 0.20 | 1.2 |
| `src/shared/menu-keys.test.ts` | 94.2 | 0 | 1 | 0% | 0.17 | 1.2 |
| `src/shared/contract/sessions.test.ts` | 94.3 | 0 | 1 | 0% | 0.17 | 1.2 |
| `src/main/index.ts` | 94.4 | 0 | 2 | 0% | 0.17 | 0.0 |
| `scripts/check-win-package.mjs` | 94.6 | 0 | 0 | 0% | 0.31 | 0.0 |
| `src/main/about.test.ts` | 94.8 | 0 | 1 | 0% | 0.24 | 1.2 |
| `src/shared/host.test.ts` | 94.8 | 0 | 1 | 0% | 0.21 | 1.2 |
| `src/main/app-page.test.ts` | 94.9 | 0 | 1 | 0% | 0.12 | 1.2 |
| `src/main/sessions/subagent-status.test.ts` | 94.9 | 0 | 1 | 0% | 0.17 | 1.2 |
| `src/renderer/src/canvas/style.test.ts` | 94.9 | 0 | 1 | 0% | 0.14 | 1.2 |
| `src/shared/contract/new-session.test.ts` | 94.9 | 0 | 1 | 0% | 0.15 | 1.2 |
| `src/shared/session-title.test.ts` | 94.9 | 0 | 1 | 0% | 0.17 | 1.2 |
| `src/main/ipc/routes/dispose-all.ts` | 95.4 | 13 | 1 | 0% | 0.43 | 1.2 |
| `src/main/rate-limit.test.ts` | 95.4 | 0 | 1 | 0% | 0.16 | 1.2 |
| `src/main/windows-pty-conpty.test.ts` | 95.4 | 0 | 1 | 0% | 0.16 | 1.2 |
| `src/main/windows-pty-da1.test.ts` | 95.4 | 0 | 1 | 0% | 0.17 | 1.2 |
| `src/shared/contract/clipboard.test.ts` | 95.4 | 0 | 1 | 0% | 0.20 | 1.2 |
| `src/shared/contract/search.test.ts` | 95.4 | 0 | 1 | 0% | 0.20 | 1.2 |
| `src/shared/failure.test.ts` | 95.4 | 0 | 1 | 0% | 0.19 | 1.2 |
| `src/shared/i18n/current.ts` | 95.4 | 32 | 1 | 0% | 0.12 | 1.0 |
| `src/main/adapters/claude-data/jobs.test.ts` | 95.5 | 0 | 1 | 0% | 0.10 | 1.2 |
| `src/renderer/src/shortcuts.test.ts` | 95.5 | 0 | 1 | 0% | 0.14 | 1.2 |
| `src/renderer/src/clipboard-paste.test.ts` | 96.0 | 0 | 1 | 0% | 0.20 | 1.2 |
| `src/renderer/src/attach-outcome.test.ts` | 96.1 | 0 | 1 | 0% | 0.13 | 1.2 |
| `tests/e2e/playwright.config.mjs` | 96.3 | 1 | 0 | 0% | 0.17 | 0.0 |
| `src/renderer/src/session-names.test.ts` | 96.6 | 0 | 1 | 0% | 0.11 | 1.2 |
| `src/renderer/src/window-notices.test.ts` | 96.7 | 0 | 1 | 0% | 0.05 | 1.2 |
| `src/main/explorer/write-guard.ts` | 97.6 | 6 | 0 | 0% | 0.18 | 1.2 |
| `src/main/ipc/publish.ts` | 96.6 | 25 | 1 | 0% | 0.09 | 1.0 |
| `src/shared/contract/define.ts` | 98.8 | 22 | 0 | 0% | 0.04 | 1.0 |
| `src/main/permissions.ts` | 99.4 | 2 | 0 | 0% | 0.09 | 1.0 |
| `src/main/windows-pty-conpty.ts` | 99.4 | 2 | 0 | 0% | 0.08 | 1.0 |
| `src/shared/session-name.ts` | 99.4 | 4 | 0 | 0% | 0.06 | 1.0 |
| `scripts/fix-node-pty.mjs` | 98.2 | 0 | 0 | 0% | 0.25 | 0.0 |
| `tests/e2e/profile.ts` | 98.2 | 2 | 0 | 0% | 0.27 | 0.0 |
| `scripts/install-app.mjs` | 98.8 | 0 | 0 | 0% | 0.10 | 0.0 |

**Average maintainability index:** 89.4/100

### Hotspots (227 files, since 6 months)

| File | Score | Commits | Churn | Density | Fan-in | Trend |
|:-----|:------|:--------|:------|:--------|:-------|:------|
| `tests/e2e/minimap.e2e.mjs` | 35.6 | 128 | 12450 | 0.21 | 0 | accelerating |
| `src/renderer/src/stores/terminals.ts` | 23.5 | 56 | 1953 | 0.32 | 32 | accelerating |
| `src/renderer/src/components/EnvironmentView.vue` | 15.4 | 62 | 2474 | 0.19 | 1 | accelerating |
| `src/renderer/src/components/TerminalPane.vue` | 14.4 | 44 | 1110 | 0.25 | 1 | accelerating |
| `src/main/index.ts` | 11.0 | 50 | 1236 | 0.17 | 0 | stable |
| `src/renderer/src/stores/workflow.ts` | 8.8 | 21 | 1750 | 0.31 | 23 | cooling |
| `src/shared/i18n/de/workflow.ts` | 7.8 | 24 | 1006 | 0.24 | 1 | cooling |
| `src/shared/i18n/en/workflow.ts` | 7.7 | 23 | 950 | 0.25 | 1 | cooling |
| `src/renderer/src/components/canvas/CanvasView.vue` | 7.6 | 15 | 1157 | 0.38 | 1 | cooling |
| `src/renderer/src/components/FileExplorer.vue` | 7.2 | 22 | 1142 | 0.25 | 1 | accelerating |
| `src/main/menu.ts` | 6.9 | 19 | 381 | 0.28 | 1 | accelerating |
| `src/main/explorer/context-menu.ts` | 6.9 | 16 | 207 | 0.33 | 1 | accelerating |
| `src/main/sessions/index.ts` | 6.8 | 23 | 468 | 0.23 | 4 | stable |
| `tests/lint/feste-texte.test.ts` | 6.8 | 16 | 306 | 0.32 | 0 | accelerating |
| `src/main/terminals.ts` | 6.6 | 21 | 588 | 0.24 | 18 | accelerating |
| `src/renderer/src/components/SessionHeader.vue` | 6.2 | 24 | 742 | 0.20 | 2 | stable |
| `src/main/windows.ts` | 6.2 | 19 | 265 | 0.25 | 19 | accelerating |
| `src/renderer/src/components/SessionTile.vue` | 6.1 | 29 | 1003 | 0.16 | 1 | accelerating |
| `src/main/sessions/activity.ts` | 5.8 | 18 | 591 | 0.25 | 9 | stable |
| `src/main/sessions/session-list.ts` | 5.4 | 14 | 399 | 0.30 | 3 | stable |
| `src/renderer/src/components/FilePreview.vue` | 5.2 | 20 | 3227 | 0.20 | 1 | accelerating |
| `src/renderer/src/status.ts` | 5.1 | 14 | 219 | 0.28 | 15 | stable |
| `src/renderer/src/components/workflow/NewTicketDialog.vue` | 5.0 | 11 | 346 | 0.34 | 1 | cooling |
| `src/shared/i18n/en/dialogs.ts` | 5.0 | 14 | 100 | 0.27 | 1 | cooling |
| `src/renderer/src/components/ReadingView.vue` | 4.9 | 15 | 689 | 0.25 | 1 | stable |
| `src/main/new-session.test.ts` | 4.9 | 14 | 543 | 0.27 | 0 | accelerating |
| `src/main/workflow/write.ts` | 4.7 | 10 | 817 | 0.35 | 5 | cooling |
| `src/main/new-session.ts` | 4.7 | 18 | 895 | 0.20 | 4 | accelerating |
| `src/main/ipc/routes/workflow.ts` | 4.6 | 11 | 302 | 0.31 | 1 | cooling |
| `src/shared/workflow/markdown.ts` | 4.6 | 10 | 808 | 0.34 | 11 | cooling |
| `src/renderer/src/stores/sessions.ts` | 4.4 | 9 | 105 | 0.38 | 8 | stable |
| `src/main/menu-template.test.ts` | 4.3 | 8 | 217 | 0.40 | 0 | cooling |
| `src/shared/workflow/board.ts` | 4.1 | 8 | 427 | 0.38 | 19 | cooling |
| `src/shared/i18n/de/dialogs.ts` | 4.1 | 13 | 105 | 0.24 | 2 | cooling |
| `src/main/terminals.test.ts` | 4.0 | 9 | 309 | 0.34 | 0 | stable |
| `tests/e2e/terminal-fixture.cjs` | 3.9 | 9 | 106 | 0.33 | 1 | accelerating |
| `tests/e2e/run.mjs` | 3.5 | 9 | 235 | 0.30 | 0 | accelerating |
| `src/renderer/src/components/workflow/WorkflowBoard.vue` | 3.4 | 17 | 2412 | 0.15 | 1 | cooling |
| `src/main/resume.ts` | 3.4 | 11 | 343 | 0.24 | 5 | accelerating |
| `src/renderer/src/components/NewSessionDialog.vue` | 3.2 | 17 | 1086 | 0.14 | 1 | accelerating |
| `src/main/ipc/routes/terminal.ts` | 3.2 | 10 | 198 | 0.24 | 3 | cooling |
| `src/main/windows-pty-process.ts` | 3.2 | 8 | 197 | 0.30 | 2 | accelerating |
| `src/shared/workflow/board.test.ts` | 3.2 | 14 | 562 | 0.17 | 0 | cooling |
| `src/shared/workflow/config.ts` | 3.1 | 5 | 224 | 0.46 | 16 | cooling |
| `src/main/stop-from-window.ts` | 3.1 | 8 | 144 | 0.30 | 2 | accelerating |
| `src/shared/session.ts` | 3.1 | 20 | 251 | 0.12 | 57 | cooling |
| `src/renderer/src/start-steps.ts` | 3.0 | 7 | 377 | 0.32 | 13 | cooling |
| `src/main/windows-pty.ts` | 2.7 | 9 | 394 | 0.23 | 2 | stable |
| `src/main/explorer/preview-watch.ts` | 2.7 | 9 | 163 | 0.23 | 3 | accelerating |
| `src/renderer/src/components/workflow/TicketDetails.vue` | 2.6 | 10 | 2474 | 0.19 | 1 | cooling |
| `src/renderer/src/components/FileSearch.vue` | 2.6 | 10 | 644 | 0.20 | 3 | stable |
| `src/main/adapters/platform/win32.ts` | 2.6 | 6 | 413 | 0.33 | 3 | stable |
| `src/main/quit.ts` | 2.6 | 8 | 201 | 0.25 | 1 | accelerating |
| `src/main/workflow/workflow.test.ts` | 2.6 | 13 | 660 | 0.15 | 0 | cooling |
| `src/main/stop.ts` | 2.5 | 9 | 212 | 0.21 | 8 | accelerating |
| `src/shared/workflow/prompt.ts` | 2.5 | 11 | 421 | 0.17 | 14 | cooling |
| `src/main/recent-environments.ts` | 2.5 | 5 | 113 | 0.38 | 2 | stable |
| `src/shared/i18n/en/environment.ts` | 2.5 | 12 | 197 | 0.16 | 1 | cooling |
| `src/renderer/src/components/SessionSwitcher.vue` | 2.4 | 10 | 670 | 0.18 | 1 | cooling |
| `src/main/setup/setup.ts` | 2.4 | 6 | 393 | 0.30 | 3 | cooling |
| `tests/e2e/sprache/gemerkt.e2e.mjs` | 2.4 | 3 | 90 | 0.59 | 0 | accelerating |
| `src/renderer/src/components/workflow/NewFeatureDialog.vue` | 2.3 | 7 | 277 | 0.24 | 1 | stable |
| `src/renderer/src/preview/markdown.ts` | 2.3 | 5 | 481 | 0.35 | 3 | accelerating |
| `src/main/diagnostics.ts` | 2.3 | 7 | 172 | 0.25 | 2 | cooling |
| `src/main/claude-check.ts` | 2.2 | 7 | 155 | 0.24 | 1 | accelerating |
| `src/preload/index.ts` | 2.2 | 43 | 369 | 0.04 | 1 | stable |
| `src/shared/i18n/en/files.ts` | 2.2 | 9 | 232 | 0.18 | 1 | cooling |
| `src/renderer/src/components/workflow/WorkflowConfigDialog.vue` | 2.1 | 9 | 1665 | 0.17 | 1 | cooling |
| `tests/fakes/platform.ts` | 2.1 | 5 | 138 | 0.32 | 1 | cooling |
| `src/main/workflow/watch.ts` | 2.1 | 6 | 221 | 0.26 | 1 | cooling |
| `src/shared/canvas/parse.test.ts` | 2.1 | 3 | 74 | 0.54 | 0 | accelerating |
| `src/renderer/src/components/StartPage.vue` | 2.1 | 18 | 1201 | 0.09 | 1 | accelerating |
| `src/renderer/src/components/RenameDialog.vue` | 2.1 | 10 | 346 | 0.16 | 1 | accelerating |
| `src/main/ipc/routes/new-session.ts` | 2.1 | 7 | 167 | 0.23 | 1 | cooling |
| `src/main/ipc/routes/app.ts` | 2.1 | 6 | 56 | 0.27 | 1 | stable |
| `src/main/workflow/read.ts` | 2.0 | 4 | 158 | 0.38 | 7 | cooling |
| `src/main/open-environment.ts` | 2.0 | 8 | 234 | 0.19 | 3 | accelerating |
| `src/renderer/src/canvas/flow.ts` | 2.0 | 5 | 139 | 0.30 | 4 | cooling |
| `src/main/adapters/claude-cli/index.ts` | 2.0 | 6 | 214 | 0.25 | 11 | cooling |
| `src/shared/i18n/de/environment.ts` | 2.0 | 11 | 191 | 0.14 | 2 | cooling |
| `src/main/stop.test.ts` | 2.0 | 8 | 193 | 0.19 | 0 | cooling |
| `src/main/ipc/routes/clipboard.ts` | 2.0 | 4 | 37 | 0.38 | 2 | accelerating |
| `src/shared/i18n/en/start.ts` | 2.0 | 6 | 75 | 0.25 | 1 | cooling |
| `src/renderer/src/canvas/document.ts` | 1.9 | 4 | 527 | 0.36 | 3 | stable |
| `src/renderer/src/components/workflow/TicketState.vue` | 1.9 | 8 | 472 | 0.18 | 1 | cooling |
| `src/renderer/src/components/setup/SetupDialog.vue` | 1.8 | 5 | 415 | 0.26 | 1 | stable |
| `tests/e2e/real/start.e2e.mjs` | 1.8 | 4 | 210 | 0.34 | 0 | cooling |
| `src/main/windows-pty-host.ts` | 1.8 | 7 | 294 | 0.19 | 3 | cooling |
| `src/main/explorer/watch.ts` | 1.8 | 7 | 224 | 0.20 | 1 | accelerating |
| `src/main/setup/setup.test.ts` | 1.8 | 8 | 325 | 0.17 | 0 | cooling |
| `src/renderer/src/stores/terminals.test.ts` | 1.8 | 8 | 450 | 0.17 | 0 | cooling |
| `src/shared/i18n/en/failures.ts` | 1.8 | 7 | 184 | 0.19 | 1 | cooling |
| `src/shared/i18n/de/files.ts` | 1.8 | 8 | 234 | 0.17 | 3 | cooling |
| `tests/e2e/profile.ts` | 1.8 | 5 | 22 | 0.27 | 2 | accelerating |
| `src/renderer/src/components/SessionPicker.vue` | 1.7 | 10 | 397 | 0.13 | 1 | cooling |
| `src/renderer/src/components/ResumeButton.vue` | 1.7 | 4 | 35 | 0.33 | 2 | accelerating |
| `src/main/explorer/canvas-watch.test.ts` | 1.7 | 4 | 207 | 0.32 | 0 | cooling |
| `src/shared/workflow/paths.ts` | 1.7 | 3 | 45 | 0.43 | 10 | cooling |
| `src/main/explorer/file-search.ts` | 1.7 | 6 | 69 | 0.22 | 1 | accelerating |
| `src/main/windows-pty-host.test.ts` | 1.7 | 6 | 350 | 0.21 | 0 | cooling |
| `src/shared/i18n/de/start.ts` | 1.7 | 6 | 73 | 0.22 | 2 | cooling |
| `src/renderer/src/canvas/document.test.ts` | 1.6 | 5 | 573 | 0.24 | 0 | cooling |
| `src/renderer/src/components/workflow/EditFeatureDialog.vue` | 1.5 | 4 | 214 | 0.27 | 1 | stable |
| `src/main/workflow/repo-config.ts` | 1.5 | 4 | 162 | 0.27 | 3 | stable |
| `src/renderer/src/canvas/interaction.ts` | 1.5 | 3 | 191 | 0.39 | 3 | accelerating |
| `src/renderer/src/components/FolderSearch.vue` | 1.5 | 6 | 298 | 0.19 | 1 | accelerating |
| `src/main/sessions/activity.test.ts` | 1.5 | 5 | 240 | 0.23 | 0 | stable |
| `tests/lint/grenzen.test.ts` | 1.5 | 7 | 166 | 0.16 | 0 | cooling |
| `src/main/ipc/routes/explorer.ts` | 1.5 | 6 | 46 | 0.19 | 1 | stable |
| `src/shared/workflow/markdown.test.ts` | 1.5 | 9 | 433 | 0.12 | 0 | cooling |
| `src/renderer/src/stores/explorer.ts` | 1.4 | 5 | 145 | 0.22 | 3 | stable |
| `src/renderer/src/components/canvas/CanvasNode.vue` | 1.4 | 6 | 542 | 0.17 | 1 | cooling |
| `scripts/smoke-win-package.mjs` | 1.4 | 3 | 171 | 0.34 | 0 | cooling |
| `src/main/ipc/routes/setup.ts` | 1.4 | 4 | 124 | 0.25 | 1 | cooling |
| `src/renderer/src/file-drag.ts` | 1.4 | 4 | 100 | 0.27 | 6 | accelerating |
| `src/main/app/compose.ts` | 1.4 | 9 | 252 | 0.12 | 4 | cooling |
| `src/main/windows-pty.test.ts` | 1.4 | 5 | 244 | 0.21 | 0 | cooling |
| `src/renderer/src/split-view.ts` | 1.4 | 4 | 130 | 0.26 | 10 | stable |
| `src/main/adapters/platform/win32.test.ts` | 1.4 | 6 | 261 | 0.18 | 0 | cooling |
| `src/renderer/src/terminal-keys.ts` | 1.3 | 4 | 150 | 0.25 | 2 | cooling |
| `src/shared/screen-settle.ts` | 1.3 | 5 | 186 | 0.19 | 3 | cooling |
| `src/renderer/src/mention.ts` | 1.3 | 4 | 94 | 0.25 | 5 | cooling |
| `src/main/explorer/open-entry.ts` | 1.3 | 6 | 139 | 0.17 | 3 | accelerating |
| `src/main/attention-window.ts` | 1.3 | 3 | 66 | 0.32 | 1 | cooling |
| `src/main/explorer/entries.ts` | 1.3 | 4 | 91 | 0.24 | 16 | accelerating |
| `src/main/logger.ts` | 1.3 | 5 | 139 | 0.20 | 38 | cooling |
| `src/shared/i18n/de/setup.ts` | 1.3 | 5 | 79 | 0.19 | 1 | stable |
| `src/main/start-terminal.ts` | 1.3 | 5 | 163 | 0.20 | 2 | cooling |
| `src/renderer/src/new-session-options.ts` | 1.3 | 4 | 101 | 0.25 | 3 | cooling |
| `src/main/ipc/routes/window.ts` | 1.3 | 4 | 26 | 0.24 | 8 | stable |
| `src/shared/i18n/de/failures.ts` | 1.3 | 6 | 128 | 0.17 | 2 | cooling |
| `src/shared/workflow/templates.ts` | 1.2 | 4 | 291 | 0.22 | 19 | cooling |
| `src/main/explorer/preview-watch.test.ts` | 1.2 | 4 | 167 | 0.23 | 0 | stable |
| `scripts/diagnose-terminal-colors.mjs` | 1.2 | 3 | 170 | 0.29 | 0 | cooling |
| `src/main/ipc/routes/sessions.ts` | 1.2 | 4 | 98 | 0.22 | 1 | accelerating |
| `src/renderer/src/components/workflow/template-form.ts` | 1.2 | 3 | 364 | 0.29 | 2 | cooling |
| `src/shared/failure.ts` | 1.2 | 4 | 103 | 0.23 | 19 | cooling |
| `src/main/ipc/router.test.ts` | 1.2 | 4 | 181 | 0.23 | 0 | stable |
| `src/shared/i18n/en/setup.ts` | 1.2 | 5 | 84 | 0.18 | 1 | stable |
| `src/renderer/src/preview/run-job.ts` | 1.2 | 4 | 155 | 0.22 | 2 | accelerating |
| `src/main/menu-template.ts` | 1.2 | 8 | 336 | 0.11 | 2 | cooling |
| `src/main/ipc/routes/terminal.test.ts` | 1.2 | 4 | 267 | 0.22 | 0 | stable |
| `src/main/rename/rename.test.ts` | 1.2 | 5 | 374 | 0.19 | 0 | accelerating |
| `src/shared/contract/explorer.test.ts` | 1.2 | 4 | 34 | 0.23 | 0 | stable |
| `src/shared/i18n/en/sessionDialogs.ts` | 1.2 | 8 | 89 | 0.11 | 1 | stable |
| `src/renderer/src/components/workflow/TemplatePicker.vue` | 1.1 | 4 | 318 | 0.21 | 2 | stable |
| `src/renderer/src/components/StartSteps.vue` | 1.1 | 7 | 318 | 0.12 | 1 | stable |
| `src/shared/workflow/session-start.test.ts` | 1.1 | 3 | 150 | 0.28 | 0 | cooling |
| `src/main/explorer/file-list.ts` | 1.1 | 3 | 129 | 0.27 | 2 | accelerating |
| `src/main/setup/plan.ts` | 1.1 | 3 | 195 | 0.27 | 3 | cooling |
| `src/renderer/src/format.ts` | 1.1 | 3 | 59 | 0.27 | 5 | accelerating |
| `src/main/workflow/preferences.ts` | 1.1 | 3 | 83 | 0.27 | 1 | accelerating |
| `src/main/ipc/router.ts` | 1.1 | 5 | 131 | 0.17 | 3 | cooling |
| `src/main/terminal-timings.ts` | 1.1 | 3 | 90 | 0.28 | 2 | cooling |
| `src/renderer/src/canvas/flow.test.ts` | 1.1 | 4 | 149 | 0.20 | 0 | stable |
| `src/renderer/src/terminal-keys.test.ts` | 1.1 | 4 | 112 | 0.20 | 0 | cooling |
| `src/main/rename/rename.ts` | 1.0 | 4 | 254 | 0.20 | 4 | accelerating |
| `src/main/adapters/platform/win32-launch.ts` | 1.0 | 3 | 120 | 0.25 | 5 | accelerating |
| `src/main/resume.test.ts` | 1.0 | 3 | 283 | 0.25 | 0 | accelerating |
| `src/renderer/src/preview/render.test.ts` | 1.0 | 5 | 164 | 0.15 | 0 | accelerating |
| `src/renderer/src/shortcuts.ts` | 1.0 | 3 | 32 | 0.26 | 6 | cooling |
| `src/renderer/src/components/workflow/ConfigTemplatesTab.vue` | 0.9 | 3 | 1059 | 0.21 | 1 | cooling |
| `src/renderer/src/components/StopButton.vue` | 0.9 | 4 | 74 | 0.17 | 1 | cooling |
| `src/main/adapters/claude-data/index.ts` | 0.9 | 3 | 68 | 0.23 | 4 | cooling |
| `src/main/setup/plan.test.ts` | 0.9 | 3 | 161 | 0.21 | 0 | cooling |
| `src/main/explorer/preview.test.ts` | 0.9 | 4 | 168 | 0.17 | 0 | stable |
| `src/shared/screen-settle.test.ts` | 0.9 | 5 | 231 | 0.14 | 0 | cooling |
| `src/renderer/src/stores/workflow.test.ts` | 0.9 | 4 | 284 | 0.17 | 0 | accelerating |
| `src/main/ipc/sender.ts` | 0.9 | 3 | 17 | 0.22 | 16 | cooling |
| `src/renderer/src/components/workflow/template-form.test.ts` | 0.9 | 4 | 348 | 0.17 | 0 | stable |
| `src/renderer/src/split-view.test.ts` | 0.9 | 3 | 169 | 0.22 | 0 | cooling |
| `src/main/explorer/canvas-watch.ts` | 0.8 | 3 | 228 | 0.20 | 2 | cooling |
| `src/renderer/src/stores/editing.ts` | 0.8 | 3 | 218 | 0.19 | 7 | cooling |
| `src/renderer/src/components/EndedList.vue` | 0.8 | 10 | 271 | 0.06 | 1 | cooling |
| `src/renderer/src/components/SplitSessionButton.vue` | 0.8 | 7 | 104 | 0.09 | 2 | accelerating |
| `src/renderer/src/start-steps.test.ts` | 0.8 | 3 | 232 | 0.21 | 0 | accelerating |
| `src/main/language.ts` | 0.8 | 3 | 64 | 0.20 | 5 | cooling |
| `src/main/adapters/platform/index.ts` | 0.8 | 3 | 34 | 0.21 | 2 | cooling |
| `src/main/stop-question.ts` | 0.8 | 3 | 65 | 0.20 | 4 | cooling |
| `src/main/ipc/routes/environments.ts` | 0.8 | 3 | 39 | 0.21 | 1 | cooling |
| `src/main/adapters/claude-cli/claude-cli.test.ts` | 0.8 | 3 | 144 | 0.21 | 0 | accelerating |
| `src/main/logger.test.ts` | 0.8 | 3 | 162 | 0.19 | 0 | cooling |
| `src/shared/i18n/de/sessionDialogs.ts` | 0.8 | 7 | 105 | 0.09 | 2 | stable |
| `src/main/recent-environments.test.ts` | 0.8 | 4 | 172 | 0.15 | 0 | stable |
| `src/renderer/src/components/workflow/FeatureList.vue` | 0.7 | 5 | 959 | 0.10 | 1 | cooling |
| `src/renderer/src/components/StartTerminal.vue` | 0.7 | 3 | 109 | 0.19 | 1 | cooling |
| `src/renderer/src/components/EdgeDropZones.vue` | 0.7 | 5 | 134 | 0.11 | 1 | stable |
| `tests/fake-claude/claude.test.ts` | 0.7 | 3 | 67 | 0.18 | 0 | cooling |
| `src/renderer/src/terminal-look.ts` | 0.7 | 6 | 99 | 0.09 | 6 | accelerating |
| `src/main/start-terminal.test.ts` | 0.7 | 3 | 136 | 0.17 | 0 | cooling |
| `src/main/terminal-timings.test.ts` | 0.7 | 3 | 100 | 0.17 | 0 | cooling |
| `src/renderer/src/terminal-font.ts` | 0.7 | 3 | 44 | 0.18 | 5 | cooling |
| `src/renderer/src/file-drag.test.ts` | 0.7 | 3 | 123 | 0.18 | 0 | accelerating |
| `src/renderer/src/mention.test.ts` | 0.7 | 3 | 146 | 0.17 | 0 | cooling |
| `src/main/new-session-choices.test.ts` | 0.7 | 3 | 114 | 0.17 | 0 | cooling |
| `src/renderer/src/components/SplitDivider.vue` | 0.6 | 3 | 160 | 0.14 | 1 | cooling |
| `tests/e2e/fixtures.mjs` | 0.6 | 7 | 152 | 0.06 | 2 | stable |
| `src/renderer/src/file-icon.ts` | 0.6 | 3 | 165 | 0.15 | 1 | accelerating |
| `src/renderer/src/components/workflow/WorkflowView.vue` | 0.6 | 8 | 218 | 0.06 | 1 | cooling |
| `src/main/explorer/file-list.test.ts` | 0.6 | 3 | 155 | 0.16 | 0 | accelerating |
| `src/renderer/src/App.vue` | 0.6 | 16 | 314 | 0.03 | 1 | accelerating |
| `src/renderer/src/status.test.ts` | 0.6 | 3 | 80 | 0.16 | 0 | cooling |
| `src/renderer/src/main.ts` | 0.6 | 5 | 21 | 0.10 | 1 | stable |
| `src/renderer/src/canvas/interaction.test.ts` | 0.6 | 3 | 272 | 0.16 | 0 | accelerating |
| `src/renderer/src/components/workflow/SunsetFeatureDialog.vue` | 0.5 | 3 | 173 | 0.12 | 1 | accelerating |
| `src/renderer/src/components/canvas/CanvasEdge.vue` | 0.5 | 3 | 113 | 0.13 | 1 | cooling |
| `src/renderer/src/components/workflow/ConfigSourceLine.vue` | 0.5 | 3 | 222 | 0.13 | 1 | cooling |
| `src/main/workflow/config-store.ts` | 0.5 | 3 | 38 | 0.13 | 4 | cooling |
| `src/shared/i18n/en/status.ts` | 0.5 | 4 | 49 | 0.10 | 1 | cooling |
| `src/renderer/src/components/StartupHint.vue` | 0.5 | 5 | 172 | 0.07 | 1 | accelerating |
| `src/renderer/src/components/SubagentList.vue` | 0.5 | 9 | 164 | 0.04 | 2 | stable |
| `src/shared/i18n/current.ts` | 0.5 | 3 | 32 | 0.12 | 32 | cooling |
| `src/renderer/src/canvas/context.ts` | 0.4 | 3 | 46 | 0.11 | 4 | cooling |
| `src/main/adapters/platform/darwin.ts` | 0.4 | 4 | 600 | 0.07 | 2 | cooling |
| `src/renderer/src/components/ArchiveList.vue` | 0.4 | 11 | 267 | 0.03 | 1 | accelerating |
| `src/renderer/src/components/RenameButton.vue` | 0.4 | 4 | 65 | 0.08 | 3 | stable |
| `src/shared/i18n/de/status.ts` | 0.4 | 3 | 52 | 0.11 | 2 | cooling |
| `src/main/windows-pty-da1.ts` | 0.4 | 3 | 124 | 0.10 | 3 | cooling |
| `src/renderer/src/components/workflow/TemplateSplitButton.vue` | 0.3 | 3 | 135 | 0.07 | 6 | cooling |
| `src/renderer/src/components/TakeOverHint.vue` | 0.3 | 5 | 251 | 0.04 | 1 | accelerating |
| `src/shared/terminal.ts` | 0.3 | 8 | 67 | 0.03 | 21 | cooling |
| `src/renderer/src/components/workflow/WorkflowDialog.vue` | 0.2 | 3 | 253 | 0.05 | 10 | cooling |
| `src/renderer/src/components/StopQuestionDialog.vue` | 0.2 | 4 | 137 | 0.03 | 1 | stable |
| `src/shared/contract/workflow.ts` | 0.2 | 14 | 355 | 0.01 | 6 | cooling |
| `src/shared/menu-keys.ts` | 0.2 | 3 | 103 | 0.06 | 5 | accelerating |
| `src/renderer/src/components/MarkdownView.vue` | 0.1 | 7 | 1218 | 0.01 | 3 | accelerating |
| `src/shared/explorer.ts` | 0.1 | 5 | 95 | 0.02 | 28 | cooling |

*269 files excluded (< 3 commits)*

### Hidden Change Coupling (113 pairs, since 12 months)

| File A | File B | Degree | Shared | Commits A | Commits B | Strong |
|:-------|:-------|:-------|:-------|:----------|:----------|:-------|
| `src/shared/i18n/de/workflow.ts` | `src/shared/i18n/en/workflow.ts` | 100% | 21 | 21 | 21 | **strong** |
| `src/renderer/src/components/setup/SetupDialog.vue` | `src/shared/i18n/de/setup.ts` | 100% | 5 | 5 | 5 | **strong** |
| `src/renderer/src/components/setup/SetupDialog.vue` | `src/shared/i18n/en/setup.ts` | 100% | 5 | 5 | 5 | **strong** |
| `src/shared/i18n/de/setup.ts` | `src/shared/i18n/en/setup.ts` | 100% | 5 | 5 | 5 | **strong** |
| `src/main/index.ts` | `src/preload/index.ts` | 81% | 35 | 47 | 39 | **strong** |
| `src/main/windows-pty-host.test.ts` | `src/main/windows-pty-process.ts` | 77% | 5 | 5 | 8 | **strong** |
| `src/main/workflow/write.ts` | `src/shared/workflow/markdown.test.ts` | 77% | 5 | 7 | 6 | **strong** |
| `src/renderer/src/components/workflow/TicketDetails.vue` | `src/renderer/src/components/workflow/TicketState.vue` | 77% | 5 | 7 | 6 | **strong** |
| `src/renderer/src/stores/workflow.ts` | `src/shared/i18n/de/workflow.ts` | 72% | 14 | 18 | 21 | **strong** |
| `src/renderer/src/stores/workflow.ts` | `src/shared/i18n/en/workflow.ts` | 72% | 14 | 18 | 21 | **strong** |
| `src/main/workflow/workflow.test.ts` | `src/shared/workflow/markdown.ts` | 71% | 6 | 10 | 7 | **strong** |
| `src/shared/i18n/de/workflow.ts` | `src/shared/workflow/board.test.ts` | 69% | 11 | 21 | 11 | **strong** |
| `src/shared/i18n/en/workflow.ts` | `src/shared/workflow/board.test.ts` | 69% | 11 | 21 | 11 | **strong** |
| `src/renderer/src/stores/workflow.ts` | `src/shared/workflow/board.test.ts` | 69% | 10 | 18 | 11 | **strong** |
| `src/main/workflow/workflow.test.ts` | `src/shared/contract/workflow.ts` | 67% | 7 | 10 | 11 | **strong** |
| `src/shared/workflow/board.test.ts` | `src/shared/workflow/markdown.ts` | 67% | 6 | 11 | 7 | **strong** |
| `src/renderer/src/components/workflow/NewTicketDialog.vue` | `src/renderer/src/components/workflow/TicketDetails.vue` | 67% | 5 | 8 | 7 | **strong** |
| `src/shared/workflow/markdown.test.ts` | `src/shared/workflow/model.ts` | 67% | 5 | 6 | 9 | **strong** |
| `src/shared/contract/workflow.ts` | `src/shared/workflow/board.test.ts` | 64% | 7 | 11 | 11 | **strong** |
| `src/renderer/src/components/workflow/WorkflowBoard.vue` | `src/shared/i18n/de/workflow.ts` | 63% | 11 | 14 | 21 | **strong** |
| `src/renderer/src/components/workflow/WorkflowBoard.vue` | `src/shared/i18n/en/workflow.ts` | 63% | 11 | 14 | 21 | **strong** |
| `src/renderer/src/components/workflow/NewTicketDialog.vue` | `src/shared/workflow/board.test.ts` | 63% | 6 | 8 | 11 | **strong** |
| `src/main/workflow/workflow.test.ts` | `src/shared/workflow/markdown.test.ts` | 63% | 5 | 10 | 6 | **strong** |
| `src/main/ipc/routes/workflow.ts` | `src/renderer/src/stores/workflow.ts` | 62% | 8 | 8 | 18 | **strong** |
| `src/renderer/src/components/SessionHeader.vue` | `src/renderer/src/components/SessionTile.vue` | 59% | 12 | 19 | 22 | **strong** |
| `src/shared/workflow/board.test.ts` | `src/shared/workflow/markdown.test.ts` | 59% | 5 | 11 | 6 | **strong** |
| `src/shared/workflow/prompt.ts` | `tests/lint/feste-texte.test.ts` | 59% | 5 | 8 | 9 | **strong** |
| `src/main/workflow/workflow.test.ts` | `src/shared/i18n/de/workflow.ts` | 58% | 9 | 10 | 21 | **strong** |
| `src/main/workflow/workflow.test.ts` | `src/shared/i18n/en/workflow.ts` | 58% | 9 | 10 | 21 | **strong** |
| `src/main/workflow/workflow.test.ts` | `src/shared/workflow/board.test.ts` | 57% | 6 | 10 | 11 | **strong** |
| `src/main/workflow/write.ts` | `src/renderer/src/components/workflow/WorkflowBoard.vue` | 57% | 6 | 7 | 14 | **strong** |
| `src/renderer/src/components/workflow/WorkflowBoard.vue` | `src/shared/workflow/markdown.ts` | 57% | 6 | 14 | 7 | **strong** |
| `src/shared/contract/workflow.ts` | `src/shared/i18n/de/workflow.ts` | 56% | 9 | 11 | 21 | **strong** |
| `src/shared/contract/workflow.ts` | `src/shared/i18n/en/workflow.ts` | 56% | 9 | 11 | 21 | **strong** |
| `src/main/explorer/context-menu.ts` | `src/renderer/src/components/FileExplorer.vue` | 56% | 7 | 10 | 15 | **strong** |
| `src/renderer/src/components/workflow/WorkflowBoard.vue` | `src/shared/contract/workflow.ts` | 56% | 7 | 14 | 11 | **strong** |
| `src/renderer/src/components/workflow/WorkflowBoard.vue` | `src/shared/workflow/board.test.ts` | 56% | 7 | 14 | 11 | **strong** |
| `src/main/ipc/routes/workflow.ts` | `src/main/workflow/workflow.test.ts` | 56% | 5 | 8 | 10 | **strong** |
| `src/main/workflow/write.ts` | `src/shared/contract/workflow.ts` | 56% | 5 | 7 | 11 | **strong** |
| `src/main/workflow/write.ts` | `src/shared/workflow/board.test.ts` | 56% | 5 | 7 | 11 | **strong** |
| `src/renderer/src/components/workflow/TicketDetails.vue` | `src/shared/workflow/board.test.ts` | 56% | 5 | 7 | 11 | **strong** |
| `src/shared/contract/workflow.ts` | `src/shared/workflow/markdown.ts` | 56% | 5 | 11 | 7 | **strong** |
| `src/renderer/src/components/workflow/NewTicketDialog.vue` | `src/shared/i18n/de/workflow.ts` | 55% | 8 | 8 | 21 | **strong** |
| `src/renderer/src/components/workflow/NewTicketDialog.vue` | `src/shared/i18n/en/workflow.ts` | 55% | 8 | 8 | 21 | **strong** |
| `src/shared/i18n/de/workflow.ts` | `src/shared/workflow/prompt.ts` | 55% | 8 | 21 | 8 | **strong** |
| `src/shared/i18n/en/workflow.ts` | `src/shared/workflow/prompt.ts` | 55% | 8 | 21 | 8 | **strong** |
| `src/renderer/src/components/workflow/WorkflowBoard.vue` | `src/shared/workflow/prompt.ts` | 55% | 6 | 14 | 8 | **strong** |
| `src/main/index.ts` | `src/renderer/src/stores/terminals.ts` | 53% | 25 | 47 | 47 | **strong** |
| `src/shared/contract/workflow.ts` | `src/shared/workflow/prompt.ts` | 53% | 5 | 11 | 8 | **strong** |
| `src/preload/index.ts` | `src/renderer/src/stores/terminals.ts` | 51% | 22 | 39 | 47 | **strong** |
| `src/main/workflow/workflow.test.ts` | `src/renderer/src/stores/workflow.ts` | 50% | 7 | 10 | 18 | **strong** |
| `src/main/workflow/write.ts` | `src/shared/i18n/de/workflow.ts` | 50% | 7 | 7 | 21 | **strong** |
| `src/main/workflow/write.ts` | `src/shared/i18n/en/workflow.ts` | 50% | 7 | 7 | 21 | **strong** |
| `src/renderer/src/components/workflow/TicketDetails.vue` | `src/shared/i18n/de/workflow.ts` | 50% | 7 | 7 | 21 | **strong** |
| `src/renderer/src/components/workflow/TicketDetails.vue` | `src/shared/i18n/en/workflow.ts` | 50% | 7 | 7 | 21 | **strong** |
| `src/shared/i18n/de/workflow.ts` | `src/shared/workflow/markdown.ts` | 50% | 7 | 21 | 7 | **strong** |
| `src/shared/i18n/en/workflow.ts` | `src/shared/workflow/markdown.ts` | 50% | 7 | 21 | 7 | **strong** |
| `src/main/workflow/workflow.test.ts` | `src/renderer/src/components/workflow/WorkflowBoard.vue` | 50% | 6 | 10 | 14 | **strong** |
| `src/renderer/src/components/workflow/WorkflowBoard.vue` | `src/shared/workflow/markdown.test.ts` | 50% | 5 | 14 | 6 | **strong** |
| `src/shared/workflow/board.test.ts` | `tests/lint/feste-texte.test.ts` | 50% | 5 | 11 | 9 | **strong** |
| `src/main/index.ts` | `src/renderer/src/components/EnvironmentView.vue` | 48% | 24 | 47 | 52 |  |
| `src/preload/index.ts` | `src/renderer/src/components/EnvironmentView.vue` | 48% | 22 | 39 | 52 |  |
| `src/main/index.ts` | `src/main/sessions/index.ts` | 48% | 16 | 47 | 20 |  |
| `src/renderer/src/components/workflow/TicketDetails.vue` | `src/renderer/src/components/workflow/WorkflowBoard.vue` | 48% | 5 | 7 | 14 |  |
| `src/main/sessions/activity.ts` | `src/main/terminals.ts` | 45% | 7 | 14 | 17 |  |
| `src/main/ipc/routes/workflow.ts` | `src/renderer/src/components/workflow/WorkflowBoard.vue` | 45% | 5 | 8 | 14 |  |
| `src/renderer/src/components/workflow/NewTicketDialog.vue` | `src/renderer/src/components/workflow/WorkflowBoard.vue` | 45% | 5 | 8 | 14 |  |
| `src/renderer/src/components/workflow/TicketState.vue` | `src/shared/i18n/de/workflow.ts` | 44% | 6 | 6 | 21 |  |
| `src/renderer/src/components/workflow/TicketState.vue` | `src/shared/i18n/en/workflow.ts` | 44% | 6 | 6 | 21 |  |
| `src/renderer/src/components/workflow/WorkflowConfigDialog.vue` | `src/shared/i18n/de/workflow.ts` | 44% | 6 | 6 | 21 |  |
| `src/renderer/src/components/workflow/WorkflowConfigDialog.vue` | `src/shared/i18n/en/workflow.ts` | 44% | 6 | 6 | 21 |  |
| `src/shared/i18n/de/workflow.ts` | `src/shared/workflow/markdown.test.ts` | 44% | 6 | 21 | 6 |  |
| `src/shared/i18n/en/workflow.ts` | `src/shared/workflow/markdown.test.ts` | 44% | 6 | 21 | 6 |  |
| `src/main/sessions/index.ts` | `src/renderer/src/components/SessionTile.vue` | 43% | 9 | 20 | 22 |  |
| `src/main/explorer/preview-watch.ts` | `src/renderer/src/components/FilePreview.vue` | 43% | 5 | 8 | 15 |  |
| `src/preload/index.ts` | `src/shared/session.ts` | 41% | 12 | 39 | 19 |  |
| `src/main/ipc/routes/workflow.ts` | `src/shared/i18n/de/workflow.ts` | 41% | 6 | 8 | 21 |  |
| `src/main/ipc/routes/workflow.ts` | `src/shared/i18n/en/workflow.ts` | 41% | 6 | 8 | 21 |  |
| `src/renderer/src/components/SessionPicker.vue` | `src/renderer/src/components/SessionTile.vue` | 41% | 6 | 7 | 22 |  |
| `src/main/sessions/index.ts` | `src/renderer/src/components/ReadingView.vue` | 40% | 6 | 20 | 10 |  |
| `src/main/workflow/write.ts` | `src/renderer/src/stores/workflow.ts` | 40% | 5 | 7 | 18 |  |
| `src/renderer/src/stores/workflow.ts` | `src/shared/workflow/markdown.ts` | 40% | 5 | 18 | 7 |  |
| `src/main/index.ts` | `src/shared/session.ts` | 39% | 13 | 47 | 19 |  |
| `src/renderer/src/components/SessionTile.vue` | `src/renderer/src/components/TerminalPane.vue` | 38% | 11 | 22 | 36 |  |
| `src/renderer/src/components/SessionHeader.vue` | `src/renderer/src/components/SessionPicker.vue` | 38% | 5 | 19 | 7 |  |
| `src/renderer/src/components/workflow/NewFeatureDialog.vue` | `src/shared/i18n/de/workflow.ts` | 38% | 5 | 5 | 21 |  |
| `src/renderer/src/components/workflow/NewFeatureDialog.vue` | `src/shared/i18n/en/workflow.ts` | 38% | 5 | 5 | 21 |  |
| `src/shared/i18n/en/workflow.ts` | `src/shared/workflow/board.ts` | 38% | 5 | 21 | 5 |  |
| `src/shared/session.ts` | `src/shared/terminal.ts` | 38% | 5 | 19 | 7 |  |
| `src/renderer/src/components/EnvironmentView.vue` | `tests/e2e/minimap.e2e.mjs` | 37% | 31 | 52 | 116 |  |
| `src/main/sessions/index.ts` | `src/preload/index.ts` | 37% | 11 | 20 | 39 |  |
| `src/renderer/src/stores/workflow.ts` | `tests/lint/feste-texte.test.ts` | 37% | 5 | 18 | 9 |  |
| `src/renderer/src/components/TerminalPane.vue` | `tests/e2e/minimap.e2e.mjs` | 36% | 27 | 36 | 116 |  |
| `src/main/index.ts` | `src/main/menu.ts` | 36% | 11 | 47 | 14 |  |
| `src/main/index.ts` | `src/main/sessions/activity.ts` | 36% | 11 | 47 | 14 |  |
| `src/main/sessions/index.ts` | `src/renderer/src/components/SessionHeader.vue` | 36% | 7 | 20 | 19 |  |
| `src/main/new-session.test.ts` | `src/main/terminals.ts` | 36% | 5 | 11 | 17 |  |
| `src/renderer/src/components/SessionSwitcher.vue` | `src/renderer/src/components/SessionTile.vue` | 36% | 5 | 6 | 22 |  |
| `src/renderer/src/stores/terminals.ts` | `tests/e2e/minimap.e2e.mjs` | 34% | 28 | 47 | 116 |  |
| `src/main/index.ts` | `src/main/terminals.ts` | 34% | 11 | 47 | 17 |  |
| `src/main/sessions/index.ts` | `src/renderer/src/stores/terminals.ts` | 33% | 11 | 20 | 47 |  |
| `src/renderer/src/components/SessionHeader.vue` | `src/renderer/src/components/TerminalPane.vue` | 33% | 9 | 19 | 36 |  |
| `src/main/sessions/activity.ts` | `src/renderer/src/components/SessionTile.vue` | 33% | 6 | 14 | 22 |  |
| `src/main/new-session.test.ts` | `src/shared/session.ts` | 33% | 5 | 11 | 19 |  |
| `src/renderer/src/components/FileExplorer.vue` | `src/renderer/src/components/FilePreview.vue` | 33% | 5 | 15 | 15 |  |
| `src/shared/i18n/de/workflow.ts` | `tests/lint/feste-texte.test.ts` | 33% | 5 | 21 | 9 |  |
| `src/shared/i18n/en/workflow.ts` | `tests/lint/feste-texte.test.ts` | 33% | 5 | 21 | 9 |  |
| `src/main/index.ts` | `src/main/new-session.ts` | 32% | 10 | 47 | 15 |  |
| `src/main/new-session.ts` | `src/renderer/src/stores/terminals.ts` | 32% | 10 | 15 | 47 |  |
| `src/main/terminals.ts` | `src/preload/index.ts` | 32% | 9 | 17 | 39 |  |
| `src/main/sessions/index.ts` | `src/renderer/src/status.ts` | 31% | 5 | 20 | 12 |  |
| `src/main/menu.ts` | `src/preload/index.ts` | 30% | 8 | 14 | 39 |  |
| `src/main/sessions/activity.ts` | `src/renderer/src/components/SessionHeader.vue` | 30% | 5 | 14 | 19 |  |

*Files that change together in the commit history with no import between them.*

### Refactoring Targets (69)

| Efficiency | Category | Effort / Confidence | File | Recommendation |
|:-----------|:---------|:--------------------|:-----|:---------------|
| 16.4 | high impact | high / medium | `src/renderer/src/stores/workflow.ts` | Split high-impact file (1303 LOC), 23 dependents amplify every change |
| 16.2 | high impact | medium / medium | `src/main/workflow/read.ts` | Split high-impact file (145 LOC), 7 dependents amplify every change |
| 15.2 | high impact | high / medium | `src/renderer/src/stores/terminals.ts` | Split high-impact file (1422 LOC), 32 dependents amplify every change |
| 15.1 | high impact | medium / medium | `src/renderer/src/preview/markdown.ts` | Split high-impact file (120 LOC), 3 dependents amplify every change |
| 14.6 | high impact | medium / medium | `src/renderer/src/start-steps.ts` | Split high-impact file (296 LOC), 13 dependents amplify every change |
| 13.9 | high impact | medium / medium | `src/renderer/src/canvas/document.ts` | Split high-impact file (452 LOC), 3 dependents amplify every change |
| 12.2 | high impact | medium / medium | `src/renderer/src/stores/sessions.ts` | Split high-impact file (58 LOC), 8 dependents amplify every change |
| 12.0 | high impact | medium / medium | `src/shared/workflow/paths.ts` | Split high-impact file (44 LOC), 10 dependents amplify every change |
| 11.9 | high impact | high / medium | `src/shared/workflow/config.ts` | Split high-impact file (203 LOC), 16 dependents amplify every change |
| 11.3 | complexity | medium / high | `src/renderer/src/components/workflow/NewTicketDialog.vue` | Refactor <template> (cognitive: 30) in 205-LOC file to make it easier to read |
| 11.1 | complexity | medium / high | `src/main/explorer/canvas-file.ts` | Refactor saveCanvas (cognitive: 30) in 212-LOC file to make it easier to read |
| 11.0 | dead code | medium / high | `src/main/explorer/open-entry.ts` | Remove 2 unused exports to reduce surface area (50% dead) |
| 10.8 | hidden coupling | medium / medium | `src/main/ipc/routes/workflow.ts` | Changes with workflow.ts in 8 commits (62% coupling) without an import, make the dependency explicit or move the shared logic into one module |
| 10.5 | hidden coupling | medium / medium | `src/shared/contract/workflow.ts` | Changes with workflow.test.ts in 7 commits (67% coupling) without an import, make the dependency explicit or move the shared logic into one module |
| 10.4 | high impact | high / medium | `src/shared/workflow/board.ts` | Split high-impact file (356 LOC), 19 dependents amplify every change |
| 10.4 | high impact | medium / medium | `src/renderer/src/canvas/interaction.ts` | Split high-impact file (188 LOC), 3 dependents amplify every change |
| 10.3 | high impact | medium / medium | `src/renderer/src/components/workflow/config-form.ts` | Split high-impact file (51 LOC), 5 dependents amplify every change |
| 9.9 | high impact | high / medium | `src/main/workflow/write.ts` | Split high-impact file (650 LOC), 5 dependents amplify every change |
| 9.8 | high impact | medium / medium | `src/shared/canvas/serialize.ts` | Split high-impact file (42 LOC), 3 dependents amplify every change |
| 9.7 | hidden coupling | medium / medium | `src/main/explorer/context-menu.ts` | Changes with FileExplorer.vue in 7 commits (56% coupling) without an import, make the dependency explicit or move the shared logic into one module |
| 9.7 | high impact | medium / medium | `src/main/workflow/templates.ts` | Split high-impact file (339 LOC), 4 dependents amplify every change |
| 9.7 | high impact | medium / medium | `src/shared/explorer-delete.ts` | Split high-impact file (73 LOC), 5 dependents amplify every change |
| 9.7 | high impact | medium / medium | `src/renderer/src/stores/deleting.ts` | Split high-impact file (141 LOC), 3 dependents amplify every change |
| 9.6 | dead code | medium / high | `src/shared/screen-settle.ts` | Remove 3 unused exports to reduce surface area (50% dead) |
| 9.5 | hidden coupling | medium / medium | `src/renderer/src/components/SessionHeader.vue` | Changes with SessionTile.vue in 12 commits (59% coupling) without an import, make the dependency explicit or move the shared logic into one module |
| 9.5 | hidden coupling | low / medium | `src/main/index.ts` | Changes with index.ts in 35 commits (81% coupling) without an import, make the dependency explicit or move the shared logic into one module |
| 9.5 | hidden coupling | low / medium | `src/preload/index.ts` | Changes with index.ts in 35 commits (81% coupling) without an import, make the dependency explicit or move the shared logic into one module |
| 9.4 | high impact | medium / medium | `src/main/adapters/platform/win32.ts` | Split high-impact file (150 LOC), 3 dependents amplify every change |
| 8.9 | high impact | high / medium | `src/shared/workflow/markdown.ts` | Split high-impact file (677 LOC), 11 dependents amplify every change |
| 8.7 | high impact | medium / medium | `src/renderer/src/workflow-notices.ts` | Split high-impact file (62 LOC), 5 dependents amplify every change |
| 8.4 | complexity | low / high | `src/renderer/src/components/canvas/CanvasMarkers.vue` | Refactor <template> (cognitive: 31) in 68-LOC file to make it easier to read |
| 8.3 | high impact | medium / medium | `src/main/adapters/claude-data/transcript-lines.ts` | Split high-impact file (100 LOC), 4 dependents amplify every change |
| 8.3 | high impact | medium / medium | `src/shared/workflow/images.ts` | Split high-impact file (56 LOC), 4 dependents amplify every change |
| 8.1 | untested risk | high / high | `src/renderer/src/components/canvas/CanvasView.vue` | 15 complex functions lack test coverage path, add tests before modifying |
| 8.1 | high impact | medium / medium | `src/shared/canvas/edit.ts` | Split high-impact file (210 LOC), 4 dependents amplify every change |
| 8.1 | complexity | medium / high | `src/renderer/src/components/workflow/TicketState.vue` | Refactor <template> (cognitive: 35) in 277-LOC file to make it easier to read |
| 8.0 | complexity | medium / high | `src/renderer/src/components/setup/SetupDialog.vue` | Refactor <template> (cognitive: 59) in 336-LOC file to make it easier to read |
| 7.9 | high impact | medium / medium | `src/shared/canvas/merge.ts` | Split high-impact file (129 LOC), 3 dependents amplify every change |
| 7.7 | hidden coupling | high / medium | `src/shared/workflow/prompt.ts` | Changes with feste-texte.test.ts in 5 commits (59% coupling) without an import, make the dependency explicit or move the shared logic into one module |
| 7.6 | high impact | medium / medium | `src/renderer/src/raster-tiles.ts` | Split high-impact file (61 LOC), 3 dependents amplify every change |
| 7.5 | high impact | medium / medium | `src/shared/canvas/geometry.ts` | Split high-impact file (87 LOC), 4 dependents amplify every change |
| 7.5 | complexity | medium / high | `src/renderer/src/components/canvas/CanvasNode.vue` | Refactor <template> (cognitive: 44) in 497-LOC file to make it easier to read |
| 7.1 | complexity | medium / high | `src/renderer/src/preview/frontmatter.ts` | Refactor parseProperties (cognitive: 38) in 227-LOC file to make it easier to read |
| 6.9 | complexity | high / high | `src/renderer/src/components/EnvironmentView.vue` | Refactor <template> (cognitive: 82) in 1537-LOC file to make it easier to read |
| 6.8 | complexity | high / high | `src/renderer/src/components/FileExplorer.vue` | Refactor navigate (cognitive: 39) in 731-LOC file to make it easier to read |
| 6.8 | hidden coupling | medium / medium | `src/main/windows-pty-process.ts` | Changes with windows-pty-host.test.ts in 5 commits (77% coupling) without an import, make the dependency explicit or move the shared logic into one module |
| 6.8 | complexity | medium / high | `src/renderer/src/components/canvas/CanvasStyleBar.vue` | Refactor <template> (cognitive: 62) in 280-LOC file to make it easier to read |
| 6.8 | complexity | medium / high | `src/renderer/src/components/workflow/TicketBrief.vue` | Refactor <template> (cognitive: 37) in 108-LOC file to make it easier to read |
| 6.1 | complexity | high / high | `src/renderer/src/components/FilePreview.vue` | Refactor <template> (cognitive: 49) in 762-LOC file to make it easier to read |
| 5.8 | complexity | high / high | `src/renderer/src/components/SessionTile.vue` | Refactor <template> (cognitive: 30) in 548-LOC file to make it easier to read |
| 5.8 | complexity | high / high | `src/renderer/src/components/workflow/TicketDetails.vue` | Refactor <template> (cognitive: 146) in 1063-LOC file to make it easier to read |
| 5.7 | hidden coupling | medium / medium | `tests/lint/feste-texte.test.ts` | Changes with prompt.ts in 5 commits (59% coupling) without an import, make the dependency explicit or move the shared logic into one module |
| 5.6 | complexity | high / high | `src/renderer/src/components/workflow/WorkflowConfigDialog.vue` | Refactor <template> (cognitive: 92) in 820-LOC file to make it easier to read |
| 5.5 | untested risk | high / high | `scripts/scratch-migration/rewrite.mjs` | 6 complex functions lack test coverage path, add tests before modifying |
| 5.4 | high impact | high / medium | `tests/e2e/support/harness.mjs` | Split high-impact file (561 LOC), 4 dependents amplify every change |
| 5.2 | complexity | high / high | `src/renderer/src/components/workflow/WorkflowBoard.vue` | Refactor <template> (cognitive: 145) in 1683-LOC file to make it easier to read |
| 5.1 | complexity | high / high | `src/renderer/src/components/NewSessionDialog.vue` | Refactor <template> (cognitive: 32) in 591-LOC file to make it easier to read |
| 4.8 | complexity | high / high | `src/renderer/src/components/StartPage.vue` | Refactor <template> (cognitive: 33) in 662-LOC file to make it easier to read |
| 4.5 | hidden coupling | high / medium | `src/main/workflow/workflow.test.ts` | Changes with markdown.ts in 6 commits (71% coupling) without an import, make the dependency explicit or move the shared logic into one module |
| 4.5 | complexity | high / high | `src/renderer/src/components/workflow/ConfigTemplatesTab.vue` | Refactor <template> (cognitive: 83) in 978-LOC file to make it easier to read |
| 4.2 | hidden coupling | high / medium | `src/shared/i18n/de/workflow.ts` | Changes with workflow.ts in 21 commits (100% coupling) without an import, make the dependency explicit or move the shared logic into one module |
| 4.2 | hidden coupling | medium / medium | `src/main/windows-pty-host.test.ts` | Changes with windows-pty-process.ts in 5 commits (77% coupling) without an import, make the dependency explicit or move the shared logic into one module |
| 4.2 | complexity | medium / high | `src/renderer/src/components/workflow/ConfigSourceLine.vue` | Refactor <template> (cognitive: 40) in 219-LOC file to make it easier to read |
| 4.2 | hidden coupling | medium / medium | `src/shared/i18n/en/setup.ts` | Changes with SetupDialog.vue in 5 commits (100% coupling) without an import, make the dependency explicit or move the shared logic into one module |
| 4.1 | hidden coupling | high / medium | `src/shared/i18n/en/workflow.ts` | Changes with workflow.ts in 21 commits (100% coupling) without an import, make the dependency explicit or move the shared logic into one module |
| 4.0 | hidden coupling | medium / medium | `src/shared/i18n/de/setup.ts` | Changes with SetupDialog.vue in 5 commits (100% coupling) without an import, make the dependency explicit or move the shared logic into one module |
| 3.6 | hidden coupling | high / medium | `src/shared/workflow/board.test.ts` | Changes with workflow.ts in 11 commits (69% coupling) without an import, make the dependency explicit or move the shared logic into one module |
| 3.4 | complexity | high / high | `src/renderer/src/components/workflow/FeatureList.vue` | Refactor <template> (cognitive: 83) in 684-LOC file to make it easier to read |
| 2.4 | hidden coupling | medium / medium | `src/shared/workflow/markdown.test.ts` | Changes with write.ts in 5 commits (77% coupling) without an import, make the dependency explicit or move the shared logic into one module |

---

<details><summary>Metric definitions</summary>

- **MI**: Maintainability Index (0–100, higher is better)
- **Order**: risk-aware triage order using the larger of low-MI concern and CRAP risk
- **Fan-in**: files that import this file (blast radius)
- **Fan-out**: files this file imports (coupling)
- **Dead Code**: % of value exports with zero references
- **Density**: cyclomatic complexity / lines of code
- **Risk**: max CRAP score for the file; low <15, moderate 15-30, high >=30
- **Score**: churn × complexity (0–100, higher = riskier)
- **Commits**: commits in the analysis window
- **Churn**: total lines added + deleted
- **Trend**: accelerating / stable / cooling
- **Efficiency**: priority / effort (higher = better quick-win value, default sort)
- **Category**: recommendation type (churn+complexity, high impact, dead code, complexity, coupling, circular dep)
- **Effort**: estimated effort (low / medium / high) based on file size, function count, and fan-in
- **Confidence**: recommendation reliability (high = deterministic analysis, medium = heuristic, low = git-dependent)

[Full metric reference](https://fallow.tools/docs/explanations/health/)

</details>

