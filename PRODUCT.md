# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

Minimap is an Electron desktop app (Vue 3 renderer) for macOS on Apple silicon and Windows x64, with Linux x64 experimental. The interface is built with web technology but behaves as a desktop app: windows, menus, native file dialogs and keyboard shortcuts per OS (Cmd on macOS, Ctrl on Windows and Linux).

## Users

Developer teams who build their projects with coding agents, whichever provider they use: Claude Code, Codex, Gemini and local models through Ollama today, all major providers over time. Each developer works in a project folder on their own machine and runs several agent sessions in parallel, often for many hours a day.

Version 1 began as a private, single-user app. The repository is now public under the MIT license, and future work designs for developer teams. Each developer runs Minimap on their own machine; how a team shares sessions, backlog or decisions inside the app is not designed yet (see Capabilities and Constraints).

## Product Purpose

Minimap is meant to be a new kind of AI IDE: you develop your project together with your agents, and everything you need for that lives in one window. You open a project folder (in the code an **environment**, in the UI a **folder**) and see three things side by side:

- **The project:** a file explorer with preview and plain text editing, Markdown, `.canvas` files and the Git branch.
- **The agents:** every local agent **session** in that folder, from any connected provider, started in the app or outside it, as a grid of tiles with status, location, origin and subagents. A session runs the provider's own program (`claude`, `codex`, `gemini`) in an embedded terminal or as a chat in the app.
- **The backlog:** the project's Markdown tickets under `.scratch/`, shown as features with a workflow board, from which a session starts with the right context.

A **project** in Minimap lives in that folder and consists of all the documentation and tools needed for agentic product development: product description, glossary, decisions, specs and tickets, plus skills, workflows, agents and their tool connections. Its purpose is to collect and group every activity needed to research, develop and deliver a product. The folder is where the project lives; the project is what is in it and what it is for. Each project describes and configures its environment in an `ENVIRONMENT.md` at its root: frontmatter for what Minimap reads, Markdown for people and agents ([ADR 0038](docs/adr/0038-environment-md-beschreibt-und-konfiguriert-die-umgebung.md)). Minimap reads and watches it and edits its fields under Settings › Folder, writing only after showing the diff.

Success means a developer sees at once what needs them, whether a session or a ticket, picks up exactly there, and moves the project forward through agents without juggling several tools.

## Product direction under investigation

The [digital product studio concept](docs/produktstudio.md) explores how a person directing a feature could explain an idea on a shared board, try alternative user flows with an AI teammate and review the result without editing code. The key question is whether the reason for choosing a variant survives the handoff to implementation. This is a research direction. The [first discovery report](docs/produktstudio-research.md) separates current capabilities from proposed work and describes how to test the idea.

## Positioning

What a terminal or VS Code with an agent beside it does not give you:

- **One picture of the project.** Files, documentation, backlog and all sessions of a folder are one view, not several tools to switch between.
- **Agent-first, not editor-first.** The agents move the project forward. The developer steers, decides and reviews. Minimap is deliberately not a full code editor.
- **The workflow from ticket to session is built in.** Clarify, specify, cut into tickets, build in one session per ticket, review and close: the tracker files, their statuses and the session prompts follow this flow instead of leaving it to convention (`docs/ai-workflow.md`, `docs/agents/`).
- **A calm overview of many sessions.** Many parallel sessions stay legible: status by word and color, what needs you first, no notifications and no sound. One deliberate exception: the Inbox can send desktop notifications for messages that wait for you; they are off by default and switched in Settings › Inbox › Messages.

## Operating Context

- Long working days with several agent sessions running in parallel in one folder, often from more than one provider, some started in the app, some in other terminals or in VS Code.
- The developer switches between watching tiles, typing into a session in full screen, reading Markdown specs, dragging files from the explorer into a session's chat, and moving tickets on the board.
- The backlog is plain Markdown in the repository (`.scratch/<feature>/spec.md`, `issues/NN-*.md`) and is also edited by agents and by hand outside the app. The app must read what others wrote and must not overwrite changes it did not see.
- Closing a window or the app leaves attached terminal sessions running in the background unless the user chooses to stop them.
- Native agent tasks belong to the main process. Switching panes, reloading the renderer, or closing one of several windows for the same environment leaves a task running. Closing the last window for that environment or quitting Minimap asks before interrupting active tasks. Cancel keeps the window and tasks open.
- After forced shutdown, Minimap shows the last saved history. An unconfirmed outcome remains unknown. Minimap never resends work automatically. Following an existing run requires provider confirmation of the original account, thread and run.

## Capabilities and Constraints

