# Foundation review 2: after the Fundament refactor

Status: 2026-12-09, against commit `90dec8f0` (branch `feature/fundament`, 279 commits after the [first review](foundation-review.md), 650 ahead of `main`).

This review checks what the plan [Fundament](../../.scratch/architecture/specs/fundament.md) built, reads the result for code quality, architecture and Electron, TypeScript, Vue and testing practice, and adds three pieces of research: current practice for the stack, the Obsidian developer docs, and Orca (an open-source agent IDE). The question throughout is the owner's goal: a solid foundation that is easy to modify and extend.

The plan that follows from it is [Politur](../../.scratch/architecture/specs/politur.md).

How it was made: six reviewers read the code in parallel (main shell and Electron, contract and transport, files and data safety, PTY and sessions, renderer, TypeScript with tooling and tests), three researched. Their main claims were checked against the code before they went in here. `npm run check` was run on Linux. Nothing ran on Windows or macOS, and no E2E stage ran; §9 lists the limits. A finding marked *inferred* follows from reading the code and was not reproduced.

## 1. Verdict

The refactor went deep where the first review asked for depth. The file port, the PTY port with its conformance suites, the contract with schemas for every output and event, the single quit flow, the lint gates and the fixtures are real now, not only present as files. Almost every defect from the first review is fixed. The direction is right and nothing in this review asks to reverse it.

What is left falls into five groups, in this order of weight:

1. **The verification loop is fragile.** `npm test` with default settings is killed for lack of memory on the 7 GB development machine (§2.1), CI has still not run since 29 November, a full check takes over five minutes and the `fake` E2E stage about 16. For a codebase that agents change, the loop that says "this change is fine" is the first part of the foundation, and today it depends on someone remembering an environment variable.
2. **An ordinary change touches too many files.** A new menu command needs 8 files, a new dialog with a shortcut 10 to 12, a new persisted setting 6 to 7, a new main-area view up to 13, a new file operation 13 to 15 (§4). Most of the extra files are hand-written mappings between lists that could be one list. This is the largest gap against "easy to modify and extend".
3. **A dozen defects and risks remain** (§3). None is as severe as the data-loss bugs of the first review. The ones that matter: a new ticket is created without the atomic write that replacing has; a start prompt left open in one window blocks every attach in the others; the teardown that `compose` returns never runs in production.
4. **Several seams are finished at the port and unfinished one layer up** (§5). `update` exists but has one caller; `compose` takes parts but still imports four adapters; eight shell files import Electron outside the adapters; the rule "who may attach to a session" lives in 13 module-level holders; the output schemas are checked in the dev build but in no automated run.
5. **The renderer got its owners, and two files absorbed the weight** (§6). `stores/workflow.ts` has 1,391 lines and 125 returned members, `EnvironmentView.vue` 1,027 lines and 16 stores. The view reducer owns state but not effects, guards or rendering; the command registry feeds labels but neither shortcuts nor actions.

The guards themselves have a cost that the first review did not weigh: two boundary engines that disagree about the renderer, 22 lint tests of which several pin file paths and byte counts, and a 732-line ESLint configuration. A pure rename commit had to raise a byte budget. Part of the plan is therefore to make the guards cheaper, not to add more.

## 2. Where the code stands

### 2.1 Numbers

| Measure | First review (`1c4c81c`) | Now (`90dec8f0`) |
|---|---|---|
| Source | 160 main files | `src/main` 175 files, 16,300 lines; `src/shared` 116, 13,900; `src/renderer/src` 343, 43,400 |
| Unit tests | 411 files, 4,343 tests | 485 files, 5,325 passed, 15 skipped; 71 s with three workers |
| Contract entries | 131 | 138 (62 requests, 32 messages, 44 events), all with output or value schema |
| ESLint suppressions | 14 files | 26 in 23 files, all `no-restricted-imports` (the rule now covers more) |
| Type-aware lint | off | on for `src`, zero suppressions; off for `tests/` and `scripts/` |
| Module-level state in main (without adapters) | 41 | 24, capped by a lint test; more sits in closures the test does not count |
| fallow: dead code, cycles, boundary violations | 0 / 0 / not configured | 0 / 0 / 0, all blocking |
| fallow: functions above a threshold | 70 | 44 |
| fallow: clone groups | 5 (84 lines) | 9 (287 lines, 0.4 %) |
| Largest files | `stores/terminals.ts` 1,428 | `stores/workflow.ts` 1,391; `EnvironmentView.vue` 1,027; `stores/terminals.ts` 666 |
| Renderer entry chunk | 2.59 MB | 1.74 MB |
| `any`, `@ts-expect-error`, enums in `src` | 0 | 0 |

