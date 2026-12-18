# Tauri readiness: review and refactoring plan

Corrections of 2026-12-08 (counts and claims re-checked against the code, ticket `architecture/51`): see [foundation-review.md](foundation-review.md), section 8.

Status: second review, 2026-12-08, against commit `f29752e`. It replaces the first version from the same morning, which was written before the in-app quit question (`app-rahmen/27`), the codebase-quality module splits and the E2E rework were merged. Six reviewers checked every item of the first version against the code and against primary sources for the Tauri ecosystem.

It builds on [spec.md](spec.md) (target architecture, phases 0–7) and does not replace it. [ADR 0001](../adr/0001-electron-statt-tauri.md) (Electron instead of Tauri) still stands. This plan does **not** decide on a migration. It lists what to do now, inside Electron, so that a later move to Rust + Tauri 2 is a backend swap rather than a rewrite. Every ticket improves the Electron app on its own; none contains Tauri or Rust code.

The tickets are in `.scratch/technik/issues/` (47–91); the plan with the waves is [.scratch/architecture/specs/tauri-readiness.md](../../.scratch/architecture/specs/tauri-readiness.md). Ticket numbers below are `technik/NN`.

## 1. Verdict

Minimap is in better shape for this than most Electron apps, and the first version's verdict holds:

- The renderer has no `electron`, `node:*`, `process` or `require` imports. Everything goes through one `window.minimap` object typed by `src/shared/contract`. No channel is used outside the contract: the only `ipcRenderer` calls are in `src/preload`, and the only `webContents.send` is in `src/main/ipc/publish.ts:9`.
- The contract has **128** entries (60 request, 28 message, 40 event; counted as the entries of the area objects in `src/shared/contract`, the three per-session terminal listeners in `index.ts` not included), all plain JSON apart from four places where image bytes cross (§3 E).
- `Failure {kind, message}` and `{ok, failure}` results are plain JSON.
- Many decisions were already pulled out of Electron-bound modules and are structural, with no Electron import: `publish.ts`, `router.ts` (`RouterIpc`), `window-scope.ts`, `page-health.ts`, `window-lifecycle.ts`, `quit-drain.ts`, `clipboard-paste.ts`, `window-title.ts`, `window-state.ts`, `attention.ts`, `window-guards.ts`, `permissions.ts`, `app-page.ts`.
- The Agent SDK does not force a Node sidecar. Minimap calls only `listSessions()`, `renameSession(id, title, {dir})` and `archiveSession(id, {dir})`, from one file (`src/main/adapters/claude-data/index.ts:7`). All three are file operations under `~/.claude` (scan the JSONL transcripts; append a `custom-title` line; write an `archived.json` mark). There is no official Rust SDK, only TypeScript and Python.
- Nothing to port for: custom protocols, partitions, `powerMonitor`, `safeStorage`, auto-update, crash reporter, deep links, tray. No git binary is run; git state is read from files.

The cost sits in five places:

1. **Electron is scattered in main.** 47 non-test files in `src/main` import `electron`. 19 of them import it for types only. 19 files use `WebContents` as an identity key (equality, Map/Set/WeakMap key, or through `scopeOf`).
2. **PTY.** node-pty is imported by four files, two of them outside any adapter (`terminals.ts`, `start-terminal.ts`). The Windows helper injects localized error text into the data stream, and the two callers use different graceful signals. On the Rust side `portable-pty` is still 0.9.0 (2025-02-11), with a Windows `kill()` fix merged but unreleased. This remains the main risk named in ADR 0001.
3. **File I/O mixed into domain logic.** Five temp-file-then-rename sites with two retry policies, a sixth non-atomic write mode in the editor, seven different "resolve and check containment" variants, five direct `chokidar.watch` call sites, 17 `node:fs` imports in feature folders.
4. **Ordering assumptions.** Electron keeps `send`, `invoke` and events on one ordered pipe and registers listeners synchronously. Seven contracts rely on "subscribe first, then request", and several messages rely on arrival order. Tauri guarantees neither.
5. **E2E is bound to Electron.** 105 cases launch through `_electron.launch`; 84 direct `main(...)` evaluations and 8 `mockMain` uses reach into Electron, most of them for native menus (about 26) and the clipboard (about 21), not dialogs.