- **Built:** session grid with status, location, origin and subagents; starting, reading, taking over, stopping, resuming and renaming sessions; embedded terminal; file explorer with preview, plain text editing and `.canvas`; Git branch and the state of the checkout (clean or changes, conflicts, ahead and behind, a running rebase or merge) in the status bar; Git bar on the right with the history of the current branch, diffs and the everyday Git steps of the main folder (stage, commit, fetch, pull, push, branches, stash, discard; see `docs/adr/0022-git-leiste-liest-und-schreibt.md`); workflow board with features, tickets, board and list views, bug tickets, archiving, sunsetting and sessions started from tickets; worktrees for sessions at a ticket, a feature or free (created and prepared by Minimap, shown with their state in the "Worktrees" tab, cleaned up after a merge), whose ticket changes the board reads. Decisions: agents ask the user through the MCP server `minimap` (quick types, quizzes, reports, ADR and C4 pages, custom pages); the questions wait on the Decisions page and answers return to the asking session, native or terminal ([spec](.scratch/agent-driven-interactions/spec.md)).
- **Not tied to one provider:** Minimap works with Claude Code, Codex, Gemini and Ollama behind one session contract ([ADR 0020](docs/adr/0020-agent-provider.md)) and aims to support all major providers. A provider counts as supported only with the abilities it actually proves; nothing is faked for a provider that lacks them.
- **Restrained toward the agent tools:** no hooks and no changes to a provider's configuration, except Minimap's own MCP entries in a project file such as `.mcp.json`, written only on click after showing the diff and removable again ([ADR 0028](docs/adr/0028-eigene-eintraege-in-projektdateien-von-agenten.md)). The one other exception is Minimap's own skill folders for published workflows (`.claude/skills/<name>/`, `.agents/skills/<name>/`): written only on click after showing the diff, only folders carrying Minimap's marker, removable again ([ADR 0035](docs/adr/0035-eigene-skill-ordner-fuer-workflows.md)). Minimap does not rebuild the agent tools; it runs their normal programs.
- **Agents will work with Minimap through one API (planned):** a versioned catalog of use cases with a CLI face and an MCP face; every caller needs access granted by the user, and nothing writes into a session ([ADR 0034](docs/adr/0034-agenten-api-nach-anwendungsfaellen.md)).
- **Careful with running work:** never two processes writing into the same session; never overwrite a file changed outside the app.
- **Not in version 1:** no full code editor (no completion or language tooling), no full-text search, no full Git client (no free merge, rebase, cherry-pick or tags, no conflict editor, no fetch in the background except for the [enabled Autopilot and, before a run of an autopilot on a pull request, that pull request's branch](docs/adr/0029-der-autopilot-holt-und-spult-vor.md); GitHub is read regularly only [while an autopilot or a workflow step waits for pull requests](docs/adr/0050-github-regelmaessig-lesen-nur-fuer-autopiloten.md), and the only thing Minimap writes there on its own is [this machine's claim on a pull request](docs/adr/0052-ein-rechner-beansprucht-einen-pull-request.md)), no cloud sessions, no cost or token display. The [Git bar](docs/adr/0022-git-leiste-liest-und-schreibt.md) runs Git actions only in the main folder. [Worktree review](docs/adr/0023-worktree-diff-zum-pruefen.md) is read-only. It shows committed changes since the branch point and open changes in the worktree. Minimap also runs Git to [manage worktrees](docs/adr/0016-git-nur-fuer-worktrees.md) and [show checkout status](docs/adr/0017-git-status-in-der-statusleiste.md).
- **Terminology** is fixed in `GLOSSARY.md` (Umgebung/folder, Session, Subagent, Status with exactly four words: needs you, ready, running, ended). The UI uses these words, in German and English.
- **Workspace** is the name in both languages for the main view where users work with sessions and files in one or more panes. From the Sessions overview, the Workspace area in the ribbon, Go to › Workspace and the workspace list in the sidebar reopen the Workspace with its remembered pane arrangement.
- **Item detail** opens sessions and terminals from the Sessions overview or the **Work** tab, and files from **Files** (**Dateien** in German), in a full-size view. The **Workspace** entry above **All Sessions** shows the pane count and opens the Workspace.
- **Languages:** German and English, following the system language until the user picks one in the menu.
- **Open decision:** what Minimap offers teams beyond each developer's own copy. The shared backlog already works through the repository (tickets are Markdown files under version control); sharing sessions or presence between developers inside the app is not designed or decided.

### Git integration boundary

Git 2.45 or newer is required for development. Opening ordinary folders and recovering existing work remain available. Git uses the existing right sidebar. Its desktop column, narrow drawer and width are shared with the session, terminal and Studio views. The manual Git panel uses native hooks and signing, asks for a single push destination when necessary, and retains evidence of interrupted writes. Automated chat and workflow commits remain bound to the reviewed tree. No background fetch or automatic publication follows recovery.

Manual stash removal accepts Git’s positional race after a final identity check. Remote deletion has a stricter requirement. Both the selected tip and the default branch must remain protected. Hosted branch management opens only on an explicit click. See [manual publication](docs/adr/0025-manuell-committen-und-pushen.md) and [manual removal](docs/adr/0026-manuell-entfernen.md).

## Brand Commitments

- Name: **Minimap**.
- Logo files exist in `docs/brand/` (`minimap-logo.svg`, `minimap-logo-klein.svg` and earlier concepts).
- Voice: plain, calm and precise. Status is always also a word, never color alone. Notices appear in the window; nothing interrupts with notifications or sound.

## Evidence on Hand

- Screenshots of the real app in `docs/screenshots/` (start page, session grid, reading view, new session dialog, workflow board).
- User flows with sitemap and shortcuts in `docs/user-flows.md`; decisions in `docs/adr/`; plans and tickets under `.scratch/`.
- The repository is public under the MIT license (`LICENSE`). No known users besides the owner, no testimonials, no customers, no metrics. Future work must not invent any.

## Product Principles

1. **The project is the center.** Not the code editor and not the agent chat alone: files, documentation, backlog and sessions belong to one picture.
2. **What needs you comes first.** Every view answers "where am I needed?" before anything else.
3. **Calm, not intrusive.** Nothing interrupts; state is legible at a glance and always also in words.
4. **Restraint toward the agent tools and running work.** Add a view onto the agents' work; never change how they run and never lose work someone else did.
5. **Files are the truth.** Backlog, specs and decisions live as Markdown in the repository, readable and editable without the app.

## Accessibility & Inclusion

Keep today's level, no formal standard: status is always also shown as a word, everything is usable by keyboard, and text keeps readable contrast in the dark interface.
