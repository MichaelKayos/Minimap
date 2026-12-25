# Minimap

[Deutsch](README.de.md) · English

## Git requirement

Install [Git](https://git-scm.com/downloads) 2.45 or newer for development. Minimap shows the detected version and executable on the home page. Use **Recheck** after an upgrade. Restart Minimap if your PATH changed. You can still open ordinary folders, recover files and reconnect to running work if Git becomes unavailable. Minimap does not initialize repositories or grant Git trust automatically. GitHub CLI is separate.

### Using the Git panel

Click the branch indicator in the status bar or press Ctrl+Shift+G (Cmd+Shift+G on macOS) to see Git in the right sidebar. Git shares its width and drawer with the other views. Close Git to return to the previous sidebar content. Git actions apply to the main checkout. Fetch runs on request. Pull tries a fast-forward first. If the branches have diverged, you can merge, rebase or cancel.

- Manual commits and Amend run Git with your project hooks and signing settings. Review unexpected changes before pushing. If the push fails after a commit, retry **Push** to publish the existing commit.
- Select a single destination when Git configuration leaves a choice. A confirmed force push is bound to the displayed remote tip. A newer remote commit invalidates that approval.
- **Discard** moves eligible untracked files to a recovery directory inside the Git directory. Copy the path from the result. To recover a file, copy it back to a free path without overwriting existing work. Tracked files are restored from the index.
- **Apply** keeps the stash. **Apply and remove** checks the stash list again before removal. If the changes were applied but the stash was kept, inspect the working tree before trying again.
- For recognized GitHub, GitLab and Bitbucket project addresses, open branch management on the host. Minimap can delete a remote branch directly only on a verified local bare remote where it can protect the default branch.
- If a commit or deletion is interrupted, check the actual references, files and running processes before retrying. An index or HEAD lock may still protect work. Keep recovery copies and avoid removing a lock whose owner is unknown.

Chat and workflow actions have their own approval rules. Enabling a manual action in the panel does not grant that action to an agent.

## Product vision

**Minimap is meant to be a new kind of AI IDE: you develop your project together with your agents, and everything you need for that lives in one window.**

You open a project directory, in Minimap an **environment**. There you have three things side by side:

- **Your project.** In the file explorer you move through the files and read them right in the app, for example the project documentation in Markdown. Text files can be edited in place.
- **Your agents.** You see all agent **sessions** in this directory, from Claude Code, Codex, Gemini or Ollama, whether they were started in the app or outside it. You use them to keep developing the project.
- **Your backlog (planned).** The issues of the project, kept as Markdown files, appear as features with a Kanban board. From a ticket you start a session with the right context. See the [workflow board plan](.scratch/workflow-board/specs/ai-workflow.md).

The two interlock: if an agent should work with a file, you simply drag it from the explorer into the chat. You don't need several tools open and switch between them.

The center is your project, not the code editor and not the agent chat alone. Files, documentation, backlog and sessions belong to one picture, and the agents are the way you move the project forward. You see at once what needs you, whether a session or a ticket, and pick up exactly there.

Minimap is an open-source desktop app (MIT license). Version 1 began as a private, single-user app; the repository is now public, and Minimap is meant for developer teams who build with coding agents. It works with Claude Code, Codex, Gemini and Ollama today, and all major providers are planned.

> Today the app is strongest on the session side. The project side (explorer, preview, editing, canvas) is built; the backlog is still a plan.

### What Minimap is meant to do

- **Keep the overview.** One window shows an environment with its sessions as a grid of tiles. What needs you comes first.
- **Understand the state at once.** Every session has a **status** (*needs you*, *idle*, *running*, *ended*), a **location** and an **origin** (which interface it was started from). Status is recognizable by color and word. The helpers of a session, its **subagents**, are visible too.
- **Watch live.** Sessions in the background run visibly inside their tile. One click opens the full screen.
- **Work as usual.** The embedded terminal runs the provider's normal program, such as `claude` or `codex`. Minimap does not rebuild the agent tools.
- **Control sessions.** Start new sessions, read or take over outside sessions, stop, resume and rename sessions.
- **Decide with your agents.** An agent asks you through Minimap's MCP server `minimap`: a quick choice, a ranking, a form, a quiz or a page of its own such as a report, an ADR or a C4 diagram. The questions wait on the **Decisions** page, opened with the counter above the grid, and your answer goes back to the session that asked. Native sessions get the server directly; terminal sessions get it only as one more `--mcp-config` and are otherwise left as they are.
- **Continue on your phone.** With Remote Control, a paired phone on the same Wi-Fi reads your running sessions and the pull requests of open projects and sends tasks, see [Remote Control](docs/remote-control.md) (German).
- **Keep the project in view.** The file explorer sits next to the sessions: find files, view them, edit text files, open `.canvas` files, and drag files into a session's chat. HTML files appear rendered with their scripts running, but without network access and without files next to them; a link to the outside only opens in the browser after you confirm it in a bar above the page. The status bar shows the current Git branch.

### Principles

- **Restrained toward the agent tools:** no hooks and no changes to a provider's configuration, except Minimap's own MCP entries in a project file such as `.mcp.json`, written only on click after showing the diff and removable again ([ADR 0028](docs/adr/0028-eigene-eintraege-in-projektdateien-von-agenten.md)).
- **Careful with running work:** if you close a window or the app, attached sessions keep running in the background. The app is meant to prevent two processes from writing into the same session.
- **Calm instead of intrusive:** notices appear in the window, without notifications and without sound. If a session needs you while Minimap is not in front, the window title carries the count, and on Windows the taskbar button flashes. On macOS the Dock icon bounces once and carries the count. Status is always also shown as a word, never as color alone.

### What Minimap is not in version 1

- no full code editor, code completion, full-text search or full Git client. The Git panel covers everyday operations in the main checkout.
- no view for cloud sessions
- no display of cost or token usage
- no team features in the app yet: each developer runs Minimap on their own machine; the backlog is shared through the repository, but sharing sessions between team members inside the app is not designed yet

Minimap runs on macOS with Apple silicon and on Windows x64. On Linux (x64) it runs experimentally: Minimap asks your login shell (bash or zsh) once where `claude` is, like on macOS, and uses Ctrl shortcuts like on Windows. It is built and tested on both systems; the current focus is on macOS, see [Status](#status-and-details).

The interface is available in German and English. Without a choice it follows the system language. Switch it in the menu **View › Language** (macOS: **Darstellung › Sprache**) without a restart; the choice survives a restart.

## Status and details

As of 7 December 2026. Version 1 is built. The backlog lives under `.scratch/`, split into areas, each with its own board; the plans written so far are kept as specs inside the area they belong to. (The plans and tickets are written in German.)

| Area | What it covers | Plans in it | Open |
| --- | --- | --- | --- |
| [Sessions](.scratch/sessions/spec.md) | Finding, starting, showing and operating sessions | [Session app (version 1)](.scratch/sessions/specs/session-app.md), [origin of a session](.scratch/sessions/specs/herkunft.md) | 5: start view on macOS and taskbar signal with real `claude` (both checks by a human), attaching as soon as the short ID arrives (research), a flaky end-to-end case on macOS (needs triage), the reworked session grid (`ready-for-agent`) |
| [Terminal](.scratch/terminal/spec.md) | The embedded terminal: PTY, keys, clipboard, font, size, speed | [Terminal on Windows](.scratch/terminal/specs/windows-terminal.md) | 13: one measurement with ten sessions on a machine with enough memory, two decisions that follow from it, real 125 % and 150 % scaling, German keyboard, acceptance on both systems, an end-to-end case that misses the start steps (needs triage) |
| [Files and preview](.scratch/dateien/spec.md) | Explorer, search, preview, editing | [HTML preview](.scratch/dateien/specs/html-vorschau.md), [full-width Markdown](.scratch/dateien/specs/markdown-breite.md) | 8: the HTML preview, built and in review (WebRTC can still reach the network, a known limit with a follow-up ticket), and the reworked explorer (`ready-for-agent`), two flaky tests (needs triage) |
| [Workflow board](.scratch/workflow-board/spec.md) | Features and a Kanban board for Markdown tickets; reference is the [click dummy](docs/clickdummy.html) | [Workflow board](.scratch/workflow-board/specs/ai-workflow.md) | 3: checks on Windows and macOS by a human, a flaky end-to-end case (needs triage), what needs you across the whole workflow (`ready-for-agent`) |
| [App frame](.scratch/app-rahmen/spec.md) | Start page, windows, menus, keyboard, language, accessibility, status bar | [Internationalization](.scratch/app-rahmen/specs/i18n.md) | 4: language acceptance, Explorer drag, contrast mode, the reworked start page (`ready-for-agent`) |
| [Git](.scratch/git/spec.md) (epic Integrations) | What Minimap reads from Git and does with it | [Git branch in the status bar](.scratch/git/specs/git-branch.md) | 4: live branch and cloning a folder from Git (`ready-for-agent`), a flaky unit test and Git status in the file tree (needs triage) |
| [GitHub](.scratch/github/spec.md) (epic Integrations) | Planned: pull requests, CI status and issues from GitHub | – | 1: settle the scope (grilling, needs triage) |
| [Engineering](.scratch/architecture/spec.md) | Architecture, tests, CI, package, robustness | [Architecture](.scratch/architecture/specs/architektur.md) ([review plan](docs/review/spec.md)), [Polish](.scratch/quality/specs/feinschliff.md) ([review](.scratch/quality/specs/feinschliff-review.md), [closing report](.scratch/quality/specs/feinschliff-abschluss.md)), [Follow-up](.scratch/quality/specs/nachlauf.md) | 16: CI (see below), checks on a Mac, the package from Explorer, two failing tests (needs triage); the Windows and macOS sign-offs bundle every check by hand into one sitting each (`testing/04`, `testing/05`); Linux: support level, end-to-end tests and CI, package and sign-off (`infrastructure/07` to `41`) |
| [Canvas view](docs/superpowers/specs/2026-12-04-canvas-design.md) | Open, edit and save `.canvas` files ([ADR 0009](docs/adr/0009-vue-flow-fuer-canvas.md)) | – | built |

Each ticket names its earlier number (`**Früher:**`, e.g. `feinschliff/24`), from before the backlog was grouped into areas. What is open in a ticket and why is written in its comments. `ready-for-human` means: only what a human, a Mac or the owner of the repository must do is missing; the status line says who does what.

**Verification:** Minimap is built and tested on macOS and Windows; the current focus is on macOS. Some checks (E2E, package smoke test, measurements) have so far mostly been run on Windows, and the remaining macOS points are the `ready-for-human` tickets. **CI is not confirmed to run:** the repository has workflows ([`checks.yml`](.github/workflows/checks.yml) for type check, lint, unit tests and fallow on macOS and Windows, [`electron-e2e.yml`](.github/workflows/electron-e2e.yml) for E2E), but GitHub had created no jobs for them and nobody has checked that since. Until then, verification is local with `npm run check` (see below).

The [glossary](GLOSSARY.md) explains the terms. The [user flows](docs/user-flows.md) describe what the app can do today, with a sitemap and a table of shortcuts. Decisions are in [docs/adr/](docs/adr/). To query a cloned project without Minimap, copy the [project kit](docs/projekt-kit.md) (German). How the project itself is developed with agents is described in [My AI workflow](docs/ai-workflow.md).

## Costs and usage

The Costs page shows what your Claude Code sessions used. The numbers come from the transcripts Claude Code keeps on this machine; Minimap only reads them and never writes into them.

- **Money is an estimate.** Tokens are priced at the list prices of the Claude API (US dollars per million tokens, with the date they were checked). With a subscription you do not pay this amount. Models without a price, and tokens with a non-standard service tier, speed (fast mode) or region, show "price unknown" instead of 0.
- **Reported cost** is what Claude Code itself states for a session. It includes background calls such as compaction, which the tokens do not show, so the two amounts differ. Both are shown, never mixed.
- **Your own prices:** put a `prices.json` into the user data folder of Minimap. The dialog "Configure prices" writes the same file. Format: `{ "models": { "<model id>": { "input": 4, "output": 20, "cacheWrite5m": 5, "cacheWrite1h": 8, "cacheRead": 0.2, "webSearchPer1k": 10, "provider": "bedrock", "asOf": "2026-12-20" } } }`. All prices are US dollars per million tokens (web search per 1000 requests). An entry replaces the built-in model with the same ID or adds one. Without `provider` it applies to every provider. If the model has a built-in price for that provider, missing values come from there; otherwise all five token prices are required. `asOf` is a date `YYYY-MM-DD`. An invalid entry is ignored (the built-in price applies) and the page says so.
- **For the team:** "Save for the team" writes the sums of this computer to `.minimap/usage/<label>.json` in the folder, only on that click and without committing. Commit it, and others who pull see the whole team's cost per ticket and feature with "Team". The file holds numbers only, no titles, prompts or paths. The label defaults to the computer's host name; change it with the button next to "Save for the team" before saving if you do not want that name in the repository. Format in `docs/agents/issue-tracker.md`.

## Running locally

You need Node.js 24 or 26 and a locally installed Claude Code with `claude agents` and `claude attach`. On Windows, Minimap looks for `claude.exe` or `claude.cmd` in the `PATH` and in `%USERPROFILE%\.local\bin`. For a `claude.cmd` as created by an installation through npm, Minimap does not start it through `cmd.exe`; it reads the target out of it and starts that directly. On macOS, Minimap asks the login shell once where `claude` is; if you change something there, it takes effect after **Check again** or a restart of the app. Sign in to Claude Code in the terminal if you have not connected an account there yet. [Install Claude Code](https://code.claude.com/docs/en/setup#install-claude-code)

```sh
npm ci
npm run dev
```

On Windows, `npm run build:win` creates a locally runnable x64 app. Afterwards open `dist/win-unpacked/Minimap.exe`. Keep the other files in that folder next to the EXE. On a Mac, `npm run install-app` builds the app and installs it. On Linux, `npm run build:linux` creates `dist/linux-unpacked/minimap` and an AppImage in `dist/`. Installable test builds for all three systems come from the manual workflow `Pakete` on GitHub Actions as artifacts. They are unsigned, so SmartScreen (Windows) and Gatekeeper (macOS) warn.

For short measurements, open **Help → Start performance recording**, repeat the slow action and choose **Save recording**. Through **Open diagnostics folder** you find `chromium.pftrace` for Perfetto and `operations.jsonl` with timings, Electron process values and delays in the main process. Errors of the main process are also in `main.log` in the app's log folder even without a recording, on Windows `%APPDATA%\Minimap\logs`, on macOS `~/Library/Logs/Minimap`, on Linux `~/.config/Minimap/logs`. Content from transcripts or terminals is not logged there.

### Trusting the folder

Before the first start in the background, Claude Code may ask for a confirmation, for example whether you trust the starting folder. Minimap then starts the session once more in a terminal within the same frame, and Claude Code asks there itself. Decide there; the session then starts on its own. If you decline, the step shows **Confirm in Minimap** and **Try again**.

### Keys in the terminal on Windows

In the terminal, the keys of Windows Terminal and VS Code apply:

| Key | Effect |
| --- | --- |
| Ctrl+V | pastes the clipboard text. If only an image is there, Claude Code reads it itself (like Alt+V) |
| Ctrl+C | with a selection: copy. Without: goes to `claude`, interrupts or clears the input |
| Ctrl+Shift+C | copies the selection, never sends Ctrl+C |
| Shift+Enter | new line in the input without sending |
| Shift+drag | selects text, even if `claude` uses the mouse |
| Right click | with a selection: copy. Without: paste |
| Ctrl+Shift with G, S, A, D, O, N | go to the menu, not to `claude` (table in the [user flows](docs/user-flows.md#tastenkürzel)) |

All other keys go to `claude`, including Ctrl+O, Ctrl+N and Esc. Minimap does not touch AltGr characters and accent keys. On macOS it stays with Cmd+C and Cmd+V, as xterm.js handles them.

## A look at the app

The screenshots show the fictional project Nordlicht in the Electron test build.

### Session grid and explorer

![Session grid with status overview, explorer and actions](docs/screenshots/session-raster.png)

<details>
<summary>Start page, reading view and dialog for new sessions</summary>

![Start page with the most recently opened sample project Nordlicht](docs/screenshots/startseite.png)

![Reading view with the history of an ended session](docs/screenshots/leseansicht.png)

![Dialog for setting up a new session](docs/screenshots/neue-session.png)

</details>

### Workflow board

**Features** next to the session grid lists the features of a folder (by default `.scratch/`) with their open, blocked and closed tickets. A feature opens its own Kanban board; the tickets are the Markdown files under `<feature>/issues/`, and every change is written back to them. From a ticket, a session starts with the ticket, its spec and its file references; a ticket still in triage gets a triage task, not an implementation task.

![Board of the feature Alpha with the details of ticket #02](docs/screenshots/workflow-ticket.png)

<details>
<summary>Feature overview</summary>

![Feature overview with ticket counts per feature](docs/screenshots/workflow-features.png)

</details>

## Automated testing

Run in the project folder with Node.js 24 or 26.

```sh
npm ci
npm run check
npm run test:e2e
npm run screenshots
```

`npm run check` verifies dependencies, formatting, types, oxlint and ESLint, the unit tests (four Vitest projects: `node`, `lint`, `dom`, `ssr`), a build with the entry budget (`npm run budget`) and fallow, and lists the skipped tests with reasons after the unit tests. fallow fails the run on dead code, import cycles and crossed architecture boundaries; duplication, complexity and CRAP are only reported. CI runs the same checks on macOS and Windows for every pull request.

`npm run check:full` adds the PTY conformance suite (`test:pty`), the browser smoke test (`test:web`, run `npx playwright install chromium webkit` once) and E2E. It then builds, checks and starts the package for the current system.

| System | Build | Package check | Smoke test |
| --- | --- | --- | --- |
| macOS (Apple silicon) | `build:mac` | `scripts/package/check-mac-package.mjs` | `scripts/package/smoke-mac-package.mjs` |
| Windows x64 | `build:win` | `scripts/package/check-win-package.mjs` | `scripts/package/smoke-win-package.mjs` |
| Linux x64 | `build:linux` | `scripts/package/check-linux-package.mjs` | `scripts/package/smoke-linux-package.mjs` |

On a Mac the check covers the executable, Electron fuses, `app.asar`, licenses and native terminal module with its helper. It starts `dist/mac-arm64/Minimap.app` without installing it. The smoke tests use a fresh profile and a simulated `claude`, read a line from the attached terminal and check that the app exits. Linux needs a display or `xvfb-run`.

`npm run test:e2e` verifies the flows in Electron in four stages: with a simulated platform, with the real platform and a simulated `claude`, and twice for the language. `npm run screenshots` updates the six images in `docs/screenshots/` after a successful run of the first stage. Stages, tools and CI are described in the [Electron testing documentation](docs/electron-testing.md).

## License and notes

- **License:** Minimap is under the [MIT license](LICENSE).
- **Unofficial:** Minimap is not developed, supported or endorsed by Anthropic. "Claude" and "Claude Code" are names or trademarks of Anthropic. Minimap starts the locally installed Claude Code but does not bring it along.
- **Claude Agent SDK:** Minimap uses the package `@anthropic-ai/claude-agent-sdk` to list sessions. It does **not** belong to this repository and is **not** under the MIT license. `npm ci` installs it, and its use is subject to [Anthropic's terms](https://code.claude.com/docs/en/legal-and-compliance).
- **Other dependencies** keep their own licenses.