`npm run check` state: dependencies, typecheck (three projects), oxlint and ESLint pass; the unit tests pass; the blocking fallow checks pass.

**The test run does not fit the development machine with default settings.** Measured on this machine (8 cores, 7 GB, no swap):

| Run | Result |
|---|---|
| `npm run check`, while the reviewers were reading files | Vitest's main process killed by the kernel at 4.1 GB |
| `npm test` alone, in a group capped at 4.6 GB | killed after 23 s at 3.7 GB |
| `npx vitest run --coverage --maxWorkers=3`, same cap | passes: 71 s, peak 3.6 GB |

The `dom` project runs with `pool: 'vmThreads'` ([ADR 0010](../adr/0010-komponententests-mit-happy-dom.md)), which keeps every worker in one process. Ticket `testing/24` already notes that checks were run with `VITEST_MAX_WORKERS=1`; nothing in the configuration says so. An orchestrator that starts two checks at once loses both.

### 2.2 Findings of the first review

| First review | Status | What is open |
|---|---|---|
| §3.1 dead help link | fixed | |
| §3.2 editor save not atomic | fixed | Save still makes five port calls and reads the file twice (§5.1). |
| §3.3 text writer can lose an update | fixed for replacing | Creating a file is still a plain `wx` write (§3.1). |
| §3.4 corrupt settings file replaced | fixed | No writer writes `version`; valid JSON of the wrong shape is still overwritten without a copy. |
| §3.5 quit can hang, handlers not contained | fixed | New gaps around quit (§3.3); request handlers do not log (§3.5). |
| §3.6 BOM, `dev:web`, Esc, attach across reload, `ending` | fixed | The "never clears" case reappears in the start terminal (§3.7). |
| §4.1 file port is not a seam | mostly fixed | `update` has one caller; `Resolved.target` is still an absolute path used outside adapters (§5.1). |
| §4.2 path containment | fixed | |
| §4.3 shell: `WindowRef`, quit, `compose`, identity | partly | `compose` is testable only with module mocks; Electron in eight shell files; teardown unused (§3.2, §5.2). |
| §4.4 contract: schemas, transport promises, `followValue` | partly | Schemas guard fixtures, not the backend (§5.4); four hand-written follow variants remain. |
| §4.5 watcher port | fixed in the adapter | The port is not injected; three 500 ms poll loops remain by decision (§5.3). |
| §4.6 PTY conformance, lifecycle reducer | fixed | Real ConPTY still unverified (`testing/17`); session gating is outside the reducer (§5.5). |
| §4.7 decisions in main | mostly fixed | `readRepoConfig`, `workflowConfigState`. |
| §4.8 bytes over IPC | interim fix | `architecture/48` open. |
| §5.2 Obsidian O1–O12 | 6 adopted, 6 partly | See §8.2. |
| §6 tooling | fixed | CI unproven; tests and scripts outside type-aware lint (§7). |
| §7 renderer | partly | See §6. |

## 3. Defects and risks

Ordered by weight. Each one exists today under Electron.

### 3.1 A new file is written without the atomic path

`createExclusiveAt` (`src/main/adapters/node-files/write.ts:220-230`) is `writeFile(target, data, { flag: 'wx' })`: no temp file, no flush. Every "create" goes through it: new tickets (`workflow/write-ticket.ts:145`), `spec.md`, `workflow.json`, templates, setup files. An agent or the board's own watcher can read an empty or half-written ticket, and a crash leaves a partial one. The temp-file-then-`link()` path for `expect: 'absent'` already exists in the same file (`:126-142`); creation should use it.

### 3.2 The teardown that `compose` returns never runs in production

`src/main/index.ts:5` drops the `Disposable`. Quit runs four hard-coded steps (`app/quit-flow.ts:67-74`), so anything a future service registers with `own()` is never released or flushed when the app quits; only tests call `dispose()`. `disposeAll` (`ipc/routes/dispose-all.ts:5`) has no `try`, so one throwing `dispose` skips the rest. In reverse order the PTY port shuts down before the window scopes that own terminals. Fix: one lifecycle list in which a resource may declare an asynchronous shutdown; the quit steps are derived from it and end with `dispose()`; `disposeAll` catches and logs.

