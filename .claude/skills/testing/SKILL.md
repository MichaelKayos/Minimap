---
name: testing
description: Minimap's test strategy. Covers which layer a test belongs in (unit, component, SSR, lint rule, port conformance, web smoke, E2E journey), where its file lives, which helpers it uses and which checks prove it. Use when writing, moving or reviewing tests, when deciding how to test a change ("wie testen", "Test schreiben", "E2E", "Journey"), or when a ticket's criteria need test evidence.
---

# Testing in Minimap

Every test sits on the **lowest layer that can observe the behaviour**. Coverage, CRAP and mutation scores come from the Vitest layers (`npm test`). E2E proves user journeys across real boundaries and is not counted for coverage (`docs/e2e-teststrategie.md`). Test names, comments and docs are German. Identifiers are English.

Work the steps in order. Each step ends on its criterion.

## 1. Pin the behaviour

Write one sentence: trigger → observable result. If it's a bug, the sentence names the wrong result as well.

Done when: the sentence names who or what triggers, and what is observable afterwards (a return value, DOM, a file, PTY input, a window).

## 2. Pick the layer

Go down the ladder and stop at the first layer that can observe the result from step 1:

| Layer | Observes | Lives in | Helpers | Runs in |
| --- | --- | --- | --- | --- |
| Unit `node` | logic in `src/main`, `src/shared`, `src/preload`, `scripts/` | `tests/unit/<path in src>/<Name>.test.ts` | port fakes `tests/fakes/`, `tests/unit/builders.ts`, `sid`/`sids` from `tests/fakes/session-id.ts`, `tests/unit/fake-window.ts`, data from `fixtures/<area>/` | `npm test` |
| Unit `renderer-node` (pure module) | logic next to a component (`.ts` in `src/renderer/`) or a store, without DOM and without `.vue` | `tests/unit/renderer/src/…/<Name>.node.test.ts` (no happy-dom, no `setup-dom.ts`: one fake API per file; reset it in `beforeEach` with `useFakeApi(createFakeApi())` if a test needs a fresh one) | as above, `fakeApi()` from `tests/unit/api-module.ts` | `npm test` |
| Component `dom` | wiring to the API, events, focus, roles and texts in the DOM of one component | `tests/unit/renderer/src/…/<Name>.test.ts` | `mountWithApp()` (`tests/unit/mount.ts`), fake API from the contract (`api.emit(…)`), never `vi.mock` of `app/api` | `npm test` |
| SSR | markup of a component without a DOM | `<Name>.ssr.test.ts` beside it | `renderHtml` (`tests/unit/renderer/src/components/render.testutil.ts`) | `npm test` |
| Lint rule | a rule of ESLint or fallow fires and allows what it should | `tests/lint/<regel>.test.ts` | | `npx vitest run --project lint` |
| Port conformance | every adapter of a port keeps the same contract | `tests/pty/`, `tests/files/`, `tests/file-watcher/`, cases as data under `fixtures/` | | `npm test`; real node-pty: `npm run test:pty` |
| Web smoke | the renderer runs in Chromium and WebKit against `dev:web` | `tests/web/` | | `npm run test:web` |
| E2E journey | a user's way across a real boundary: window and focus, IPC, file system and watcher, PTY, system menus and dialogs, restart | `tests/e2e/jobs/<NN>-<job>/`; checks without a user trigger in `tests/e2e/eigenschaften/`, see step 3 | `tests/e2e/support/`, `host.*` from the driver | `npm run test:e2e` |

Platform behaviour (only on Windows or macOS: key bindings, clipboard paste, the stop question, shell quoting, the terminal renderer) is never a journey. It belongs in a unit, component or PTY test, which the CI job "Plattform" runs on macOS and Windows (ADR 0023, testing/64). Journeys run on Linux in every pull request and nightly on macOS and Windows, with the same cases and none skipped. A journey or property never checks the OS (`isMac`, `isWindows`, `process.platform`; ESLint rule `e2e/no-platform-checks`). What the test driver must do differently per OS lives in neutrally named helpers under `tests/e2e/support/` (`system.mjs`, `folders.mjs`), and step names don't branch either.

Logic belongs in TypeScript beside the component, not in the `.vue` file. If the behaviour lives in a template condition, extract it first and test it as a unit (ADR 0010). What happy-dom cannot show stays E2E: focus after `showModal()`, `:modal`, layout and scrolling.

Done when: you can name the layer, and you can say why the layer below cannot observe the result.

## 3. Follow the layer's recipe

- Unit, component, SSR: the conventions in `docs/electron-testing.md`, section "Unit- und Komponententests". Split long test files by topic into `<Name>.<thema>.test.ts` with a shared `<Name>.testutil.ts`, and keep `vi.mock` in each file. For a new port, add its fake under `tests/fakes/` and its conformance suite (`docs/howto/port-mit-adapter.md`).
- Stored or foreign data: read it through the Valibot schema in the test as well. Results are values or a `reason`, never thrown errors. Assert on the `reason` (`docs/architecture.md`).
- E2E: read `docs/e2e-teststrategie.md` first. It has four conditions a journey must meet, the job catalogue and size limits. Write the journey in its job's folder under `tests/e2e/jobs/` with the recipe `docs/howto/e2e-journey.md`. Checks with no user trigger (load, `app://`, diagnostics) go to `tests/e2e/eigenschaften/`; the stage `fake` runs them.
- Common changes (request or event, view, dialog, setting, menu command, ticket field) each have a recipe under `docs/howto/` that names its test files.

Done when: the test file sits where the recipe says, and it uses the recipe's helpers.

## 4. See it red

Take the behaviour back in `src/` (comment out a line, flip a condition), run the single test, and confirm it fails for the reason in step 1. Then restore the line. For a bug, the test is red on the unfixed code before you write the fix.

Done when: you saw the failure message for this reason, and `git diff src/` shows only intended changes.

## 5. Prove it

Run each one that applies:

| What changed | Command |
| --- | --- |
| while working | `npx vitest run <path>`, then `npm run check:fast` |
| before moving a ticket to review | `npm run check` and `npm run quality:change` |
| anything under `tests/e2e/` or a journey's path through the app | `MINIMAP_E2E_GREP='<Job> › <Use Case>' npm run test:e2e -- --stage=fake` (whole use case in one profile) |
| PTY adapter, ConPTY, the packaged app | `npm run test:pty`, `npm run check:full` (only on request) |

Measure free memory and cores before running heavy work side by side. One `check` or E2E run needs about 4 GB and 4 cores (`AGENTS.md`, "Resource budget"; `MINIMAP_TEST_WORKERS` limits Vitest).

Done when: every command that applies passed. A failing run goes into the ticket under `## Comments` with its output.

Flaky E2E cases: `retries` stays 0. The nightly flake run (`.github/workflows/flakes.yml`) writes a flake list per case. A case that fails at least twice in ten runs on its system gets a cause ticket and goes into `test.fixme` with the ticket number (`<area>/<NN>`) in the comment right above it (ESLint rule `e2e/fixme-with-ticket`). The ticket takes it out again once the cause is fixed. Details: `docs/electron-testing.md`, "Flakes und Quarantäne".

## Reviewing tests

Hold each test against steps 2 to 4:

- Is it on the lowest layer that can observe the result?
- Does it assert the observable result rather than internals?
- Could it go red?
- An E2E test that crosses no boundary belongs a layer down.
- A component test that checks logic means the logic should be pulled out of the component.
- Name the layer it should move to.
