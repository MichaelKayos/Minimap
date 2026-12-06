# Minimap

[Deutsch](README.de.md) · English

## Product vision

**Minimap is meant to be a new kind of AI IDE: you develop your project together with your agents, and everything you need for that lives in one window.**

You open a project directory, in Minimap an **environment**. There you have three things side by side:

- **Your project.** In the file explorer you move through the files and read them right in the app, for example the project documentation in Markdown. Text files can be edited in place.
- **Your agents.** You see all Claude Code **sessions** in this directory, whether they were started in the app or outside it. You use them to keep developing the project.
- **Your backlog (planned).** The issues of the project, kept as Markdown files, appear as features with a Kanban board. From a ticket you start a session with the right context. See the [workflow board plan](.scratch/ai-workflow/spec.md).

The two interlock: if an agent should work with a file, you simply drag it from the explorer into the chat. You don't need several tools open and switch between them.

The center is your project, not the code editor and not the agent chat alone. Files, documentation, backlog and sessions belong to one picture, and the agents are the way you move the project forward. You see at once what needs you, whether a session or a ticket, and pick up exactly there.

Minimap is an open-source desktop app (MIT license). Version 1 began as a private, single-user app; the repository is now public, and Minimap is meant for developer teams who build with Claude Code agents.

> Today the app is strongest on the session side. The project side (explorer, preview, editing, canvas) is built; the backlog is still a plan.

### What Minimap is meant to do

- **Keep the overview.** One window shows an environment with its sessions as a grid of tiles. What needs you comes first.
- **Understand the state at once.** Every session has a **status** (*needs you*, *idle*, *running*, *ended*), a **location** and an **origin** (which interface it was started from). Status is recognizable by color and word. The helpers of a session, its **subagents**, are visible too.
- **Watch live.** Sessions in the background run visibly inside their tile. One click opens the full screen.
- **Work as usual.** The embedded terminal runs the normal `claude` program. Minimap does not rebuild Claude Code.
- **Control sessions.** Start new sessions, read or take over outside sessions, stop, resume and rename sessions.
- **Keep the project in view.** The file explorer sits next to the sessions: find files, view them, edit text files, open `.canvas` files, and drag files into a session's chat. The status bar shows the current Git branch.

### Principles

- **Restrained toward Claude Code:** no hooks and no changes to the Claude configuration.
- **Careful with running work:** if you close a window or the app, attached sessions keep running in the background. The app is meant to prevent two processes from writing into the same session.
- **Calm instead of intrusive:** notices appear in the window, without notifications and without sound. If a session needs you while Minimap is not in front, the window title carries the count, and on Windows the taskbar button flashes. On macOS the Dock icon bounces once and carries the count. Status is always also shown as a word, never as color alone.

### What Minimap is not in version 1

- not a full code editor: text editing is plain, with no completion or language tooling; no full-text search and no Git interface
- no view for cloud sessions
- no display of cost or token usage
- no team features in the app yet: each developer runs Minimap on their own machine; the backlog is shared through the repository, but sharing sessions between team members inside the app is not designed yet