### 3.3 Quit: three gaps

- **The first `before-quit` is always cancelled** (`quit-flow.ts:145-151`), before any check. On macOS a cancelled `before-quit` aborts logout and restart, even when nothing is open (*inferred*). On Windows a system shutdown emits no `before-quit`, and nothing handles `query-session-end` or `session-end`, so the quit steps and the unsaved-changes question are skipped. Fix: a synchronous fast path when no environment page is open and no stop is pending; route the session-end events into the flow.
- **Windows can appear while the quit steps run.** `second-instance` (`compose.ts:320`) and `activate` still call `showStartWindow` in phase `running`; the terminal drain can take 5 s. Ignore both while quitting.
- **Phase `allowed` never resets** (`quit-flow.ts:133-138`, *inferred*). If Electron aborts the quit after `before-quit`, `isQuitting()` stays true and windows stop asking about unsaved changes. A synchronous throw in `compose` before `whenReady` is not caught and may leave a windowless process holding the instance lock.

### 3.4 A start prompt in one window blocks every attach in the others

`mayAttach` (`src/main/sessions/new-session.ts:187`) awaits all pending starts of other windows before it answers. `pending` includes starts that sit in the start terminal waiting for the user (trust prompt, bypass disclaimer). `ipc/routes/terminal.ts:64` calls it first, with no limit. Fix: wait only while the start has no attach id yet, and only for starts in the asking window's environment.

### 3.5 Request handler errors are not logged, and their raw text reaches the UI

`ipc/router.ts:79-87` marks a non-`Failed` error as `unexpected` and rethrows without logging; message handlers do log. The raw `Error.message` (Node text, absolute paths, untranslated) is what the renderer shows (`shared/failure.ts:38-40`, `renderer/src/shell/readable-error.ts:24-28`). Related: failure reasons from the file port cross IPC as strings like `"locked: .scratch/…"` and are shown as they are (`stores/workflow.ts:546`); delete passes Electron's trash message through, and `shared/explorer-delete.ts:79-85` matches German and English OS error text with a regex. Fix: log in the router; send `{ reason, entry }` and translate in one renderer table; show a generic sentence with the raw text under "Details".

### 3.6 After `/clear`, the old attach is never detached (*inferred*)

The renderer moves a terminal to the session's new id (`stores/terminals.ts:279-292`); the new pane attaches, and the lifecycle keys "at most one" by session id (`shared/terminal/terminal-lifecycle.ts:230-246`), while `/clear` keeps the same attach id. The contract has no detach channel, so the old PTY stays in `attached[oldId]` until the window closes. The store's comment assumes that Claude Code ends the old client; nothing in main enforces it. If that assumption holds, the cost is a stale entry; if it does not, two `claude attach` processes serve one job. This touches the product's hard rule and deserves a reproduction with the real CLI before any fix.

### 3.7 Smaller defects

- **The start terminal can hang for good.** `terminal/start-terminal.ts:115` resolves only on exit; a process that survives `force` only logs `lost`. It is also a second, weaker implementation of the ending effects (`terminal/terminal-pty.ts:59-87`).
- **`publish` does not guard destroyed pages.** 12 of 30 call sites guard inline; four send after a timer or `await` without a guard (*inferred*: no proven path).
- **`routeWorkflow` registers module-level listeners that are never disposed** (`ipc/routes/workflow.ts:120-126`, `workflow/watch.ts:26-41`): the setter pattern under an `on…` name, with one unhandled rejection path (`:121`).
- **Synchronous `stat` per recent environment** (`environment/open-environment.ts:41-47`): an unreachable network path blocks the start page.
- **The explorer re-attaches watchers without debounce** (`explorer/watch.ts:76-79, 104-109`): an agent writing into an expanded subtree makes the app close and recreate watchers (*effect inferred*).
- **Text-writer leftovers:** the busy retry also fires on POSIX and re-hashes the target each time; `.probe` files are never swept; `deleteTemplate` checks the version and then removes without a condition.
- **The WebGL context limit is solved only on Windows** (*inferred from [ADR 0003](../adr/0003-terminals-unter-windows-ohne-webgl.md)*). macOS and Linux still give every tile a context; the ADR measured tiles losing theirs above 16.
- **Status polling never rests:** `claude agents --json` is spawned every 2 s for as long as a window is open (`sessions/activity.ts:19, 215`), focused or not.

