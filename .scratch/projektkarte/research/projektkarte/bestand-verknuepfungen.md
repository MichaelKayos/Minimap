# Bestand: Daten, die heute schon Idee und Produktion verbinden

Stand 2026-12-20, Lesung des Codes (Subagent), Commit 8aac74c63. userData = App-Datenordner (`APP_FILES` in `src/main/ports/app-data.ts`).

## Vorhanden (Kante → Quelle)

- feature→epic: `epic:` in `spec.md`; Epics in `.minimap/workflow.json` (`src/shared/workflow/config.ts`, `epics.ts`).
- ticket→feature: Ordner; Modell `Ticket`/`Feature` in `src/shared/workflow/model.ts`, gelesen in `src/main/workflow/read.ts`, `markdown.ts`.
- ticket→ticket (auch über Features): `blocked_by`/`**Blocked by:**`, `openBlockers` in `src/shared/workflow/board.ts`.
- ticket→Datei (untypisiert): `references:`.
- Fremde Anforderung→feature/ticket: `imported_from`, `source_id` (einzige maschinenlesbare „Idee“-Herkunft).
- session→ticket/feature: `sessions:` im Frontmatter; „Verknüpfen …“ (`LinkTicketDialog.vue`, Vertrag `linkSession`).
- session→epic: `userData/epic-sessions.json`.
- Session-Nachfolge: `replaces[]` (`src/shared/sessions/continuations.ts`), `startedFrom` (`claude --bg`, `userData/started-from.json`), `subagents[]`, `worktree`, `automatic`; Modell `Session` in `src/shared/session.ts`.
- Fork→Quelle: `forkOf` nur in Kostendaten (`src/shared/claude-data/usage-line.ts`, `cost-book-file.ts`), nicht an `Session`; native Forks `src/renderer/src/sessions/native-fork.ts`.
- session→PR: `pr-link`-Zeilen im Transkript (`usage-metrics-parts.ts`), je Session im Kostenbuch; Momentaufnahme nur Anzahl. Nur Claude.
- worktree→ticket/feature: Branchname `minimap/<feature>/<nn-slug>` (`ownerOfBranch`, `src/shared/git/worktrees.ts`), gemerkt in `userData/worktrees.json`; Zustand clean/dirty/ahead/merged/missing.
- Arbeitsstand→PR/CI: `publish-github.ts` (PR anlegen, Rückmeldung lesen), `src/shared/work-contexts/ci-facts.ts`.
- Autopilot-Lauf→ticket/session/worktree: `userData/autopilot-runs.json` (`src/shared/autopilot/runs.ts`), Ergebnis als Wort.
- Workflow-Lauf→Elternlauf: `userData/workflow-runs.json` (`source.kind` call|fork|restart); keine Ticketkante.
- ticket→Startcommit: `userData/workflow-assignments.json`.
- Review→ticket/session: `independent-reviews.json`, `review-history.json`, Beleg-Dateien.
- Inbox: Threads/Nachrichten unter `.minimap/chats/` mit typisierten `references[]` (epic|feature|ticket|artifact) und `context {repository, worktree, branch, commit, feature, ticket}`, `sessionId`, `replyTo`, `correlationId` (`src/shared/agent-inbox/model.ts`). Reichstes Modell.
- Agentenprofile: `.minimap/agents/<id>.md`.
- Studio (Ideen-Seite): Research-Pool, Interviews, Personas, Übergaben `.minimap/studio/handoffs/ho-<id>.md`; keine Kante Notiz→Ticket.
- Arbeitsstände (M15, SQLite): Links feature|ticket|branch|file, Session-Links mit Rolle, Fakten mit Herkunft (Tests, Commits, Merges, CI, Ticketstatus), Plan `.scratch/native-agent-sessions/specs/m15-plan.md` „Tracker und Rückverfolgung“.
- Kosten: `links` je Session im Kostenbuch, Zuordnungsregeln `src/shared/costs/assignment.ts` (Erbe von startender Session).
- Vorhandene Graph-Oberfläche: `@xyflow/vue` (Canvas `src/renderer/src/canvas/flow.ts`, BPMN-Editor `src/renderer/src/workflows/graph.ts`, `layout.ts`); Git-Verlauf `src/renderer/src/git-bar/history-graph.ts`; Session-Baum `src/renderer/src/sessions/session-tree.ts`. Keine Chart-Bibliothek.

## Lücken

- Idee→feature/ticket: keine (außer Import und Prosa-„Herkunft:“). Forschungsnotiz, Persona, Studio-Übergabe ohne Ticketkante.
- PR→ticket: nicht gespeichert; nur transitiv über `pr-link` einer Session (nur Claude).
- CI→ticket: nur über Fakten der Arbeitsstände.
- Commit/Merge→ticket: nur Branchname und `merged`; nach Entfernen des Worktrees weg.
- Release/Tag/Deploy: nichts (`.scratch/release-workflow`: noch keine Tags).
- Workflow-Lauf→ticket/session: keine.
- Fork an `Session`: fehlt; `startedFrom` nur `--bg`.
- Subagent→ticket, Feature→Feature: keine.
- Anbieter: Session-Nachfolge, Fork, PR-Kante stammen heute weitgehend aus Claude-Transkripten; für Codex, Gemini, Ollama gilt, was der Anbietervertrag (`src/shared/contract/providers.ts`) und die Bindungen liefern.