## 2. Guiding rule

> **Make the Rust backend a thin I/O layer.** Decisions live in TypeScript in `src/shared` (or the renderer). Main only reads, writes, watches, spawns and talks to the OS, behind ports with plain-JSON signatures.

Each port gets language-neutral fixtures (JSON tables, input → expected) so that a later Rust implementation is checked against the same cases with `cargo test`.

## 3. Workstreams

Effort: S < 1 day, M a few days. Each row names its ticket. "Changed" says what differs from the first version of this plan.

### A. Renderer ↔ main boundary

| Ticket | Change | Changed versus the first version |
|---|---|---|
| 47 | Copy in `TakeOverHint.vue` through `api.clipboard.writeText`; remove the page's last permission (`clipboard-sanitized-write`). | `api.clipboard.writeText` already exists (security/02). Only one `navigator.clipboard` call is left. |
| 48 | `app.openExternal({url})` instead of four `window.open` calls; the window-open handler denies everything. | Line references corrected. |
| 49 | In-app question instead of `window.confirm` when leaving a canvas. | Follows ADR 0011. |
| 50 | Lint: no `window.open`, `window.confirm`, `navigator.clipboard`, `electron` or `node:*` in the renderer; no Node globals. | Found a lint bug: the renderer block's `no-restricted-properties` replaces the `process.platform` rule for renderer files. |
| 63 | **Client seam** `createApi(transport)` in `src/shared/contract/client.ts`, with one synchronously registered dispatcher per event channel. | The seam now also fixes the subscribe ordering (§1.4). `boot` values come from the transport. |
| 64 | Every failure from main carries the marker, including rejected inputs; `remoteFailure(error)` decodes it on the renderer side. | **Design corrected.** A typed error class built in the preload cannot work: `contextBridge` copies errors and drops the class, so `instanceof RemoteFailure` would never hold. Rejected inputs are rethrown without the marker today (`router.ts:80-83`), so the prefix regex has to stay for foreign errors. |
| 58 | `null` instead of `undefined` in four contract values, with a type-level test. | One of the four is an event (`git.ts:11`), not an output. |
| 59 | A test that every request and message has a handler. | 13 `route*` functions, wired in `compose.ts`. |
| 60 | Three camelCase channel names to kebab-case, with a test for the channel-name pattern. | Three names, not one. |
| 89 | **Decision:** file drop under Tauri. | **Not a refactor.** Path-based OS drops need Tauri's native drag-drop handler, which (per Tauri's docs) disables HTML5 drag and drop inside the webview on Windows. Minimap has five in-app drags and one drop zone that reads the bytes of dropped files. |

Not ticketed, only when a migration is concrete: a `wireName(channel)` mapping (Tauri event names allow alphanumerics and `-/:_`, no `.`), the contract manifest (`contract.json`, codegen), and a FIFO for messages in the Tauri transport. A per-terminal `seq` (first version, A10) is dropped: it would not cover `canvas.show` → `canvas.watchFiles`, `explorer.showFolders` or `app.setSidebarWidth`, whose order matters as well. The ordering fix belongs in the client (ticket 63) and in the future Tauri transport.

### B. Window identity and the Electron shell