## 4. What a change costs today

Counted by the reviewers, by walking each change through the code. This table is the plan's yardstick.

| Change | Files today | Where the ceremony is |
|---|---|---|
| New request with input and output | 4 to 9 | Manifest count pinned by hand; two allow-lists for components; type and schema declared twice; sample data. |
| New followed value (initial value, then events) | 5 to 8 | Two contract entries, a main module, `compose`, `routes/all`. |
| New menu command forwarding to the window | 8 | `app-menu-commands`, `menu-keys`, two i18n files, contract, and two files in `main/menu` that only map. |
| New dialog with shortcut and menu entry | 10 to 12 | The menu command above, plus a flag and hand-written exclusion in `stores/dialogs.ts`. |
| New persisted setting | 6 to 7 | Three contract entries and one main module per setting; three patterns coexist. |
| New main-area view with history | 6 to 8, about 13 with a "Go to" entry | Four places in `EnvironmentView.vue`, a sync watcher per effect, guards only through `terminals`. |
| New file operation (for example "duplicate") | 13 to 15 | Six files of port ceremony; the port has no rename, move or copy. |
| New watched thing | 6 to 8 | The follow loop is written three times, its poll variant four times. |
| New ticket field | 8 to 10, none in main | The best-shaped path; the ticket shape is declared twice. |
| New port with adapter | 7 to 9 | Two conventions (injected through `AppParts`, or imported in `compose`); the E2E entry repeats the wiring. |

## 5. Seams: finished at the port, unfinished above it

### 5.1 Files

- **`update` is not the write path.** Only `setup/setup.ts:212` calls it. Eight flows hand-roll "read, compare hash, compute, `writeText({ version })`": ticket, spec, epic, sunset, repo config, template, canvas, editor. The cause is that `update` takes no expectation (`ports/environment-files.ts:206`), so it cannot serve a write against the version the UI holds. The result is two mutex layers, eight result unions and five mappers from `FileReason`. One `update(environment, entry, fn, { expect?, create? })` with one outcome type removes them.
- **The board is read in full on every event and again inside writes.** Each ticket costs two `realpath`, an `lstat`, an open-read-close and a SHA-256 (`workflow/read.ts:111-137`); the watcher compares snapshots through `JSON.stringify` (`workflow/watch.ts:206-211`); `gatherFacts`, `findFeature` and `assignEpic` re-read the board. This repository has 436 tickets. Fine on a local SSD; likely slow under antivirus or on a network drive (*inferred*). Cache parsed tickets by their stat stamp and hand writers the snapshot already in memory.
- **Absolute paths still leave the port** through `Resolved.target` (trash, open, watcher) and `readTextAt`/`folderAt`.
- **Test doubles:** `memoryFiles` implements 3 of 17 port methods and does not run the conformance suite; there are three inline watcher fakes.

### 5.2 Composition and the shell

- **`compose` is injected halfway.** It imports `createAppData`, `claudeCli`, `unixPty`, `windowsPty`, the Electron-bound `createWindows` and `installMenu`, and module singletons from `terminal/terminals`. Its test needs `vi.mock` for `electron`, `windows`, the PTY helper path, `terminals`, `window-scope` and `language`. The E2E entry re-wires the parts by hand instead of using `hostParts()` with overrides.
- **[ADR 0015](../adr/0015-hauptprozess-als-duenne-schicht.md) says no `electron` outside `adapters/`, `app/` and `ipc/`; eight shell files import it at runtime:** `windows/windows.ts`, `menu/menu.ts`, `menu/session-menu.ts`, `explorer/context-menu.ts`, `diagnostics/diagnostics.ts`, `i18n/language.ts`, `windows/attention-window.ts`, `windows/window-state-store.ts`. `windows.ts:260` already calls itself the port's implementation; it belongs under `adapters/electron/`. Context menus need a small `MenuHost.popup(page, entries) → id` port.
- **Module state is lower, not gone,** and the counter is blind to closures (`quit-question.ts:16`, `leave.ts:15`, `stop-question.ts:12`) and to setters with other names (`onAttachmentsChanged`, `onRepoConfigChange`).
- **Feature isolation in main is not enforced.** The ESLint rules target `src/main/features/*`, a folder that does not exist; the 17 real folders are one unrestricted element. About 80 deep cross-folder imports exist, with two folder cycles: `windows` ↔ `quit`, and `sessions` → `terminal` → `rename` → `sessions`.