Minimap runs on macOS with Apple silicon and on Windows x64. On Linux (x64) it runs experimentally: Minimap asks your login shell (bash or zsh) once where `claude` is, like on macOS, and uses Ctrl shortcuts like on Windows. It is built and tested on both systems; the current focus is on macOS, see [Status](#status-and-details).

The interface is available in German and English. Without a choice it follows the system language. Switch it in the menu **View › Language** (macOS: **Darstellung › Sprache**) without a restart; the choice survives a restart.

## Status and details

As of 6 December 2026. Version 1 is built. Since then, further plans followed, each with its own tickets under `.scratch/`. (The plans and tickets are written in German.)

| Plan | What it is about | Status |
| --- | --- | --- |
| [Session app](.scratch/session-app/spec.md) | Scope of version 1, including the list of ended sessions and editing text files | built |
| [Architecture](docs/review/spec.md), [tickets](.scratch/architektur/issues/) | Boundaries in the code, IPC contract, ports and adapters, tests | implemented. Still open is what needs a human: CI (see below), a few checks on a Mac, a color comparison on a second Windows machine |
| [Terminal on Windows](.scratch/windows-terminal/spec.md) | Startup, keyboard, size, one PTY helper, font | implemented. Open: measurements on the package, real 125 % and 150 % scaling, German keyboard, acceptance (ticket 10) |
| [Internationalization](.scratch/i18n/spec.md) | German and English | implemented. Open: three criteria in the running app, human acceptance |
| [Polish](.scratch/feinschliff/spec.md) | Findings from the [review](.scratch/feinschliff/review.md) of 4 December 2026 | implemented, see the [closing report](.scratch/feinschliff/abschluss.md). Open: seven checks only a human can do, plus two agent checks |
| [Follow-up](.scratch/nachlauf/spec.md) | Smaller findings from the final review of the polish work | partly done, the rest waits on a human or a Mac |
| [Canvas view](docs/superpowers/specs/2026-12-04-canvas-design.md) | Open, edit and save `.canvas` files ([ADR 0009](docs/adr/0009-vue-flow-fuer-canvas.md)) | built |
| Smaller features | [Git branch in the status bar](.scratch/git-branch/issues/), [origin of a session](.scratch/herkunft/issues/), [full-width Markdown](.scratch/markdown-breite/issues/) | built. Open: live update of the branch (git-branch 02) |
| [HTML preview](.scratch/html-vorschau/spec.md) | View `.html` files rendered, with scripts and without network | approved, **not built yet** (tickets `ready-for-agent`) |
| [Workflow board](.scratch/ai-workflow/spec.md) | Features and a Kanban board for Markdown tickets, sessions started from a ticket, archiving tickets and sunsetting features; reference is the [click dummy](docs/clickdummy.html) | built. Open: checks on Windows and macOS ([ticket 09](.scratch/ai-workflow/issues/09-integrierte-abloeufe-pruefen.md)) |

What is open in a ticket and why is written in its comments. `ready-for-human` means: only what a human, a Mac or the owner of the repository must do is missing; the status line says who does what.

**Verification:** Minimap is built and tested on macOS and Windows; the current focus is on macOS. Some checks (E2E, package smoke test, measurements) have so far mostly been run on Windows, and the remaining macOS points are the `ready-for-human` tickets. **CI is not confirmed to run:** the repository has workflows ([`checks.yml`](.github/workflows/checks.yml) for type check and unit tests on macOS and Windows, [`electron-e2e.yml`](.github/workflows/electron-e2e.yml) for E2E), but GitHub had created no jobs for them and nobody has checked that since. Until then, verification is local with `npm run check` (see below).

The [glossary](GLOSSARY.md) explains the terms. The [user flows](docs/user-flows.md) describe what the app can do today, with a sitemap and a table of shortcuts. Decisions are in [docs/adr/](docs/adr/). How the project itself is developed with agents is described in [My AI workflow](docs/ai-workflow.md).

## Running locally

You need Node.js 24 and a locally installed Claude Code with `claude agents` and `claude attach`. On Windows, Minimap looks for `claude.exe` or `claude.cmd` in the `PATH` and in `%USERPROFILE%\.local\bin`. For a `claude.cmd` as created by an installation through npm, Minimap does not start it through `cmd.exe`; it reads the target out of it and starts that directly. On macOS, Minimap asks the login shell once where `claude` is; if you change something there, it takes effect after **Check again** or a restart of the app. Sign in to Claude Code in the terminal if you have not connected an account there yet. [Install Claude Code](https://code.claude.com/docs/en/setup#install-claude-code)

```sh
npm ci
npm run dev
```

On Windows, `npm run build:win` creates a locally runnable x64 app. Afterwards open `dist/win-unpacked/Minimap.exe`. Keep the other files in that folder next to the EXE. On a Mac, `npm run install-app` builds the app and installs it. On Linux, `npm run build:linux` creates `dist/linux-unpacked/minimap` and an AppImage in `dist/`.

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

Run in the project folder with Node.js 24.

```sh
npm ci
npm run check
npm run test:e2e
npm run screenshots
```

`npm run check` verifies dependencies, types, ESLint and the unit tests, and lists the skipped tests with reasons at the end. Since CI is not confirmed to run, this is the substitute. `npm run check:full` adds E2E, `build:win` with package check, and a start of the packaged app (Windows only). `npm run test:e2e` verifies the flows in Electron in four stages: with a simulated platform, with the real platform and a simulated `claude`, and twice for the language. `npm run screenshots` updates the four README images after a successful run of the first stage. Stages, tools and CI are described in the [Electron testing documentation](docs/electron-testing.md).

## License and notes

- **License:** Minimap is under the [MIT license](LICENSE).
- **Unofficial:** Minimap is not developed, supported or endorsed by Anthropic. "Claude" and "Claude Code" are names or trademarks of Anthropic. Minimap starts the locally installed Claude Code but does not bring it along.
- **Claude Agent SDK:** Minimap uses the package `@anthropic-ai/claude-agent-sdk` to list sessions. It does **not** belong to this repository and is **not** under the MIT license. `npm ci` installs it, and its use is subject to [Anthropic's terms](https://code.claude.com/docs/en/legal-and-compliance).
- **Other dependencies** keep their own licenses.
