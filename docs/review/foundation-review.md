# Foundation review: the Tauri-readiness refactor, Obsidian's practices, and what to polish

Status: 2026-12-08, against commit `1c4c81c` (branch `feature/new-areas-codebase-quality-session-templates`).

This review checks the refactor that [tauri-readiness.md](tauri-readiness.md) planned (tickets `architecture/15`–`94`, most of them now in the review column), reads the result for codebase quality, includes the findings of fallow, and compares Minimap with how Obsidian is built. It does not replace the readiness plan or [spec.md](spec.md); it says what is done, what only looks done, and what to do next so that the codebase is a base to iterate on and a later move to Tauri stays a backend swap.

How it was made: seven reviewers worked in parallel (contract and client, Electron shell, PTY, files and pure core, tests and tooling, renderer, Obsidian research). Their main claims were checked again against the code before they went in here. `npm run check` and all fallow analyses were run on Linux. Nothing was run on Windows or macOS, and no E2E stage was run; §9 lists the limits.

## 1. Verdict

The refactor did what the plan asked, and the numbers show it. The direction is right and should be kept. What is missing is depth: several seams exist as files and types, but callers still go around them, and the tests that should prove a seam check a stand-in instead of the real thing.

Five points carry most of the weight:

1. **Six defects are worth fixing before anything else** (§3). Two can lose user data: the editor's save truncates the file before it writes, and a corrupt `settings.json` is silently replaced by a file with one key. One is visible today: the "installation help" link in the Claude troubleshooting dialog does nothing.
2. **The file port is not a seam yet.** Thirteen modules import the Node adapter directly, callers receive absolute paths and pass them back, and the editor writes outside the port. This is the largest remaining piece of work for the Tauri goal, and it is also where Obsidian's design has the most to teach (§5).
3. **The conformance suites prove less than they claim.** The PTY suite that runs in `npm run check` drives a fake, not the adapters; the fake transport for the renderer is untyped and has already drifted from the contract. A Rust backend would be accepted against these suites, so they have to test the real implementations first.
4. **The main process still wires itself through module-level state.** Eight `provide…`/`init…` setters must run in a fixed order, `compose` returns nothing and cannot run without Electron, and `windows.ts` hands Electron window objects to files that the lint ratchet cannot see.
5. **The renderer got no structural attention, and it is 60 % of the code.** It is healthy module by module, but three concerns have no owner (what the main area shows, overlays and window keys, access to the backend), and fallow points at the same files.

Outside the code, one fact outweighs several findings: **CI has not run since 2026-11-29** (`infrastructure/03`). Every guardrail below is enforced only by whoever runs `npm run check` locally. During this review the first run of the check failed on a flaky test (§3.7).

## 2. Where the refactor stands

### 2.1 Numbers

| Measure | Plan (`f29752e`) | Now (`1c4c81c`) |
|---|---|---|
| Files in `src/main` importing `electron` | 47 | 18 (4 in `app/` and `adapters/electron/`, 14 in the suppression list) |
| Files importing `node-pty` | 4, two outside adapters | 3, all in `adapters/node-pty/` |
| `chokidar.watch` call sites | 5 | 1 (`adapters/chokidar/file-watcher.ts`) |
| Files outside `adapters/` importing `node:fs` | 17 in feature folders | 15 (eight in `explorer/`, plus `folders.ts`, `logger.ts`, `menu.ts`, `open-environment.ts`, diagnostics) |
| Temp-file-then-rename sites for text | 5, two retry policies | 1 (`adapters/node-files/text-files.ts`) |
| Contract entries | 121 | 131 (58 requests, 30 messages, 43 events) |
| Unit tests | next to the source | 411 test files with 4,343 tests under `tests/`, none under `src/` |
| E2E specs reaching into Electron (`main(…)`, `mockMain`) | 84 + 8 uses | 0, enforced by `tests/lint/e2e-treiber.test.ts` |
| Language-neutral JSON fixtures | few | 9 sets with about 235 cases (path containment 44, resolve 25, launch rules 48, ConPTY prologue 7, PTY conformance 15, ticket changes 51, text shape 12, Claude settings 25, session listing 9), plus two sets of recordings without expected values |

`npm run check` state: dependencies, typecheck (both projects), oxlint and ESLint pass. Unit tests pass on a quiet machine; see §3.7 for the flaky case. Coverage of `src` is 83 % statements and 80 % branches.

### 2.2 Ticket verdicts

"Criteria" is the letter of the acceptance criteria, "intent" what the plan wanted from the ticket.