### 5.3 Watching

The `FileWatcher` port is not in `AppParts`; three feature files default to the chokidar singleton. The loop "collect, one read at a time, stale flag, dedupe, revision, publish" is written three times and its polling variant four times. One `follow({ read, same, publish })` helper would make a new watched thing a three-file change.

### 5.4 Contract

- **No automated run checks what main really sends.** `checkOutgoing` is active only when `import.meta.env.DEV` is set (`page/outgoing.ts:26`); the E2E builds are production builds. In Vitest an event mismatch only prints, and a test pins "send anyway". Six route tests hand-roll an untyped router. About 200 renderer test sites replace the function that wraps the fake transport, so their results skip validation. Fix: one route harness on the real router; `checkOutgoing` throws in Vitest and is on in the E2E build, where a logged mismatch fails the run.
- **Schema and type can still drift** in eight places annotated `v.GenericSchema<T>` instead of `schemaOf`; an added input field is then stripped silently at the router. `FailureKind` is listed three times. A `schemaOf` mismatch says only "Property 'passtNicht' is missing".
- **Per-session events are wired by hand in three files** (`contract/client.ts:199-215`, `contract/index.ts:44-66`, `tests/unit/fake-api.ts`). A key in the contract entry lets `createApi` and the fake loop over the contract.
- **A mapped `router.area(contract.git, { … })`** would make a missing handler a compile error and remove the `disposeAll` boilerplate of every route file.

### 5.5 Sessions and terminals

The reducer covers the life of a PTY. The rule the product cares about most, who may attach to a session and when, is spread across 13 module-level holders in six files (`terminals`, `start-terminal`, `resume`, `new-session`, `stop`, `rename`) and is tested only with every sibling mocked. The defects in §3.4 and §3.6 both sit there. One `SessionAccess` reducer in `src/shared` (reserved, resuming, stopping, attached, ending), created in `compose`, with a fixture table, would put the hard rule where the other decisions are.

Three behaviours fork by platform without a stated reason beyond Windows measurements: the attach limit, the resize throttle and the terminal renderer. Tree-kill (`terminal/25`) and flow control (`terminal/21`) are still open decisions; `exec claude …` in the login-shell line (`adapters/platform/unix.ts:147`) is a one-line improvement that does not need the decision.

A second agent CLI would not be an adapter swap. The session model assumes Claude Code's background daemon with attach clients, and that vocabulary reaches `HostPlatform`, `shared/sessions`, `screen-settle`, `resume` and `stop`. That is acceptable for a product about Claude Code; it should be a stated non-goal, not an accident.

## 6. The renderer

Done well and to keep: the pure `main-view.ts` and `view-history.ts`; `ModalDialog.vue` with `useOverlay` and `useWindowKey`; the typed fake API with `mountWithApp`; server data in `shallowRef` with no deep watchers; tokens in one place; Markdown and highlighting in a worker. Vue 3.5 practice is consistent: 174 of 175 components use `<script setup lang="ts">`, all props and emits are typed, every `v-for` is keyed, there is no `watchEffect` and no computed with side effects.

What is open:

1. **Two god objects.** `stores/workflow.ts` (1,391 lines, 125 members, imported by 62 files) and `EnvironmentView.vue` (1,027 lines, 16 stores, 10 watchers, 10 hand-called `follow()`). Split the store by task (snapshot and configuration, ticket writes, templates, dialogs, navigation); move go-commands, drawer and raster focus into composables.
2. **`View` owns state, not behaviour.** Four `flush: 'sync'` watchers mirror the view into stores; history restore sequences calls and needs a `setTimeout(0)` to let intermediate views settle; guards wrap six methods of the terminals store, so a direct dispatch skips them; rendering is six `v-if`s on derived selectors. One `navigate(event)` that runs guard, reducer and enter/leave hooks per kind, plus a small registry `kind → component loader`, makes a new view one entry.
3. **The command registry has no `run` and no key matcher.** Handlers hard-code keys (`shell/history-keys.ts:29-33`, `board-view.ts:275-276`, `feature-list.ts:87`), so changing a key in the registry changes the tooltip and not the behaviour. Two key tables exist (`menu-keys.ts`, `keys` in the registry). Three popup menus still write their items by hand.
4. **Settings follow three patterns** (a contract triple and main module per setting; a preferences object; menu-owned settings). Eight main modules repeat read, cache, `setKey`, log.
5. **Overlays:** 13 open flags with hand-written exclusion; a lazy dialog is not in the stack until its chunk loads; three `document.querySelector('dialog[open]')` probes bypass the stack.
6. **Backend access rule:** the lint matches only the literal `api.x.y` inside `components/**`; destructuring, composables and `App.vue` pass. Eight write exceptions are open (`architecture/79`). The allow-list is kept twice.
7. **Lifecycle idioms are mixed:** 13 stores with their own `follow()` and flag; 29 of 35 subscriptions drop their unsubscribe; `stores/sidebar.ts:34` never removes its resize listener.
8. **Layout:** the folder rule exists only as a comment in `eslint.config.js`. `components/workflow/` holds 22 pure `.ts` files whose purity is therefore unchecked; `shell/` is a 21-file grab bag; `start/` mixes three concerns.
9. **Tests:** 87 files use the good idiom. 30 `.ssr.test.ts` files carry 483 assertions on HTML strings, class names and element order; they will fight every refactor above. 38 files mock `app/api` although the Vitest configuration already swaps it.
10. **Entry weight:** the budget counts source bytes, not the built chunk, so a rename can break it. The entry still holds xterm with WebGL, both language catalogues and both top-level views.

## 7. TypeScript, tooling, tests, CI and docs

- **CI** (`infrastructure/03`): unchanged, a human has to unblock it. When it runs, it lacks a Linux job, runs `npm run screenshots` (which skips three of four E2E stages), uploads no build and has no release workflow.
- **Two boundary engines.** `eslint-plugin-boundaries` and fallow zones enforce the same directions, and disagree about the renderer (fallow has no composables zone and files pure folders under components). Flat config replaces instead of merging, so nine `no-restricted-imports` blocks repeat their lists. One owner per concern: fallow for directions between zones, ESLint for module allow-lists generated from one table.
- **Lint tests that pin trivia.** 28 pinned source paths, the suppression key list kept twice, `MODULE_STATE_LIMIT = 24`, `minimumPassed.fake = 80`, a byte budget. 42 of the 279 commits since the first review touched `tests/lint`. Per-test verdicts are in the plan (keep 13, convert 3, trim 3, delete 3).
- **Type checking stops at `src`.** Type-aware lint does not cover `tests/` (an un-awaited promise in a test is a test that asserts nothing); E2E specs are checked with `strict: false`; about 1,600 lines of `.mjs` scripts are in no project. The three tsconfigs repeat their options; `isolatedModules`, `verbatimModuleSyntax` and `erasableSyntaxOnly` are missing although the bundler compiles per file.
- **Ids and paths are plain strings.** `SessionId` is branded in one file; `sessionId: string` appears 215 times. Nothing separates a relative entry from an absolute path, which is the app's core safety invariant.
- **Two parsing styles.** The contract uses valibot; persisted and foreign data (`shared/workflow/config.ts`, window state, recent environments) is narrowed by hand with casts and three different object guards. 22 `*Result` types use four shapes.
- **Tests:** 132 `vi.mock` in 78 files (64 mock internal modules); 48 local builders beside four shared ones; 1,325 imports with four or more `../`; 39 fixed `pause()` in E2E; all 104 `fake` cases share one app and profile, so the suite cannot be sharded. Ticket `testing/99` (trim E2E to the smoke set) is untriaged.
- **Inner loop:** no watch script, no fast check, coverage on every `npm test`, no formatter.
- **Docs:** no architecture overview, no guide for any common change. The only layout description, [spec.md §2.2](spec.md), is wrong on all five claims checked. README and `docs/electron-testing.md` say fallow only reports; it blocks.

## 8. Research

### 8.1 Current practice for the stack

Sources are official docs and release notes, fetched 2026-12-09. Electron 45 is the current stable; TypeScript 7.0 is out but has no programmatic API, so Vue tooling and typescript-eslint stay on 6.0; Vue 3.6 is still a release candidate.