| Ticket | Change | Changed versus the first version |
|---|---|---|
| 51 | One paths and app-info module (`app-files.ts`); `settings.json` defined once. | 16 `app.getPath` call sites in 14 files, not 11. Five files each define their own `settings.json` path. |
| 52 | `broadcast(entry, value)` in `ipc/publish.ts`, replacing four `getAllWindows` loops. | |
| 65 | Lint ratchet: `electron` importable only from `src/main/app/**` and `src/main/adapters/electron/**`, with today's files in a suppression list that shrinks. | New. |
| 66 | **Structural `Page` port** that `WebContents` already satisfies: `{ id; send(channel, ...args); isDestroyed(); isCrashed(); isLoading() }`. | **Design changed.** The first version's `PageRef { id; send; alive }` missed the readiness checks and, more importantly, object identity: ownership compares objects today, so a wrapper built per IPC call would break every claim silently. A structural type lets each file switch on its own with no runtime change. |
| 67 | `leave.ts` onto `windowQuestions` (it re-implements the mechanism and does not cancel on reload). | New. |
| 68 | The six watchers take `Page`. | |
| 74 | Ownership keyed by `page.id` instead of object identity. | New; makes any later wrapper safe. |
| 75 | Window registry by page; routes on `Page`; `AppRouter` sender type flips last. | |
| 72 | **One quit pipeline.** | **New finding:** `compose.ts:172` and `diagnostics.ts:98` each cancel `will-quit` and call `app.quit()` on their own, on top of the async `before-quit` guard. Tauri's `ExitRequested` needs one ordered pipeline too. |
| 84 | `DialogHost`, `ShellHost`, `ClipboardHost` with plain-JSON signatures, adapters in `src/main/adapters/electron/`, injected through `host-parts.ts`. | Reduced from six host ports to three. |
| 90 | **Decision:** what to do with the Electron-only features (renderer crash recovery, permission handlers, `contentTracing`, the remaining system dialogs). | |

Not now: `MenuHost` and `WindowHost`. They would re-model `MenuItemConstructorOptions`, roles, accelerators, window creation and attention as own data. That costs a lot and gives the Electron app nothing; `tests/unit/fake-window.ts` already covers testability. Menu roles carry real behaviour (zoom, reload, DevTools, edit roles: `menu-template.ts:162-225`) that becomes custom items under Tauri.

### C. Terminal / PTY

How it works today, where it matters for the port:

- **Data** is always a string (node-pty decodes UTF-8). Unix publishes each chunk unbatched; the Windows helper batches (first chunk immediately, then every 5 ms) and holds back a trailing high surrogate.
- **Input and resize** are ordered `send` messages. A resize before the PTY exists is stored and applied at spawn.
- **No flow control and no acknowledgement channel.** `pause`/`resume` are never called. This was measured and deliberately not built (`terminal/10`, ADR 0008); the decision is open in `terminal/21`.
- **Kill:** detach sends SIGHUP, the start terminal sends SIGTERM, SIGKILL follows after 3 s (only after the PTY has started). On Windows the first kill closes the pseudo console and any later kill terminates that one pid. There is **no process-tree kill and no Job Object** anywhere.
- **Exit:** the Windows adapter writes localized error text as fake data before the exit event (start failed, open failed, connect timeout, helper lost with exit code −1000).
- **No scrollback in main.** A new attach spawns a fresh `claude attach`, which repaints.

| Ticket | Change | Changed versus the first version |
|---|---|---|
| 53 | `PtyPort` (signature below) and a Unix node-pty adapter; `terminals.ts` and `start-terminal.ts` stop importing node-pty. | **Signature revised**, see below. |
| 69 | The Windows helper moves behind the port; exits become facts, the localized texts move to a pure `terminalNotice(exit)` in `src/shared`; lint: node-pty only under `src/main/adapters/node-pty/**`. | |
| 70 | One pure output batcher and the start-marker filter in `src/shared`, used on all platforms. | Batching only; flow control is not scheduled. |
| 81 | PTY conformance suite, run against a fake and against real node-pty. | |
| 62 | Launch rules and the DA1 prologue as JSON fixtures. | |
| 91 | Windows sign-off for 69, 70 and 81 (needs a Windows machine). | |

