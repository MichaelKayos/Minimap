## Agent skills

### Issue tracker

Issues live as local markdown files under `.scratch/<area>/`, grouped by product area (_Bereich_), one folder each; to the board, each area is a feature. See `docs/agents/issue-tracker.md`, and `GLOSSARY.md` for the terms.

After implementing a ticket (also via `/implement`), tick the met acceptance criteria and move it to the review column (_Prüfspalte_, see **Spalte** in `GLOSSARY.md`) instead of closing it, as described under "Closing implementation tickets" in that file. A review session gives a verdict. Only the user closes the ticket. Run `npm run check` before ticking criteria; a failed run goes under `## Comments` with its output (same section).

### Handoff to the Autopilot

When a grilling or clickdummy session ends, ask the user how to go on: `implement-feature` builds all of the area's tickets now, as orchestrator with subagents; `ready-for-orchestrator` records the session, checks the tickets for unattended work and hands the ready ones to the Autopilot.

### Triage labels

Default vocabulary: `needs-triage`, `needs-info`, `ready-for-agent`, `ready-for-human`, `wontfix`. See `docs/agents/triage-labels.md`.

### Domain docs

Single-context: one `GLOSSARY.md` and `docs/adr/` at the root. See `docs/agents/domain.md`.

## Project

Minimap is an open-source desktop app (MIT) for macOS (Apple silicon), Windows x64 and, experimentally, Linux. One window shows an environment (Umgebung: a project folder) with its Claude Code sessions, a file explorer with preview and editing, and the workflow board for the Markdown tickets under `.scratch/`. It is for developers and teams who build with Claude Code agents. What matters most: restrained toward Claude Code (no hooks, no changes to its configuration), careful with running work (never two processes writing into one session), calm instead of intrusive, and status always also shown as a word. The UI is German and English; docs and tickets are mostly German. See `README.md`, `PRODUCT.md` and `GLOSSARY.md`.

## Conventions

- Before changing code, read `docs/architecture.md` (layers, what goes where, which tool checks which rule). For a common change follow its recipe in `docs/howto/`.
- Identifiers in English; comments, test names, docs and tickets in German. UI text only from the catalog `src/shared/i18n/de/` and `src/shared/i18n/en/`.
- Results, not exceptions (pattern settled in Politur 2.12, see `docs/architecture.md`): a result holds the value or a `reason` from a closed set, never a thrown error or a free text; example: `const read = await files.readText(env, entry); if ('reason' in read) return refuse(read.reason)`; ports return a closed set of reasons (`Refused<FileReason>` in `src/main/ports/environment-files.ts`); session actions return `{ ok: false, failure }` with a `FailureKind` (`src/shared/failure.ts`); a thrown `Failed` reaches the UI through `ipcError` and `remoteFailure`. Stored or foreign data is read with Valibot schemas, not casts (`isRecord` in `src/shared/util/as-object.ts` is the one object guard); invalid parts fall back to defaults.
- Unit tests under `tests/unit/`, mirroring `src/`; pure renderer logic without DOM as `*.node.test.ts` (project `renderer-node`, no happy-dom); lint tests under `tests/lint/`; fakes for ports under `tests/fakes/`; E2E under `tests/e2e/`. Before adding or changing an E2E test, read `docs/e2e-teststrategie.md` (journeys grouped by job, properties without a user trigger) and its recipe `docs/howto/e2e-journey.md`. Language-neutral fixtures under `fixtures/` (one folder per area), never under `src/`.

## Commands