Already in place: sandbox, context isolation, sender validation on every handler, deny-all permissions, an allow-list for `openExternal`, five fuses with ASAR integrity, ESM in main with a CommonJS sandboxed preload, a utility process for ConPTY, exact pins.

| Gap | Source | Verdict |
|---|---|---|
| The renderer is loaded from `file://` (`windows/windows.ts:206`). The security checklist recommends a custom protocol through `protocol.handle`; `'self'` on `file:` matches any local file. | [Security checklist](https://www.electronjs.org/docs/latest/tutorial/security), item 18 | Do it: `app://` with a path-containment check, CSP as a header, then the fuse `grantFileProtocolExtraPrivileges: false`. No renderer storage exists, so nothing migrates. |
| Navigation and window-open guards are set per window. | Checklist items 13–14 | One guard in `web-contents-created`, so a second window type inherits it. |
| No `did-fail-load` handling; `unresponsive` is only logged; spellcheck is not disabled; no crash reporter. | [crashReporter](https://www.electronjs.org/docs/latest/api/crash-reporter) | Small hardening package; crash dumps local only (`uploadToServer: false`), which fits the product. |
| Fuses are asserted in the Windows and Linux packages, not on macOS. | [Fuses](https://www.electronjs.org/docs/latest/tutorial/fuses) | Extend the check script; needs a Mac to run. |
| No rule for Electron upgrades. Electron supports the latest three majors on an eight-week cadence. | [Timelines](https://www.electronjs.org/docs/latest/tutorial/electron-timelines) | One paragraph in `docs/abhaengigkeiten-aktualisieren.md`; take the current 45.x patch. |
| xterm.js recommends flow control through the write callback; the app sends each batch and writes without a callback. | [xterm.js flow control](https://xtermjs.org/docs/guides/flowcontrol/) | Open decision `terminal/21`; measure sustained output first. |
| `isolatedModules`, `verbatimModuleSyntax`, `erasableSyntaxOnly` | [Vite features](https://vite.dev/guide/features), TS 6.0 notes | Cheap: no enums or namespaces exist. |
| Signing and updates | [Code signing](https://www.electronjs.org/docs/latest/tutorial/code-signing) | Human decision (`security/05`); updates only after signing. |

Not worth doing now: MessagePorts for terminal output (only if profiling shows main as the bottleneck), Vitest browser mode (no new reason against ADR 0010), Vapor mode, a DI container, replacing ESLint with oxlint (its JS plugins cannot parse Vue yet), `using` declarations.

### 8.2 Obsidian developer docs

Read from the docs repository, `obsidian.d.ts` 1.16.0 and its changelog. Adoption of the first review's twelve patterns: adopted are O7 (load time), O8 (supply chain), O9 (rebuildable cache), O11 (tokens), O12 (fuses) and O10 except for a hook for settings changed from outside; partly adopted are O1 (`update` exists, one caller), O2 (absolute `target`), O3 (two read intents named in a comment only), O4 (ownership in main, mixed in the renderer), O5 (singletons remain) and O6 (registry without dispatch).

New ideas worth taking, without building a plugin system:

| Obsidian | What it would be here |
|---|---|
| A command is id, name and callback; palette, hotkeys, menus and the CLI all call the same thing. | `execute(id, context)` on the existing registry. Keep `enabled(state)` separate from `run`; Obsidian's combined `checkCallback` is the part not to copy. |
| `Scope`: key bindings are data registered on an owner; one scope is active. | `useKeys(owner, { 'Mod+F': 'sessions-search' })` resolving through the registry, one `Mod` notation, and a test that no two commands in a scope share keys. |
| `registerView(type, factory)`; a leaf holds `{ type, state }`; persistent state is separate from ephemeral state (scroll, cursor). | A view registry for the main area, and the two-tier rule written down. |
| Declarative settings (1.13): settings are data with key, type, default and `validate`; the app renders and saves them. | One settings schema in `src/shared` with a typed `get`/`set`; a settings dialog can render from it later. |
| `processFrontMatter(file, fn)`: atomic and layout-preserving. | A ticket update helper on top of `files.update`; closes O1. |
| Lifecycle guide: "who owns this resource, and how long should it live?"; `registerDomEvent`, `registerInterval`. | `useDomEvent`, `useInterval`, and the key-listener lint widened to every `window`/`document` listener. |
| `MenuItem.setSection`: items grouped by named section, not by position. | `section` in a command instead of `separated: true`. |
| "Never change `id` after release"; the API changelog lists breaking changes with dates. | The rule in the registry header, and a short log of breaking changes for command ids, setting keys and on-disk formats. |
| The CLI (1.12) is a thin client to the running app over the command registry. | Later, after `execute`: a read-only surface over `second-instance`. Never `eval`. |

Not to copy: a general split tree, pop-out windows sharing one JS context, untyped state (`loadData(): Promise<any>`), third-party libraries as API surface, class inheritance for lifecycle.

### 8.3 Orca

Orca is the agent IDE by Stably AI ([github.com/stablyai/orca](https://github.com/stablyai/orca), MIT), read at commit `64db5e9`. It is Electron 45 with React, a detached terminal daemon, a Rust PTY host, a headless server and about 30 agent CLIs: a much larger system with a different stance. Its richest status data comes from hooks it installs into `~/.claude/settings.json`, which this product rules out.

Where Minimap is stronger, so the plan does not regress it: one validated contract (Orca validates about 21 of 162 handler files), a full CSP and fuses (Orca has an `img-src`-only CSP and no fuses), enforced ports and adapters, status without touching Claude Code's configuration, and no daemon (Orca's own docs list 23 past defects from daemon handover alone).

Worth adopting:

| Orca | Fit | Smallest version |
|---|---|---|
| Performance contracts: about 325 tests that count operations with fake clocks, never time, each citing an incident. | Fits the pure-function style. | Three to five: IPC sends per output burst, CLI calls per poll, port calls per board read, watcher re-attaches per event. |
| Nested `AGENTS.md` files with a subsystem's invariants and "traps that already cost us". | Yes. | A short `CLAUDE.md` beside sessions and terminal stating the single-writer rule and the known traps. |
| One ratchet engine: a baseline that may only shrink, and a stale entry fails too. | Yes, and it replaces hand-kept caps. | A cap by count for the ESLint suppressions; a count of synchronous calls in main. |
| An OSC status protocol read from the PTY stream: status without hooks or configuration. | Fits "no hooks" in principle. | Research first. Orca's README says Claude Code emits it; this was not confirmed against Claude Code's own documentation. |
| Status rank as an exhaustive record; an explicit "cannot confirm" state. | Yes. | One rank table that fails typecheck when a status is added. |
| Acknowledged flow control; no stream to hidden panes. | Depends on `terminal/20` and `/21`. | Only if measurements show a backlog. |
| Agent-run tests never steal focus. | Yes. | Check whether E2E windows show on the developer's screen. |
| `check:changed`: checks selected by the diff. | Yes. | A `check:fast` script. |

Not adopting: the daemon, hooks, pre-writing folder trust into the agent's configuration, notifications and sound by default, opt-out telemetry.

## 9. What to keep, and the limits of this review

Keep as it is:

- The contract (`request`/`message`/`event` with `ApiOf`), `admit` with sender check and input schema before every handler, and no channel string outside the contract.
- `quit-flow.ts` with bounded, named steps; `window-question.ts`; `window-scope.ts` with scopes per page generation.
- `PtyPort` with the shared handle wrapper; the lifecycle reducer with timers as effects; conformance cases for files, watcher and PTY as language-neutral data run against the real adapters.
- `containsPath` with a platform parameter; `WatchEvent` with `rescan` meaning "events may have been lost"; pure board decisions with 15 fixture tables.
- Defensive parsing of Claude Code's data: unknown fields stay unknown.
- Strict compiler settings; zero `any`; the type-aware rules at a zero baseline; exact pins; fuses.
- The renderer items listed at the top of §6.

Limits:

- Everything ran on Linux. Nothing ran on Windows or macOS; no E2E stage ran.
- Findings marked *inferred* were not reproduced: the macOS logout cancel, the `/clear` double attach, the `allowed` phase, the watcher churn, the WebGL limit on macOS and Linux, the board cost on slow drives.
- The reviewers' counts come from grep; fallow's numbers come from one run with fresh coverage.
- The research rests on public documentation read through a summarising fetch. Orca's source was read, not run. Electron advisory numbers were not verified one by one.
- GitHub's CI state is taken from the ticket, not from GitHub.