```ts
// src/main/ports/pty.ts: no node-pty, no electron
export interface PtySpawnRequest {
  file: string; args: readonly string[]; cwd: string
  env: Record<string, string>; cols: number; rows: number
}
export type PtyExit =
  | { kind: 'exited'; code: number; signal?: number; beforeOutput: boolean; killed: boolean }
  | { kind: 'open-failed'; error: string }
  | { kind: 'start-timeout' }
  | { kind: 'host-lost' }                       // helper or runtime died
export interface PtyHandle {
  /** true: running; false: never started. Always settles. */
  readonly started: Promise<boolean>
  write(data: string): void                     // no-op after exit
  resize(cols: number, rows: number): void      // never throws
  /** The first call per mode wins; 'force' waits for started; idempotent. */
  kill(mode: 'hangup' | 'terminate' | 'force'): void
  onData(cb: (text: string) => void): Disposable   // whole code points, may be batched
  onExit(cb: (exit: PtyExit) => void): Disposable  // exactly once, after the last onData
}
export interface PtyPort {
  spawn(req: PtySpawnRequest): PtyHandle
  warmUp(): void
  readonly waitsForExitsOnQuit: boolean
  shutdown(): void
}
```

What changed in the signature and why:

- **Three kill intents, not two.** `attach` uses SIGHUP and the start terminal SIGTERM. `canSignalTerminalProcess` disappears into the adapter.
- **`started` is `Promise<boolean>`** and always settles, so timings and the kill timer can tell a start from a failure.
- **Exit carries facts, not text** (`beforeOutput`, `killed`, `start-timeout`).
- **Strings, not bytes.** The first version's "bytes instead of strings" (C3) is rejected: the start-marker filter, the session-ID parser in `start-terminal.ts`, the timing recorder and the renderer's screen reader all need decoded text, so bytes would push decoding back into main. The port guarantees instead that chunks are never split inside a code point.
- **No `pause`/`resume` in v1.** There is no consumer. If `terminal/21` decides for flow control, it sits above the port: a `terminal.ack` message from the xterm write callback, accounting in TypeScript, and `pause`/`resume` added to the port then.
- **No pid, no `termName`** across the port.

A `portable-pty` adapter could implement this: `MasterPty::resize`, a reader thread with a streaming UTF-8 decoder, drop-the-master for hangup and terminate on Windows, `TerminateProcess` for force. `host-lost` would never occur. A tree kill would need an explicit Job Object; it is not required today either.

Still valid: **do not build spec 7.2** (`@xterm/headless` in main) while a migration is possible. The screen model would live in the backend and would have to be rewritten.

### D. Domain logic: functional core, I/O shell

| Ticket | Change | Changed versus the first version |
|---|---|---|
| 54 | **Path containment as a pure function with a platform parameter**, with a JSON table. | **Security finding**, see below. |
| 55 | Five pure modules move to `src/shared` unchanged (309 LOC). | The first version said seven modules and 790 LOC. `setup/plan` needs the hash injected (77); `session-list` needs pure containment and its cache split out (78). |
| 56 | Pure CLI parsers to `src/shared`; `stripVTControlCharacters` (`node:util`) replaced by a regex with an equivalence test. | |
| 57 | **One text writer** behind `ports/environment-files.ts`: `writeText(target, text, expect)` with `expect` = `{sha256}`, `'absent'` or `'any'`, one retry policy. | **Two findings.** `writeSunsetSpec` (`workflow/write.ts:693-706`) replaces `spec.md` unconditionally after its read: a lost update. And the first version missed the editor's in-place save (`explorer/save.ts:91-150`, not atomic, sha1 over the first 1 MiB) as a separate write mode. |
| 71 | Resolve and read through the port; workflow and setup stop importing from `explorer/*` and `node:fs`. | Seven resolve variants to unify. |
| 76 | Pure ticket changes: `factsNeeded(change)` and `applyTicketChange(ticket, text, change, facts, config, language)` in `src/shared/workflow`, with JSON fixtures for all 14 change kinds. | Checked: there is no read-after-decide loop, so the split is possible. |
| 77 | One module for line endings, BOM and hashing; `setup/plan` to shared. | **New finding:** three line-ending/BOM implementations that disagree, and three hash schemes. |
| 78 | `session-list` to shared. | |
| 79 | Pure `claudeDefaults(files, variables, model)`; the gitdir lookup reuses `GitFiles`. | **New finding:** the duplicated gitdir parsers disagree (`\s*` can cross a newline in `settings.ts`, `[ \t]*` in `git/branch.ts`). |
| 73 | App-data store port; one `settings.json` definition for its six writers. | |
| 80 | `FileWatcher` port with data rules instead of callbacks, and a `rescan` event that replaces four 2 s retry loops. | Five `chokidar.watch` sites, not four. No caller relies on chokidar's atomic coalescing; all debounce and re-read. |