| Ticket | Criteria | Intent | What is open |
|---|---|---|---|
| 47, 49, 58, 59, 60 | met | met | |
| 48 `app.openExternal` | met | partly | One `<a target="_blank">` was missed and is now dead (§3.1). |
| 50 renderer lint | met | partly | `globalThis.open`, `alert`, `prompt`, dynamic `import('electron')`, bare `fs`, and template attributes pass (§6.2). |
| 51, 52 | met | met | The `app.getPath` selector matches only an identifier named `app`. |
| 53 PTY port | met | met | The port equals the plan's signature. |
| 54 path containment | met | partly | The Windows case fold is `toLowerCase`, not NTFS's table (§4.2). |
| 55, 76, 78 | met | met | The plan says 15 change kinds; there are 14, with 51 fixture cases. |
| 56 CLI parsers | met | partly | `node:util` is still used in `new-session.ts:5` and `stop.ts:7`. |
| 57 one text writer | met | partly | The editor and `explorer/delete.ts` write outside it; the writer itself can still lose an update (§3.3). |
| 61 SDK listing | met | met | Rename and archive are skipped on Windows. |
| 62, 93 launch rules | met | partly | The Unix terminal launch rule (shell arguments, quoting, marker) has no fixture. 93 has one manual Windows criterion open. |
| 63 client seam | met | partly | The transport's guarantees are implicit (§4.4). |
| 64 failure marker | met | partly | Plain handler errors carry no marker, so the renderer still strips Electron's prefix with a regex (`readable-error.ts:21`). |
| 65 lint ratchet | met | partly | Nothing caps the list; dynamic and type-position imports pass (§6.2). |
| 66, 67, 68 | met | met | |
| 69 Windows helper behind the port | met | open | Not verified on Windows (`testing/17`). |
| 70 output pipeline | met | partly | The start-marker filter still travels as a closure inside a port type. |
| 71 resolve and read through the port | met | partly | The port is not injected and not a seam (§4.1). |
| 72 one quit pipeline | met | partly | Two state machines remain (§4.3). |
| 73 app-data store | met | partly | Corrupt files and compound writes (§3.4). |
| 74 ownership by `page.id` | met | partly | Four sites still compare objects (§4.3). |
| 75 routes on `Page` | met | partly | The test greps for the words `WebContents` and `BrowserWindow`; `BaseWindow` passes as `WindowRef`. |
| 77, 79 | met | partly | Duplicates of line-ending and decode logic remain; settings merge rules sit in the adapter. |
| 80 watcher port | met | partly | A 2 s poll per watch, no lost-event signal (§4.5). |
| 81 PTY conformance | partly | partly | Implemented (15 cases), but the run inside the check drives the fake (§4.6). The ticket has no `stage` line. |
| 82 fake API split | met | partly | The fake transport is untyped (§4.6). |
| 83 E2E driver | met | partly | 23 direct `cdp(…)` calls remain in `minimap.e2e.mjs`. |
| 84 host ports | partly | partly | The E2E harness still patches `electron.dialog` and uses `electron.clipboard`. |
| 85 `dev:web` | met | partly | The sample data has drifted (§3.6); `test:web` runs in no check. |
| 86 colour picker | met | partly | `TicketStatusMenu.vue:181` uses anchor positioning with no fallback. |
| 87, 88, 89, 90, 91 | open | open | As planned: blocked, CI, decisions, Windows sign-off. |
| 92 tests under `tests/unit` | met | met | Nothing stops a new test under `src/`, where it would not run. |
| 94 E2E slowdown | mitigated | open | The ticket ticks "cause named" while its own comment says the cause is unproven; status and stage contradict each other. |

## 3. Fix first: defects found on the way

These are bugs or data-safety gaps today, under Electron, independent of any migration.

### 3.1 The installation-help link is dead

`src/renderer/src/components/ClaudeTroubleshootDialog.vue:64` is `<a :href="HELP_URL" target="_blank">` with no click handler. `window.webContents.setWindowOpenHandler(denyWindowOpen)` (`src/main/windows.ts:137`) denies every window, so a click opens nothing. Ticket 48 searched for `window.open` and missed the anchor; the unit test and the E2E case check only the `href`.

Fix: a button that calls `api.app.openExternal`, and a lint rule (`vue/no-restricted-static-attribute` for `target="_blank"`), because template attributes are outside every current rule.

### 3.2 The editor's save is not atomic

`src/main/explorer/save.ts:126-127` runs `file.truncate(0)` and then `file.writeFile(bytes)` on the open file. A crash between the two leaves an empty file, and a Claude Code agent reading at that moment sees a partial one. The precondition is a SHA-1 over the first 1 MiB plus one byte (`:118-119`), so a change further down the file is not noticed.

Fix: save through the port's `writeText` with a hash over the whole file. That replaces the inode, which matters for hard links and file watchers of other tools; decide this on purpose and note it. `explorer/delete.ts:29-54` also calls `rename`, `rm`, `unlink` and `rmdir` directly and should move behind the port with it.

### 3.3 The text writer can still lose an update

`src/main/adapters/node-files/text-files.ts:110-128`:

- The precondition is checked once, then `replaceWith` retries the rename up to 10 times at 20 ms without checking again (`:60-70`). On Windows the retry fires exactly when another process holds the file, which is when a concurrent writer is likely.
- `expect: 'absent'` is `lstat` followed by `rename`, which overwrites a file created in between.
- There is no `fsync` before the rename, the temp file gets the default mode (the original's is lost), and `.name.minimap-*.tmp` files from a crash are never swept.
- The serialisation (`serially` in `workflow/write.ts:45`) is per process and used only by workflow and setup; `saveCanvas` does not use it.
- The race test changes the file before the hash check, not between check and rename.

Fix: check `expect` again before every rename attempt; a mutex per target inside the adapter; `link()` instead of `rename` for `'absent'`; fsync and copy the mode; put these cases into a JSON conformance table.

### 3.4 A corrupt settings file is replaced without a trace

`adapters/app-data/json-file.ts:21-25` reads a file that is not valid JSON as `undefined`. The next `setKey` (`adapters/app-data/index.ts:15-21`) then writes a file that holds only its own key. Every other setting is gone, with no backup and no log line, and a test pins this as intended. `window-state-store.ts:12-19` does the same with a read error.

Fix: rename the corrupt file to `*.corrupt-<timestamp>` and log it before writing. Add a `version` key now, while there is one format. The three compound writers (`window-state-store.ts:32`, `recent-environments.ts:36-57`, `sessions/started-from.ts:59`) read, merge and replace outside the port; they are safe only because the port is synchronous, and need an `update(file, fn)` before the port can become asynchronous.

### 3.5 Quit and message handlers can hang or crash main

- **Quit question without a limit.** `quit.ts:111-126` sets `asking = true` and waits for the renderer's answer. Questions end with the window's scope (close, crash, reload), but a renderer that hangs without crashing never answers; `unresponsive` is only logged (`page-health.ts:41`). `asking` then stays true and every later quit is swallowed at `quit.ts:115`.
- **Message handlers are not contained.** `ipc/router.ts:107` calls the listener without a `try`. A synchronous throw becomes an uncaught exception in main; an async handler that rejects is lost (`routes/workflow.ts:109-112`: if `configOf` rejects, the board waits for a snapshot forever).
- **"Copied" without a copy.** `clipboard.writeText` is a message, so the UI shows "Kopiert" even when main skipped the write.

Fix: cancel a question on `unresponsive` or after a timeout and fall back to the system dialog; catch and log in `router.on`; make `clipboard.writeText` a request.

### 3.6 Smaller defects

- **`dev:web` is stuck on "pending".** `tests/web/sample-data.ts:107` answers `'app.check-claude'`, a channel that left the contract in `468a75e`. `app.claudeStatus()` resolves `undefined` and every session start stays blocked.
- **A BOM breaks JSON files.** `readText` keeps the BOM (`adapters/node-files/read.ts:59`, `ignoreBOM: true`), and `JSON.parse` follows without stripping it at `workflow/repo-config.ts:32`, `setup/setup.ts:81` and `shared/canvas/parse.ts:73`. A `.minimap/workflow.json` saved with a BOM reads as invalid.
- **Esc in a system-style dialog probably leaves the reading view.** The guard in `ReadingView.vue:179-181` lists four flags and omits `dialog:modal`, which `FilePreview.vue:182` has. Not run.
- **An attach in flight across a reload** spawns a PTY for a page generation that is gone (`routes/terminal.ts:48-69`); the reloaded page's attach returns `true` without a new process, and the first paint is lost. Inferred from the code, no test.
- **`ending` never clears** in `terminals.ts:234-258` if a process outlives the force kill; `closeTerminal` then reports `busy` until restart.

### 3.7 One flaky unit test

The first `npm run check` of this review failed in `tests/unit/main/adapters/claude-data/watch-folder.test.ts:99` (`size: 0` instead of `3`); eight isolated reruns and a second full run passed. Line 95 emits `touched` and then awaits `writeFile(file, '123')` without waiting for the queued `stat`, so under load the `stat` sees the file truncated and not yet written. The product code is fine (the next event corrects it); the test should await the first job before writing.

## 4. Seams that are not finished

### 4.1 `EnvironmentFiles` is an interface file, not a seam

This is the most important structural finding.

- **Not injected.** Thirteen modules import the singleton `environmentFiles` from `adapters/node-files/text-files`; six also import `sha256OfText` from there. No consumer names the `EnvironmentFiles` type, and `app/compose.ts` does not wire it. Swapping the adapter means editing every caller.
- **Check and use are separate calls by contract.** `ports/environment-files.ts:7-9` has callers resolve an entry to an absolute path and pass that path back. The gap between check and use is therefore part of the port. A Rust adapter could not close it with `openat` or `cap-std`, and a board read costs at least two calls per ticket.
- **Node leaks through.** Results carry errno strings (`ENOENT`, `ENOTDIR`, also in `resolve.json`), five callers match thrown errors on `.code`, and Node's `error.message` reaches the user.
- **Half of the file access is not behind it.** Eight explorer files and `folders.ts` read with `node:fs` directly.

Target shape, in one sentence: operations take `(environment, entry)` with a normalised relative path and resolve inside; `readText` returns `{ text, version }`; `writeText` and a new `update(environment, entry, fn)` take `expect: { version }`; failures are a closed `reason` enum; the port is created in `compose` and passed in. §5.2 shows that this is Obsidian's `Vault` design.

### 4.2 Path containment: one hole class reopened, several rows missing

`containsPath` with a platform parameter and a JSON table is right. Three things remain:

- The Windows fold is `toLowerCase` (`shared/path-containment.ts:38`). NTFS uses its own upcase table, so `K` (U+212A) and `k`, or `ẞ` and `ß`, fold differently, and a directory marked case-sensitive is not handled. This is the same class as the NFC/NFD hole that ticket 54 closed. Fold ASCII only, or compare the file identity of the ancestors.
- The table has no rows for `\\.\`, `\\?\Volume{…}`, trailing dot or space, `:` stream names, 8.3 names, bare `C:` and a trailing separator.
- Name hygiene exists only for workflow paths (`shared/workflow/paths.ts:5-8`). Explorer entries reach `resolve` raw, so saving `a.md:x` would create an alternate data stream on Windows. `O_NOFOLLOW` is `?? 0` on Windows, so the last-component protection is POSIX-only.

### 4.3 The shell: windows, quit, composition

- **`WindowRef` leaks Electron.** `type WindowRef = BaseWindow` (`windows.ts:174`) reaches `sessions/index.ts`, `session-menu.ts`, `explorer/context-menu.ts`, `open-environment.ts`, `quit.ts`, `menu.ts` and `menu-template.ts`. These files hold Electron objects without importing `electron`, so the ratchet of ticket 65 does not count them. About 37 of 160 main files load Electron transitively through `windows.ts`. A narrow `WindowRegistry` port that returns only `Page` and JSON (`environmentOf`, `focusedPage`, `environmentPages`, `closePage`, `setProgress`, `showAttention`) closes this without building the deferred `WindowHost`.
- **Quit is two state machines.** `quit.ts` cancels `before-quit` and calls `app.quit()`; `app/quit-pipeline.ts` does the same for `will-quit`; `compose.ts:187` holds a third `app.quit()`. State sits in three modules, and `allowed`/`quitting` are never reset. The pipeline itself is good; the question should become its first, cancellable step. Tauri's `ExitRequested` is one event, so the merge is needed either way.
- **`compose` cannot be tested.** It imports five Electron objects, returns `void`, and `routeAll` drops every route's `Disposable`. Wiring is half injection and half service locator: `setWindowHost`, `initAppFiles`, `provideAppData`, `logToFolder`, `providePages`, `provideSystemHost`, `initSessions`, `setClaudeReady`. I count 41 module-level `let`, `Map` and `Set` declarations in 27 main files. Target: `compose(parts, shell)` with a small `AppShell` port, returning a `Disposable`, and one Vitest case that composes with fakes.
- **Identity by object in four places.** `window-question.ts:23`, `ipc/window-scope.ts:77`, `ipc/routes/app.ts:25,40` and `logger.ts:110-114`. A wrapper per call, which is what a Tauri backend would produce, silently disables throttling, leaks scopes and rejects every answer. Key all four by `page.id`.
- **Layering is convention for most of main.** `eslint-plugin-boundaries` constrains `shared`, `ports` and `adapters`. The 51 files that lie flat in `src/main/` and the feature folders are the unrestricted element `main`; 21 of them import adapters directly. The `features/*` policies in `eslint.config.js` are dormant because `src/main/features/` from spec.md §2.2 was never created. One paste rule also sits in an adapter (`adapters/electron/clipboard-paste.ts:19-36`).

### 4.4 The contract and the transport

- **Outputs and events have no runtime description.** `define.ts` validates inputs with valibot and keeps outputs and events as phantom types. [ADR 0002](../adr/0002-valibot-fuer-den-ipc-vertrag.md) justifies this with "both sides come from the same build". With a Rust backend that premise ends, and 58 outputs plus 43 events, the larger half of the contract, cannot be exported to a manifest or checked in tests. The readiness plan defers the manifest to migration time; the decision to describe outputs as schemas should not wait, because converting 101 entries later is a big-bang change, while doing it per area now also lets the fake transport and the unit tests validate what main sends.
- **Three guarantees of Electron are implicit in `Transport`.**
  - *Subscription.* `on` is called lazily at the first subscriber and returns `void`. `client.ts:6-8` says a subscription "gilt sofort"; with an asynchronous `listen()` that is false for the first subscriber of each channel, which is exactly the subscribe-then-request case of the plan's §1.4.
  - *Order.* Nothing states that `send` calls stay ordered among themselves and relative to `invoke`.
  - *Error shape.* Rejections are unspecified; the renderer strips Electron's prefix and `remoteFailure` searches for the marker mid-string.
  
  Fix: `createApi` registers every event channel at construction (it knows them all) and exposes `ready`; the Electron transport strips its own prefix; the router marks plain errors as `unexpected`; one transport conformance suite runs against the fake and the Electron transport.
- **"Initial value, then follow" is written four ways** (a guard flag in three stores, `??=`, no guard at all in `stores/workflow.ts:446-458`, request before subscribe in `editing.ts:196`). The unguarded ones overwrite a newer event once ordering is not guaranteed. One `followValue(subscribe, request, apply)` helper next to `createApi`, plus a revision counter in snapshot payloads, removes the class.
- **Hygiene.** Three events live outside `contract` and are special-cased in four places; `explorer.showMenu` is a request while the other two `showMenu` entries are messages; `v.strictObject` is used in one file only.

### 4.5 The watcher port

`adapters/chokidar/file-watcher.ts:131` starts an unconditional 2 s `realpath` + `stat` timer for every watch. The explorer opens one watch per shown folder (cap 10,000), so the app now polls while idle; at `f29752e` these timers ran only in failure states. `rescan` is defined only for root changes, raw events without a file name are dropped, and after `error` nothing re-attaches, so a lost event is silent. Three 500 ms poll loops remain outside the port (`preview-watch.ts`, `canvas-watch.ts`, `git/branch-watch.ts`).

Fix: poll only while the root is missing or errored, or share one timer; define `rescan` as "events may have been lost" and emit it on error or a missing file name (this maps onto `notify`'s rescan flag); parameterise the watcher conformance test by a factory instead of binding it to chokidar.

### 4.6 The PTY layer and the suites that should prove it

The port matches the plan and should stay. Two gaps:

- **The suite inside `npm run check` tests the fake.** `tests/unit/main/adapters/node-pty/conformance.fake.test.ts:45-77` drives `tests/fakes/pty.ts`, whose `kill` is neither once-per-mode nor waiting for `started`. The code-point case passes on Unix because node-pty sets UTF-8 decoding, not because of the adapter. "Exit after the last data" is checked as "no data after exit", which `handle.ts:65` guarantees by dropping late data, so truncated output is invisible. The missing-program case demands `kind: 'exited'`, which bakes in node-pty's behaviour; a `portable-pty` adapter that reports `open-failed` would fail it. The Windows adapter has no contract check at all.

  Fix: two loopback drivers that run in the check, `unixPty` with a fake spawn and `windowsPty` with a fake `utilityProcess` wired to the real `ptyHost`. Cases to add: 1 MB of output then exit, compared byte for byte; a chunk ending in a lone high surrogate; `force` when `started` is false; one raw kill per mode; `write` before `started`; `resize(0, 0)`; listener dispose before and after exit; `shutdown()` with live handles; two handles never swap output; arguments with spaces and newlines.
- **The logic above the port is still main-process code.** Ownership, the 3 s + 1 s kill escalation, size-before-spawn and the 10 s release live in `terminals.ts` on module-level maps. Main also writes the localised exit notice into the data stream (`terminals.ts:125-126`), `terminal.exit` carries only `exitCode`, and the renderer keys on `-1000` (`TerminalPane.vue:347`). A Rust backend would need the text catalogue and a rewrite of this state machine. Put `PtyExit` into `terminal.exit`, let the renderer call `terminalNotice`, and move detach and escalation into a pure reducer in `src/shared` with a fixture table.

Also open: the Unix kill signals one pid, which through the login shell is the shell and not `claude`, so `force` can leave `claude` alive (inferred); the start terminal never escalates; on Unix the app does not wait for exits on quit. State tree-kill either as a guarantee or as an explicit non-guarantee, with a conformance case.

### 4.7 Decisions that still live in main

The guiding rule says decisions live in `src/shared`. Still in main: ticket numbering and naming (`workflow/write.ts:56-61, 196, 238-249`), the sunset note (`:452-453`), `readRepoConfig` and `repoConfigText`, `featureContents`, four setup functions, the explorer's preview classification, `startsProgram`, the delete block list, and the sort with `Intl.Collator('de')` (`explorer/entries.ts:15,52`), which a Rust backend cannot reproduce; sort in the renderer. In the adapters: gitdir and HEAD parsing, and the settings merge in `claude-data/settings.ts:42-105`.

### 4.8 Bytes over IPC (workstream E, unchanged)

Ticket 87 is not started. Until then the worst case is `canvas.files`: up to 50 previews of up to 20 MiB in one event, about 1 GiB held in main and cloned. An interim cap per event, or one event per file, is cheap and independent of the custom scheme.

## 5. Obsidian: how it is built and what to take from it

Obsidian is closed source. What follows rests on its developer docs, the public API typings (`obsidian.d.ts` 1.16.0), its blog, changelog and two Cure53 audit reports, and on statements by its developers. Where something is inferred or unknown, it says so. Sources are in §5.4.

### 5.1 The architecture in short

- **One TypeScript codebase, two runtimes.** Desktop runs on Electron, mobile on Capacitor, which means the system webview (WKWebView on iOS). The difference is hidden behind `DataAdapter`, an interface with vault-relative, normalised paths, implemented by `FileSystemAdapter` on desktop and `CapacitorAdapter` on mobile. `Platform` exposes capability flags. This is the existence proof for Minimap's guiding rule: when decisions live in the web layer and the backend is a thin file and OS layer, the same app runs on a Node backend and on a native bridge.
- **Layers above the adapter.** `App` owns `vault`, `metadataCache`, `workspace`, `fileManager`, `keymap`. `Vault` is the file API for everything the app shows, with caching and serialised operations; `Vault.adapter` is the raw layer, and the guidelines tell plugin authors to stay off it.
- **Lifecycle.** Everything that holds a resource extends `Component` (`load`, `unload`, `addChild`, `register`, `registerEvent`, `registerDomEvent`, `registerInterval`). One call tears a subtree down.
- **Files over app.** Vault settings are JSON files in `.obsidian/`; the metadata cache is rebuildable; notes are plain Markdown. Minimap's `.scratch/` tickets follow the same principle.
- **Node in the renderer.** Plugins `require('fs')` and `require('electron')`, so renderer code has Node access. Obsidian's own developers concede the cost: plugins cannot be sandboxed. Minimap's sandboxed renderer with one typed contract is the stronger design and must not be traded away.
- **On Electron versus Tauri** no statement by an Obsidian developer was found. They say they stay on Electron, and on mobile they carry engine workarounds (`Platform.isSafari`, regex features gated by iOS version), which is a preview of what WKWebView and WebKitGTK would cost Minimap.
- **On testing** almost nothing is public beyond "automated and manual tests across platforms and critical user paths" and the early-access channel.

### 5.2 Patterns to adopt

| # | Obsidian | Minimap today | Adopt |
|---|---|---|---|
| O1 | `Vault.process(file, fn)`: atomic read-modify-write as the default; the docs say to always prefer it over `read` + `modify`. For async work: read, compute, then `process` and compare inside. | `writeText(target, text, expect)` with a hash the caller computes; the editor and `saveCanvas` go around it (§3.2, §3.3). | `update(environment, entry, fn)` as the one write path, with a version token from the read, a mutex per target in the adapter, and a re-check at the rename. Minimap needs more than Obsidian here: Obsidian's "atomic" isolates writers inside the app, while Minimap shares its files with Claude Code agents, so the check has to hold against other processes and the write has to be crash-safe. |
| O2 | `Vault` above `DataAdapter`: callers pass normalised relative paths, never absolute ones; `normalizePath` on every user path. | Callers resolve to absolute paths and pass them back (§4.1). | Relative entries as the only currency across the file port; name hygiene inside `resolve`. This removes the check-to-use gap by construction and is what a Rust adapter needs. |
| O3 | `cachedRead` for display, `read` when you intend to write. | One read; staleness is handled per caller. | Name the two intents in the port (`readText` returns a version; a display read may be served from a cache later). Cheap now, and it documents which callers may be stale. |
| O4 | `Component` tree; the rule "anything you create must be released on unload". | Main has `WindowScope` and `Disposable`, which are good, but `compose` and `routeAll` drop their disposables. The renderer has five teardown idioms and no `effectScope` or `onScopeDispose`. | One ownership primitive per side: main returns a `Disposable` from `compose` and every route; the renderer gets `useWindowKey`, `followValue` and friends that dispose with their owner. |
| O5 | An explicit `App` root. The global `app` was deprecated in 1.3.5 and removed in 1.6.0, three years of cleanup. | Eight `provide…`/`init…` setters and 41 module-level state declarations in main. | Build the object graph in `compose` and pass it down. Do it before more features grow on the setters. |
| O6 | One command registry with stable ids and `checkCallback`. It feeds the palette, hotkeys, menus and, since 1.12, the CLI. | `shared/menu-keys.ts` has 11 commands with shortcuts; the native menu template, the renderer's context menus and `go-commands.ts` each define their own items; the session menu is built twice. | A command registry in `src/shared` (id, title key, shortcut, `enabled(state)`). The native menu, the in-app menus and the shortcut handler render from it. This also makes the deferred `MenuHost` cheap: under Tauri the menu becomes data plus an id sent back, not a re-model of Electron's menu options. |
| O7 | Deferred views, lazy library loaders, `onLayoutReady`, a built-in startup timer; "we spend a lot of time shaving off milliseconds". | The renderer has no dynamic import: 347 modules and one 2.59 MB entry chunk, with xterm, WebGL and vue-flow loaded before the first paint. Terminal timings are measured, startup is not. | Load `CanvasView` and the workflow configuration dialogs lazily; record a startup time; put a budget on the entry weight (§6.1). |
| O8 | Supply chain ("Less is safer"): every dependency pinned, the lockfile as the source of truth, no postinstall scripts, upgrades rare and reviewed like a new dependency, a delay between upgrade and release. | 17 exact pins and 21 ranges; `allowScripts` permits only node-pty, which is the same idea; two prereleases sit in the release path (node-pty beta, per ADR 0006, and electron-builder alpha). | Pin everything exactly; write the upgrade ritual down in a short doc; treat the electron-builder alpha as a tracked risk with an exit condition, as ADR 0006 does for node-pty. |
| O9 | A rebuildable cache with `changed` and `resolved` events; consumers re-read instead of trusting event payloads. | Callers already debounce and re-read on any watcher event. | Keep. Complete it with the "events may be lost" meaning of `rescan` (§4.5). |
| O10 | Debounced saves, a `quit` event that collects tasks, a hook for settings changed from outside. | The quit pipeline with ordered steps and limits matches this. | Keep; merge the question into it (§4.3). |
| O11 | CSS variables as the theming contract; "no hardcoded styling". | A lint test already guards design tokens and fixed text. | Keep. |
| O12 | Independent security audits; Cure53 found in 2024 that "most of the Electron anti-patterns were successfully avoided". | Sandbox, context isolation, deny-all permissions and a CSP are in place and asserted in E2E. Electron fuses are not set. | Set the fuses (§6.3). An audit is for later. |

### 5.3 What not to copy

- **Node and Electron APIs in the renderer.** It is the reason Obsidian cannot sandbox plugins.
- **Network requests without CORS for page code** (`requestUrl`). The 2023 audit found a high-severity CORS bypass.
- **DOM structure and globals as de facto API.** Obsidian 1.16.0 broke selectors when three panes changed their view type.
- **The webview's own storage for state that matters.** Obsidian's metadata cache lives in IndexedDB, and its CTO noted there is no way to force a flush. Under Tauri such storage also differs per engine and is bound to the page origin. Minimap has one instance: `SidePanel.vue:59,71` keeps state in `localStorage`. Move it to app data.
- **A shell that only updates by reinstall.** Electron security fixes in Obsidian 1.14.5 required users to reinstall. Not relevant until Minimap ships updates, but worth remembering when it does.

### 5.4 Sources

Developer docs: [plugin guidelines](https://docs.obsidian.md/Plugins/Releasing/Plugin+guidelines), [Vault](https://docs.obsidian.md/Plugins/Vault), [optimise load time](https://docs.obsidian.md/Plugins/Guides/Optimize+plugin+load+time), [defer views](https://docs.obsidian.md/Plugins/Guides/Defer+views), [pop-out windows](https://docs.obsidian.md/plugins/guides/pop-out-windows), [mobile development](https://docs.obsidian.md/Plugins/Getting+started/Mobile+development). API: [obsidian-api](https://github.com/obsidianmd/obsidian-api) (`obsidian.d.ts`, changelog). Blog and help: [Less is safer](https://obsidian.md/blog/less-is-safer/) (2025-09-19), [security](https://obsidian.md/security) with the Cure53 reports of 2023 and 2024, [data storage](https://obsidian.md/help/data-storage), [updates](https://obsidian.md/help/updates), [CLI](https://obsidian.md/help/cli), [changelog](https://obsidian.md/changelog/). Statements: [File over app](https://stephango.com/file-over-app); Hacker News comments by kepano on [Electron](https://news.ycombinator.com/item?id=32253636) (2022), on [performance](https://news.ycombinator.com/item?id=47198581) (2026) and on [sandboxing](https://news.ycombinator.com/item?id=48140569); forum posts by Licat on [plugins in the main context](https://forum.obsidian.md/t/security-of-the-plugins/7544/3) and on [IndexedDB flushing](https://forum.obsidian.md/t/unpractical-vault-load-time-for-large-vaults-on-mobile-indexeddb-transactions-are-not-flushed-to-disk/88470).

Not confirmed from public sources: the literal `nodeIntegration` and `contextIsolation` values, the watcher mechanism, whether writes go through a temp file, any settings-migration practice, performance budgets, the test setup.

## 6. Quality tooling

### 6.1 fallow

Run on 2026-12-08 with fallow 3.54.0 and fresh coverage from Vitest.

| Category | 2026-12-07 | Now |
|---|---|---|
| Unused files, exports, types, dependencies | 49 exports, 108 type exports | 0 of 1,027 files, 0 of 1,818 exports |
| Duplicate exports | 15 | 0 |
| Import cycles | not measured | 0 |
| Clone groups | 53 (1.9 % of lines) | 5 (84 lines, 0.1 %) |
| Functions above a threshold | 227 of 7,891 | 70 of 14,222 (9 critical, 18 high) |
| Maintainability index | 89.6 | 89.5 |

The cleanup tickets worked. What the remaining findings say:

- **Most of the 70 are a test gap, not a complexity problem.** 54 are at 0 % coverage with moderate complexity, which pushes CRAP over 30. Only a handful breach the cyclomatic or cognitive threshold on their own: `tests/pty/conformance.ts:68` (`runCase`, 28/25), `NewSessionDialog.vue` and `ReadingView.vue` templates, `history-keys.ts:24`, `view-history.ts:110`, `main/workflow/templates.ts:146`.
- **The untested code clusters in the shell.** In main: `ipc/routes/workflow.ts:120` (CRAP 156), `adapters/claude-data/jobs.ts:42` (156), `menu.ts:63` and `:54`, `sessions/index.ts:261` and `:96`, `claude-check.ts:47`, `quit.ts:90`, `ipc/routes/sessions.ts:32`. Coverage agrees: `main/app` 47 %, `main/ipc` 52 %, `main/sessions` 53 %, and `compose.ts`, `quit.ts`, `menu.ts` at 0 %. This is the code §4.3 calls untestable, seen from the other side.
- **In the renderer the list names the same files as §7:** `SessionTree.vue:275` (`navigate`, 0 % tested, CRAP 210), `TerminalPane.vue:325` (`attach`), `stores/workflow.ts:916, 1061, 154`.
- **Hotspots** (churn times complexity, six months): `stores/terminals.ts` (59 commits, 81 dependents, accelerating), `EnvironmentView.vue` (77 commits), `TerminalPane.vue`, `main/windows.ts` (30 dependents), `main/menu.ts`. fallow's first refactoring target is `stores/terminals.ts`.
- **Hidden coupling** (files that change together without an import, 95 pairs). Expected: the `de`/`en` catalogues. Worth acting on: `ArchiveList.vue` with `EndedList.vue` (86 %), `NewFeatureDialog.vue` with `NewTicketDialog.vue` (67 %), `TicketDetails.vue` with `TicketState.vue` (75 %). `main/index.ts` with `preload/index.ts` (80 %) is history from before the client seam and should fade.
- **The five clone groups are all menu and row markup** in `FolderSwitcher.vue`, `BoardNewMenu.vue`, `TicketStatusMenu.vue`, `SidePanel.vue` and `EnvironmentView.vue`; they disappear with the menu consolidation of §7.
- **Startup weight** (`fallow list --entry-weight`): the renderer entry loads 347 modules (1.6 MiB of source) eagerly and none deferred. `EnvironmentView.vue` keeps 1.0 MiB eager, of which `WorkflowView.vue` is 367 KiB and `CanvasView.vue` 160 KiB.
- **Security candidates** (`fallow security`, 17 items, none confirmed). The three HTML sinks are fed by markdown-it with `html: false` and by the highlighter, both escaped. The SHA-1 in `explorer/preview.ts:26` is a change marker, not a security function, but see §3.2 for where it is used as a write precondition. The ten "request forgery" items match the name `request(…)` of unrelated functions. The non-literal `require` in `adapters/node-pty/win32/process.ts:29` loads node-pty's own `package.json`.

Recommendations for fallow itself:

1. **Make it blocking with a baseline now** (`quality/13`). Dead code, cycles and duplicate exports are at zero and can block today with no baseline. For complexity and CRAP, block against the current 70 so the number can only fall; waiting for zero leaves the gate open while tickets 18–31 are worked off.
2. **Use `fallow audit --base <ref>`** as the per-change check in review and in the "before review column" rule of `CLAUDE.md`. It reports only what a change adds.
3. **Configure boundaries.** `fallow list --boundaries` reports "not configured". Zones for `shared`, `ports`, `adapters`, `app`, the main features and the renderer layers would check architecture in 0.1 s and close the gap that `eslint-plugin-boundaries` leaves for the `main` element (§4.3) and inside the renderer (§7).
4. **Put a budget on entry weight** with the tool's tolerance option, once the lazy loading of §5.2 O7 is in. It keeps startup from growing unnoticed.
5. **Clear the two false leaders.** `tests/pty/conformance.ts` and `scripts/scratch-migration/*.mjs` account for four of the nine critical findings. Simplify `runCase`; delete the migration scripts if the migration is done, or add them to `health.ignore` with the reason.

### 6.2 Lint and types

In place and good: `strict`, `noUncheckedIndexedAccess`, `exactOptionalPropertyTypes`; zero `any`, zero `@ts-ignore`, zero `eslint-disable` in `src`; boundary rules that are tested against real files.

Missing, by value:

1. **Type-aware lint.** `no-floating-promises`, `no-misused-promises` and `switch-exhaustiveness-check` are off. `src` has 163 `void f()` calls and 26 `switch` statements. The ordering risk named in the readiness plan (§1.4) is async code that no tool checks, and §3.5 shows two cases it would have caught. Turn it on with `projectService: true` and baseline the findings in the suppression file.
2. **Close the import-rule holes.** `no-restricted-imports` does not visit `import('…')` or type-position imports; add a `no-restricted-syntax` selector for `ImportExpression` and `TSImportType`. `no-restricted-properties` matches only a bare `window`; use `no-restricted-globals` with `checkGlobalObject` and add `alert`, `prompt` and `print`. Apply the Node-globals ban to `src/shared`.
3. **Cap the suppression list.** A test that pins `eslint-suppressions.json` to its 14 keys, so the documented regenerate command cannot grow it.
4. **A boundary for legacy main.** `main` must not import `adapters` (type imports allowed), baselined; `node:fs` and `node:child_process` only in adapters.
5. **Small flags:** `noImplicitOverride`, `noFallthroughCasesInSwitch`, `noPropertyAccessFromIndexSignature`. The `.mjs` files (E2E specs, driver, scripts) are not type-checked; `checkJs` with a `.d.ts` for the E2E `host` object would make that object the documented interface a Tauri driver has to implement.

### 6.3 Tests, CI and packaging

- **CI is the first thing to repair** (`infrastructure/03`). Once it runs: all E2E stages instead of the screenshot run that skips three of them (`infrastructure/12`), a Linux job with `xvfb`, and `test:pty` and `test:web`, which today run in no check at all.
- **`.only` guards.** `forbidOnly` in the Playwright config and `allowOnly: false` in Vitest. Vitest forbids `.only` only when `CI` is set, and gating is local today.
- **A coverage floor for the portable core.** Thresholds for `src/shared/**` (87 % now) and `src/main/ports/**`, so the part that survives a migration cannot erode.
- **Expected values as data.** The CLI and transcript recordings are fixtures, but their expectations are TypeScript (`tests/unit/shared/claude-cli.test.ts:27-36`). `expected/*.json` beside them lets `cargo test` reuse them. The read and write conformance tests use `vi.mock` and cannot be reused either. Fixtures sit in nine folders under four conventions; choose one.
- **Electron fuses.** None are set. Add `runAsNode: false`, `enableNodeOptionsEnvironmentVariable: false`, `enableNodeCliInspectArguments: false`, `enableEmbeddedAsarIntegrityValidation: true`, `onlyLoadAppFromAsar: true` to `electron-builder.yml` and assert them in the package smoke scripts.
- **Signing.** macOS is signed ad hoc without hardened runtime or notarisation, Windows is unsigned. Fine for a private build; a decision is due before a public release.

## 7. The renderer

The renderer is in good shape module by module: no leak was found, reactivity is sound (server snapshots in `shallowRef`), the pure modules have tests, and `FileExplorer.vue` with `explorer-keys.ts` is a model to copy. The cost sits in cross-cutting concerns without an owner.

1. **"What the main area shows" has no owner.** The primary half is four refs in `stores/terminals.ts:117-124`, the second half a union in `split-view.ts`, board state is in `stores/workflow.ts:205-207`, and the archive list is a local ref in `EnvironmentView.vue:78`. `use-view-history.ts:28-38` rebuilds a `View` union from eight fields and restores it by sequencing store calls. The stores return 105 and 113 members; `EnvironmentView` uses eight stores. Make `View` from `view-history.ts` the source of truth with a pure `next(view, event)` reducer, and let `terminals` keep terminal lifecycle only.
2. **No overlay registry and no window-key helper.** About 17 "open" flags across four stores, nine window `keydown` listeners with their own guards, eight probes of `document.querySelector('dialog:modal')`. The Esc bug in §3.6 is the result. One overlay stack fed by a shared dialog base, plus `useWindowKey`.
3. **No rule for backend access.** Stores hold 67 `api.…` references, components 79 (30 of 185 files). Stop, resume and rename go through a store, archive does not (`SessionTree.vue:544`); three workflow dialogs write directly. Rule: mutations go through stores, enforced by lint.
4. **Three notice systems,** one of which closes a notice by comparing its translated text (`stores/workflow.ts:1077`). One module with `{ id, kind, tone, action, ttl }`.
5. **Dialogs, menus and trees exist more than once.** Ten `<dialog>` hosts, of which eight are hand-rolled and four repeat a once-only `answered` flag. Three menu mechanisms (native through the API, `ContextMenu.vue`, `usePopupMenu`). Session-tree keys live in the component while file-tree keys are a pure module. "Latest wins" tokens are written by hand under five names. Converge on `ContextMenu.vue` and a command registry (§5.2 O6); native menus are also the expensive part under Tauri.
6. **Layering is convention.** ESLint sees the renderer as one element. It mostly holds, with four breaks: pure modules that import a store for one function (`session-picker.ts:2`, `session-switcher.ts:3`), a composable among pure modules, test helpers in `src` that import from `tests/` (`components/workflow/test-support.ts:9`), and a store holding DOM elements (`stores/terminals.ts:321`). The folder layout of spec.md §2.2 (`features/`, `ui/`) was not built. A move pays only with lint attached, and it moves 235 mirrored test files; fix the four breaks first and decide the move separately.
7. **Portability, beyond the plan's §F.** Three statements in §F are outdated: `-webkit-app-region` is used in 12 places, `structuredClone` in 3, and anchor positioning also in `TicketStatusMenu.vue` without a fallback. Add to the WebKit checklist: `popover="auto"`, `scrollbar-color`, `text-wrap: pretty`, `inert`, `dvh`, `overflow: clip`. There is no explicit `build.target`; electron-vite derives it from Electron's Chrome version. Set one when the minimum WebKit is decided.
8. **Accessibility, sampled.** Trees and native modals are right. Gaps: the virtualised file tree lacks `aria-setsize` and `aria-posinset`; `SessionPicker.vue:78` is a `role="dialog"` div without a focus trap; `MarkdownView.vue` has no reduced-motion rule.

## 8. Recommended order

Each wave improves the Electron app on its own, as in the readiness plan. The tickets (67, in `technik`, `codebase-quality`, `dateien`, `app-rahmen` and `terminal`) and their dependencies are listed in the plan [.scratch/architecture/specs/fundament.md](../../.scratch/architecture/specs/fundament.md).

| Wave | Content | Why first |
|---|---|---|
| **0. Repair** | §3.1 dead link; §3.2 atomic editor save; §3.3 writer re-check, mutex, fsync; §3.4 corrupt settings; §3.5 quit timeout and contained message handlers; §3.6 BOM, `dev:web` sample data; §3.7 flaky test. CI running again (`infrastructure/03`). | Data safety and visible bugs. Small, independent changes. |
| **1. Guardrails** | fallow blocking with baseline and `audit --base`; type-aware lint, baselined; import-rule holes; suppression cap; `.only` guards; coverage floor for `shared` and `ports`; Electron fuses; `test:pty` and `test:web` in `check:full`. | Everything after this is larger refactoring; the gates should hold before it starts. |
| **2. Real seams** | File port: relative entries, `{ text, version }`, `update`, closed failure reasons, injected through `compose` (§4.1, O1–O3). PTY and transport conformance against the real adapters (§4.4, §4.6). Typed fake transport that validates against the contract. `WindowRegistry` port; identity by `page.id` everywhere; question as the first step of the quit pipeline (§4.3). | These decide whether a Rust backend can be accepted by tests. |
| **3. Composition and contract** | `compose(parts, shell)` returning a `Disposable`, no service-locator setters (O5). Output and event schemas per area, with a revised ADR 0002 (§4.4). `followValue` and a revision counter. `PtyExit` in the exit event; terminal escalation as a pure reducer (§4.6). Remaining decisions from main into `src/shared` (§4.7). | Needs wave 2's ports; makes the shell testable, which also clears most of fallow's main-process findings. |
| **4. Renderer** | `View` reducer as the owner of the main area; overlay stack and `useWindowKey`; one notices module; command registry feeding native and in-app menus (O6); lazy `CanvasView` and workflow dialogs with an entry-weight budget (O7); the four layering breaks. | The renderer survives a migration unchanged, so this pays in every future. It can run in parallel with waves 2 and 3. |
| **Decisions for a human** | `architecture/49`, `90`, `91` as before. New: whether the editor's save may replace the inode (§3.2); whether tree-kill is a guarantee (§4.6); the renderer folder move (§7.6); signing before a public release (§6.3). | |

Two ADRs are missing and worth writing with wave 2 and 3: one for the guiding rule itself (main as a thin I/O layer behind ports, decisions in `src/shared`), which today lives only in a review document, and the revision of ADR 0002.

Corrections to make in [tauri-readiness.md](tauri-readiness.md): 131 contract entries instead of 121; 14 change kinds instead of 15; §F's "no `app-region`, no `structuredClone`"; tickets 81 and 93 are implemented but carry no `stage` line; ticket 94's status and stage contradict each other.

## 9. What to keep, and the limits of this review

Keep as it is:

- One `window.minimap`, lint-enforced; no channel string outside `src/shared/contract`; `ipcRenderer` only in the preload.
- The router: sender check and schema before every handler, the received value never logged. `eventHub` with copy-on-dispatch.
- The structural `Page` port with `publish` as the only `send`; `WindowScope` and `windowQuestions` as the one cancellation mechanism.
- `quitPipeline` (order, single exit, per-step limit) and the pure `window-lifecycle.ts` and `quit-drain.ts`.
- `PtyExit` as facts with `terminalNotice` in shared; strings instead of bytes; no pid across the port; `outputBatcher` with injected timers.
- `containsPath` with a platform parameter and its table; `resolve`'s rule and `resolve.json`; `factsNeeded` and `applyTicketChange`; `WatchRule` as data; `claudeDefaults` with fixtures.
- The three host ports with thin adapters and no Electron option types.
- Hash-based ticket writes with reapply or discard and no optimistic state.
- The lint tests for fixed text and design tokens; the E2E runner that treats a flaky case as failed.

Limits:

- Everything ran on Linux. Nothing was run on Windows or macOS, and no E2E stage was run; statements about E2E come from ticket comments.
- Findings marked "inferred" (the Esc bug, the attach across a reload, `force` leaving `claude` alive, the NTFS fold, the alternate data stream) follow from reading the code and were not reproduced.
- The Obsidian section rests on public material. Its internals (process settings, watcher, write path, tests) are not public, and no statement about Tauri was found.
- The Tauri ecosystem facts of the readiness plan (§6 there) were not checked again.