- `npm install`, `npm run dev`, `npm run build`
- `npm run clickdummy -- <area>/<topic>`: starts the Clickdummy-Werkbank, the dev server with reload for `.scratch/<area>/prototype/<topic>/main.ts`, built from the app's real components and fake data (like `dev:web`). Recipe: `docs/howto/clickdummy.md`. Not a product feature.
- `npm run clickdummy:build -- <area>/<topic>`: builds that clickdummy as one static HTML file (`dist/clickdummy.html`, opens over `file:///`, for reviews and `impeccable shot`).
- `npm run format`: formats source and configuration with oxfmt (`.oxfmtrc.json`); `npm run format:check` only checks. Run `npm run format` before committing.
- `npm run check:fast`: typecheck, oxlint and the unit tests (projects `node`, `node-io`, `dom`, `renderer-node`, `ssr`, `clickdummy`) affected by uncommitted changes (`vitest --changed`), all side by side, no coverage, no ESLint rules tests. The typecheck is incremental (state in `.tsbuildinfo/` per worktree): the first run takes about as long as `vue-tsc` (2 to 3 min under load), later runs well under a minute plus the tests. A change in `src/shared` selects most of the suite. Commit first and it runs no tests (`-- <ref>` or `-- --changed <ref>`, or `CHECK_FAST_REF=<ref>`, compares with a ref, e.g. `npm run check:fast -- feature/fundament`). Not a substitute for `check`.
- `npm run test:watch`: vitest watch mode for `node`, `node-io`, `dom`, `renderer-node`, `ssr`, `clickdummy`. Single projects: `npx vitest run --project node|node-io|dom|renderer-node|ssr|clickdummy|lint` (`lint` runs the `tests/lint/` rules, which start ESLint and are slow).
- `npm run check`: dependencies, format check, typecheck, lint, unit tests, a build with the entry budget (`npm run budget`) and quality (fallow: dead code, import cycles, boundaries, duplicates and every complexity or CRAP finding block; complexity and CRAP are measured with the coverage from `npm test`). ESLint `max-lines` is an error (400 code lines per file under `src/`, 450 under `tests/`). Only `check` (via `npm test`) measures coverage. It stays the condition before moving a ticket to review.
- **Resource budget:** before running heavy work side by side (`npm run check`, E2E runs, writer subagents), measure free memory and logical cores of the machine you are on (Windows: `Get-CimInstance Win32_OperatingSystem` for `FreePhysicalMemory`, `Win32_ComputerSystem` for `NumberOfLogicalProcessors`; macOS: `vm_stat`, `sysctl hw.ncpu`; Linux: `free -g`, `nproc`) and size the work to it. Rough needs: one E2E run about 4 GB and 4 cores, one `npm run check` up to about 10 GB with `MINIMAP_TEST_WORKERS=4` (measured in infrastructure/27), one writer with its fast checks about 2 GB and 2 cores; keep a quarter of the memory free, and count what other sessions already run. A smaller budget means a smaller team: fewer writers at once, heavy runs one after another.
- Auf ausgelasteten Rechnern begrenzt `MINIMAP_TEST_WORKERS` die Vitest-Worker in `npm run check` und `npm run check:fast`. Die Variable nimmt eine positive ganze Zahl an. Ohne sie nimmt Vitest lokal die Hälfte der Kerne, in der CI (`CI` gesetzt) seine Vorgabe. Beispiele stehen unter [Unit- und Komponententests](docs/electron-testing.md#unit--und-komponententests).
- `npm run quality:change`: `fallow audit` against the merge base with `main` (`-- --base <ref>` for another base). A change must not add a finding. Run it before moving a ticket to review.
- `npm run check:full`: adds E2E and builds, checks and starts the package of the current system (Windows x64, macOS Apple silicon, Linux x64). Only on request.
- `npm run test:e2e`: E2E alone, serially (about 20 min). Faster: `npm run test:e2e:kern` runs the main paths (about 3 min), `node tests/e2e/run.mjs --files=07,raster` only the job folders and properties whose names start so, or a path from `tests/e2e/` such as `jobs/07-backlog-steuern/ticket` (after `npm run build:e2e`), `node tests/e2e/run.mjs --affected` the spec files your diff against `main` touches (`--list` only names them), and `npm run test:e2e:parallel` the whole suite in parts at once (about 7 to 8 min, sized to cores and memory, `--jobs=<n>`, parts balanced by the times in `tests/e2e/timings.json`; failed cases are repeated once alone). While working use the core or the files of your change; before review the parallel or full run. See `docs/electron-testing.md#schneller-weg`.
- `npm run live -- <befehl>`: starts the dev app with its own profile and drives it over CDP (screenshot, click, eval, widths, film of a transition, console log). Use it to see UI changes, container queries and state transitions in the real app before moving a ticket to review, and to reproduce bugs tests do not show. See `docs/howto/live-pruefung.md`; never resume, stop or write to the user's sessions without asking.