**Path containment (ticket 54).** `isInside` (`src/main/folders.ts:30-34`) folds NFC on every platform. On Linux and NTFS, a folder name in NFC and the same name in NFD are two different folders, so a symlink inside the environment that points at the sibling with the other normalization counts as "inside". The folding was added for matching a session's `cwd` to an environment, which is a matching rule, not a security check. The ticket splits the two: `containsPath(root, candidate, platform)` (exact on posix, case-folded on win32, NFC on darwin) and a lenient `cwdMatches`. This matters for Rust as well: `Path::strip_prefix` is case-sensitive and `canonicalize` returns `\\?\` paths on Windows.

Not now: flattening the `ClaudeData` transcript index (8 methods, mixed sync and async) collides with `sessions/44`; decide that ticket first. No clock port: Vitest fake timers cover it.

### E. Images and large payloads

Bytes cross IPC in four places, not three: the `preview.update` event (images up to 20 MB), the `canvas.files` event (**up to 50 previews in one event**), the `workflow.ticketImage` output, and ticket creation (up to 5 × 10 MB as input). Under Tauri, events are always JSON, so the two events are the worst case.

| Ticket | Change |
|---|---|
| 87 | Serve images through a custom scheme (`protocol.handle` now, `register_uri_scheme_protocol` later) that resolves only inside the environment. SVG needs a sandboxing header. Blocked by `dateien/15`, which adds a `minimap-preview:` scheme: register both in one place. |

### F. Renderer and webview portability

Tauri uses WKWebView on macOS and WebKitGTK on Linux. A Chromium runtime (`tauri-runtime-cef`) exists only in the Tauri 3 alphas and has open crash and focus bugs, so this work keeps its priority.

| Ticket | Change |
|---|---|
| 86 | Color picker fallback without CSS anchor positioning (Safari supports it fully only from 27; WebKitGTK status unknown). |
| 82, 85 | A `vi`-free fake transport and a `dev:web` smoke test in Chromium and Playwright WebKit. |

Stand user-interface/08 (2026-12-09). Chromium-spezifisch oder neu in WebKit, unter WebKit zu prüfen:

- CSS Anchor Positioning (`anchor-name`, `anchor()`, `position-try-fallbacks`): in `workflow/ConfigColorPicker.vue` und `workflow/TicketStatusMenu.vue`. Beide setzen ohne Unterstützung (`CSS.supports('anchor-name', '--a')` ist false) die Position in px über `anchor-placement.ts`; `tests/lint/anker-mit-rueckfall.test.ts` lässt keine Datei mit Anker-CSS (`anchor(`, `anchor-name`, `position-anchor`, `position-area`) ohne Aufruf des Helfers zu (Textprüfung je Datei, Kommentare ausgenommen). Der Rauchtest in `tests/web/smoke.web.mjs` öffnet das Statusmenü in Chromium und Playwright-WebKit; Playwright-WebKit kennt `anchor-name`, daher erzwingt der Test den Rückfall dort mit überschriebenem `CSS.supports`. Geprüft ist damit die Lage des Menüs im Rückfall, nur unter Playwright-WebKit auf Linux; Safari, WKWebView und WebKitGTK sind nicht geprüft.
- `popover="auto"` (`ConfigColorPicker.vue`), `scrollbar-color` (`App.vue`, `EnvironmentView.vue`), `text-wrap: pretty` (`ReadingView.vue`), `inert` (`TitleBar.vue`, `TerminalPane.vue`, `EnvironmentView.vue`), `dvh` (`FileSearch.vue`), `overflow: clip` (`App.vue`, `EnvironmentView.vue`).
- `-webkit-app-region`: 12 Zeilen in 11 Dateien unter `src/renderer` (Zieh- und Nicht-Zieh-Bereiche von Titelleiste und Panes). Ein Electron-Merkmal, kein WebKit-Standard.
- `structuredClone`: 3 Aufrufe, alle in `workflow/WorkflowConfigDialog.vue`.
- Nicht gefunden: `userAgentData`, `showOpenFilePicker`.
- Auf älterem WebKitGTK zu prüfen: `@container`, `:has()`, `color-mix`, `scrollbar-gutter`, `<dialog>.showModal`. Der Terminal-Renderer je Engine (WebGL unter WebKit ist riskant: Tauris Dokumentation warnt, dass WebGL unter Linux still auf einem Software-Rasterizer landen kann, und xterm.js #5816 meldet kaputtes WebGL in einer Safari-26.5-Beta) wird erst gemessen, wenn eine Migration konkret wird.
- Build-Ziel: `electron.vite.config.ts` hat kein `build.target`; electron-vite leitet `chrome<N>` aus Electron ab. Ein ausdrückliches Ziel kommt erst, wenn das kleinste WebKit feststeht. `lib: ES2023` in `tsconfig.web.json` bleibt die Grenze für JS-APIs.

Migration-time notes, no ticket: the meta CSP `default-src 'self'` (`index.html:7`) would block Tauri's `ipc:` fetches; page identity assumes `file://` (`main/app-page.ts:19`).

### G. Tests and tooling

| Ticket | Change | Changed versus the first version |
|---|---|---|
| 61 | Run the real SDK `listSessions` against a fixture home and snapshot the result as `expected/*.json`. | Verified: `read-model.test.ts:12` mocks the SDK, so the real listing has no coverage outside E2E. The "project-folder encoding" table is dropped: the SDK does the encoding, Minimap does not. |
| 83 | E2E driver layer: specs call `host.menu`, `host.clipboard`, `host.mockDialog` and never `main(...)`. | Menus and clipboard dominate, not dialogs. |
| 82 | Split `tests/unit/fake-api.ts` into a `vi`-free transport fake and a Vitest wrapper. | The fake is shared by 77 renderer test files, not "mocked in 27 tests". |
| 85 | `dev:web` smoke with static fixture data. | **Scope cut.** A fake backend rich enough to replace E2E would be a second implementation of main that drifts. Browser mode is a WebKit smoke and a visual dev target, not an E2E replacement. |
| 88 | CI runs only the `fake` E2E stage; add `real`, `sprache`, `englisch`. | New. |

Linux CI is `infrastructure/08` (existing). Note that it covers Electron on Linux, which is Chromium, not WebKitGTK.

## 4. Order

The plan file lists the waves with their tickets. In short:

1. **Seams that cost little and pay off today:** hidden channels into the contract (47–50), paths (51), broadcast (52), the PTY port (53), path containment (54), pure modules (55, 56), the text writer (57), contract hygiene (58–60), fixtures (61, 62).
2. **Transport, pages, PTY on Windows, file port:** 63–73.
3. **Ownership and the rest of the functional core:** 74–82.
4. **Hosts and browser mode:** 83–86.
5. **Blocked or for a human:** 87 (after `dateien/15`), 88 (CI), 89 and 90 (decisions), 91 (Windows sign-off).

## 5. What a migration would then look like

With waves 1–4 done, there are two clean paths. Both reuse the renderer, `src/shared` and all fixtures unchanged:

- **Step by step: Tauri shell plus Node sidecar.** Rust handles windows, menus, dialogs and the PTY. A Node sidecar keeps the existing router and domain I/O, and Rust forwards `invoke` to it. This works because `RouterIpc` is an interface and everything is JSON. Tauri's docs bundle the sidecar with `@yao-pkg/pkg`. The shell plugin kills sidecars on a normal exit (the first version said it does not); a crash is likely not covered, so the quit pipeline (72) should still end it.
- **Directly: full Rust backend.** Implement the ports and make the conformance suites green. The SDK's three file operations get reimplemented, with the snapshots from ticket 61 as the reference.

The PTY remains the deciding risk either way. With 53, 69 and 81 in place, that risk can be measured on its own, without touching the app: a small Rust prototype against the PTY conformance suite on Windows. That should come before any "go" decision and update ADR 0001.

## 6. Ecosystem facts (checked 2026-12-08)

| Topic | Fact | Source |
|---|---|---|
| Tauri | `tauri` and `@tauri-apps/api` 2.13.0 (2026-11-28). Tauri 3 exists as alphas only (`3.0.0-alpha.6`, 2026-11-06), with the webview runtime as a swappable crate. No roadmap post found. | crates.io, npm, GitHub releases |
| CEF runtime | `tauri-runtime-cef` 3.0.0-alpha.7, v3 only; open bugs include 100 % CPU when idle on Linux and an access violation at exit on Windows. | crates.io, tauri-apps/tauri issues |
| `portable-pty` | Still 0.9.0 (2025-02-11). The Windows `kill()` fix (commit `8afe0ad`, 2026-06-07) is merged but unreleased (wezterm #8338). Other open Windows issues: #7025, #6783, #7782. | crates.io, wezterm issues |
| PTY plugin | No official Tauri PTY plugin. Community `tauri-plugin-pty` 0.3.1 depends on `portable-pty` 0.9.0, README says "Developing!". | plugins-workspace, crates.io |
| PTY alternatives | `pty-process` 0.5.4, `alacritty_terminal` 0.26.0, `winpty-rs` 1.0.8, `rust-pty` 0.6.1; `conpty` 0.7.0 is stale. Platform coverage not checked. | crates.io |
| IPC | Return values are JSON-serialized; `tauri::ipc::Response` and raw-byte channels exist for binary data. Channel messages are ordered (indexed, buffered on the JS side). No concurrency guarantee for `invoke`. Event names: alphanumerics plus `-/:_`. | v2.tauri.app, tauri source |
| Testing | `tauri-driver` 2.2.0 has no macOS support. `@wdio/tauri-service` 1.5.1 covers macOS through an embedded WebDriver server. Playwright has no Tauri support (#15404 closed). | v2.tauri.app, npm |
| Dialogs | plugin-dialog `message` allows three fixed button shapes (Ok; Ok/Cancel; Yes/No/Cancel). | plugin source |
| Clipboard | plugin-clipboard-manager reads text, image and HTML; no file lists. | plugin source |
| Permissions | `on_permission_request` exists on the webview builder. No crash or unresponsive hook was found (not searched exhaustively). | tauri source |
| File watching | `notify` 9.0.0 (2026-11-21); `tauri-plugin-fs` 2.8.0 has a `watch` feature on it. Initial scan, ready signal, depth and ignore rules were not checked; the watcher port (80) names them explicitly either way. | crates.io |
| Type sharing | `tauri-specta` and `specta` have only release candidates for v2 (`2.0.0-rc.29`, `2.0.0-rc.28`). `typify` 0.10.2. | crates.io |
| Agent SDK | TypeScript and Python only; other languages run the CLI as a subprocess. | code.claude.com/docs |
| Node sidecar | Tauri's guide uses `@yao-pkg/pkg`. | v2.tauri.app/learn/sidecar-nodejs |

## 7. Appendix: Electron API inventory

| Electron API | Where | Tauri 2 | Effort |
|---|---|---|---|
| `requestSingleInstanceLock`, `second-instance` | `app/compose.ts:78,183` | plugin-single-instance | S |
| `whenReady`, `activate`, `will-quit`, `before-quit` with `preventDefault` | `compose.ts:187,172`, `window-lifecycle.ts`, `quit.ts:111`, `diagnostics.ts:98` | `RunEvent::Ready/Reopen/ExitRequested` | M (one pipeline, ticket 72) |
| `app.getPath` (16×), `getVersion`, `isPackaged`, `process.versions.electron` | 14 files (ticket 51) | `PathResolver`, `package_info` | S |
| `setAppUserModelId` | `index.ts:10` | bundle identifier | S |
| `getPreferredSystemLanguages` | `language.ts:34` | plugin-os `locale()` (one locale) | S |
| `nativeTheme.themeSource` | `compose.ts:167` | `set_theme` | S |
| `BrowserWindow` (create, `fromWebContents`, focused, all) | `windows.ts:57,145,151`, `ipc/sender.ts:16`, `menu.ts`, `quit.ts`, `routes/clipboard.ts:12` | `WebviewWindowBuilder`, window labels | M |
| `will-navigate`, `setWindowOpenHandler` | `windows.ts:82,108` | `on_navigation`, `on_new_window` | S–M |
| `web-contents-created` | `ipc/window-scope.ts:95` | window events | S |
| `render-process-gone`, `unresponsive` | `page-health.ts`, `windows.ts:87`, `window-scope.ts:103` | none found: native webview hooks only | L |
| `senderFrame` / main-frame check | `ipc/sender.ts:14` | capabilities per window label | M |
| `setPermissionRequestHandler` / `CheckHandler` | `compose.ts:188,192` | `on_permission_request` | S–M |
| `utilityProcess.fork` (PTY helper) | `windows-pty.ts` | not needed (Rust threads) | M |
| `dialog.showMessageBox` (six callers) | `message-box.ts:9` | plugin-dialog `message`: three fixed button shapes | M |
| `showOpenDialog`, `showErrorBox` | `open-environment.ts:121`, `compose.ts:205` | plugin-dialog | S |
| `Menu` app menu, roles, accelerators, enable toggles | `menu.ts:43,108`, `menu-template.ts:162-225` | `tauri::menu`; zoom, reload, DevTools and edit roles become custom items | M |
| `Menu.popup` | `session-menu.ts`, `explorer/context-menu.ts` | `popup_menu` | S |
| `browser-window-focus` | `menu.ts:148` | window focus events | S |
| `clipboard.readText/writeText` | `routes/clipboard.ts:17,19,22`, `explorer/context-menu.ts:56` | plugin-clipboard-manager | S |
| `clipboard.read()` (image, file list) | `clipboard-paste.ts` (core already structural) | image yes; file lists need a custom command | M |
| `shell.openExternal/openPath/showItemInFolder` | `windows.ts:108`, `menu.ts:79`, `open-entry.ts:93,96`, `context-menu.ts:54` | plugin-opener | S |
| `shell.trashItem` | `ipc/routes/explorer.ts:25` | `trash` crate | S |
| dock badge and bounce, `flashFrame`, overlay icon, `setProgressBar` | `attention-window.ts`, `quit.ts:41` | `set_badge_count`, `request_user_attention`, `set_overlay_icon`, `set_progress_bar` | S |
| `screen.getAllDisplays().workArea` | `window-state-store.ts:24` | `available_monitors`, plugin-window-state | S |
| `contentTracing`, `getAppMetrics` | `diagnostics.ts:37,57,92` | none (`sysinfo` covers part) | M |
| `contextBridge`, `ipcRenderer`, `webUtils.getPathForFile` | `src/preload/*` | `invoke`/`listen`/`Channel`, init script, `onDragDropEvent` (ticket 89) | M |
| `webContents.send` | `ipc/publish.ts:9` (single choke point) | `emit_to` / `ipc::Channel` | S |

## 8. Open points

- **Who maintains the session-file decoder?** In Rust, Minimap takes over from the SDK the reading of Claude Code's internal format, which changes between releases. Ticket 61 makes changes visible but does not remove the work. Alternative: keep a minimal Node sidecar just for the three SDK calls.
- **Not verified in this review:** Tauri's behaviour for file drop, listener registration order and the meta CSP was taken from the docs, not from the source. Whether Electron's default spellcheck downloads dictionaries in this app. Whether macOS `realpath` returns the on-disk case, which the containment check relies on. Whether the Windows `force` kill leaves child processes behind (`terminal/10` reports none after quit). Nothing in the PTY area was run on Windows.
