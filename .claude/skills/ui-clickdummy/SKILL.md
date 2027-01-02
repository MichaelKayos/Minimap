---
name: ui-clickdummy
description: Builds and iterates a clickable prototype of a Minimap screen from the app's real Vue components (Clickdummy-Werkbank), under .scratch/<area>/prototype/. Use when asked for a "Clickdummy", "Prototyp", "Mockup" or to try out UI for a ticket before building it.
---

# Clickdummy for a Minimap screen

A clickdummy answers UI questions for a ticket before the app code is written. It is a Vue entry on the Clickdummy-Werkbank (`scripts/clickdummy/`): the app's real components, stores, texts and styles with the fake transport and sample data of `npm run dev:web`, so it looks like the app because it is the app. It runs in a desktop browser, saves nothing and gets reviewed and changed in rounds with the user. Reference build: `.scratch/hotkeys-anzeigen/prototype/uebersicht/` (README, `main.ts`, `Uebersicht.vue`, `zustaende.ts`). Recipe: `docs/howto/clickdummy.md`. No product feature: nothing of it goes into `src/` or the package.

## Before building

1. Read `CLAUDE.md`, `PRODUCT.md`, `DESIGN.md` and `GLOSSARY.md`, then the area's `spec.md` and the tickets the screen belongs to. The decisions in the spec are the brief; the clickdummy shows them, it does not invent new ones.
2. If the impeccable skill is available, load it and run its `context` step once. The surface is Operate mode: precision and restraint, patterns the app already has.
3. The clickdummy belongs to a pull request in the stage `design`: `start-pr "<title>" design` opens one if the work has none, `stage-pr design` moves it there from any other stage.
4. Ask the user at most three things, with a recommended option first: which flows to show, which data (this repo's real areas under `.scratch/` or a made-up repo), and anything the spec leaves open that changes the layout.

## Build

- **Place:** `.scratch/<area>/prototype/<topic>/` with `main.ts`, your own drafts as `.vue` files next to it and a `README.md` (how to click through, what is real and what is invented, hash links). Link it from the ticket under `## Comments`. Start it with `npm run clickdummy -- <area>/<topic>` (dev server with reload, port 5175 or the next free one).
- **Scope first, small by default:** a clickdummy shows its own context, not the app. `root` is the page or component the question is about (a dialog, a settings group, a card list), wrapped in a draft `.vue` that gives it the room it has in the app; the design system comes along anyway (`styles.css`, tokens, i18n, the real components it uses). Mount the whole window (`App.vue`) only when the question needs the window itself (navigation between areas, sidebar, layout of the whole frame), and then build with `--app`. A scoped build is about 1 MB and builds in about 10 s; one with `App.vue` about 5 MB and 30 to 50 s.
- **Entry:** `main.ts` calls `mountClickdummy({ root: () => import('./Draft.vue'), data, loadData, states, edgeCases, host, language, hint })` from `@clickdummy/kit`. Never import components in `main.ts` itself, only through `root` (the kit sets `window.minimap` first). What is new is a draft `.vue` in the topic folder.
- **Real components, not copies:** import from `@src/renderer/src/…` and `@src/shared/…` and use the app's texts from the catalog. Do not copy CSS or rebuild markup that a component already has. A draft is written as it will live in the app (real tokens, base styles, i18n keys), because on build it moves to `src/` as it is. Types are checked by `tsconfig.web.json`; `src/` never imports from `.scratch/` or `scripts/clickdummy/` (ESLint).
- **Rules from DESIGN.md that reviews check first:** colour is state (amber needs you, blue running) and always comes with a status word; no shadows, no side stripes, at most one primary button, no text under 12 px, German UI text in the app's tone.
- **No explanatory text:** the mocked app shows labels, status words, counts and actions, nothing that explains them. No hint lines on cards or tiles ("Endet mit dem Fenster", "Letzte Ausgabe bleibt lesbar"), no tooltips that describe behaviour, no detail sentence in a dialog whose title already says it (keep only texts the app already has). The user calls these AI slop. Hints for clicking through belong in the `hint` option (top of the panel) or the README, never in the app area.
- **States and hash links:** `states` names the states worth a screenshot (`{ offen: 'Übersicht offen' }`); the first applies without a hash. A draft reads and changes the state with `useClickdummy()` (`state`, `isOn(edgeCase)`, `load`). Hash: `#<state>`, `&last` (load data), `&<edgecase>`, `&host=darwin|win32|linux`, `&lang=de|en`, `&panel` (opens the panel). The state changes without reload; load data, edge cases, host and language reload.
- **Panel "Prototyp":** the kit adds it (a dashed button, not part of the app) with the states, edge-case switches, host and language, "Zurücksetzen" (clears localStorage and the log) and the log of what would be written (every write request through the fake transport, latest first). Do not build your own panel.
- **Data:** `data(sample)` adds or replaces answers of the sample data with `sample.answer(contract.…, fn)`; `sample.emit` fires an event. `loadData` is the second dataset for load, behind `#last` (many items, one group with twelve): size problems show up only with many items, so build it from the start. A pure-logic pilot may have none; say so in the README.
- **Edge cases as data:** `edgeCases: { name: { label, data } }`, a switch each: empty group, everything archived, an unknown or unregistered reference, very long names.
- **What the browser lacks:** no native menu, no real terminals, no Electron. Stand in for what a draft needs as a state or in the draft (the pilot catches the menu key itself); do not change app code for the clickdummy.
- **Old clickdummies:** existing single-file `clickdummy.html` stay as they are and are not migrated (decision 9 of `.scratch/user-interface/specs/clickdummy-werkbank.md`); new ones are built with the Werkbank.

## Check

- Work in the dev server (`npm run clickdummy`, reload in about a second); build only to share or to shoot pictures.
- Static build: `npm run clickdummy:build -- <area>/<topic>` (add `--app` when `root` is `App.vue`) writes `dist/clickdummy.html`, one portable file (not in the repo) that opens over `file:///`. It prints size, build time and the biggest parts, and fails over the budget (4 MB, with `--app` 8 MB) with the import chains that pull the biggest parts in. Cut there: use a smaller real component as `root`, or give the draft data instead of the component that drags in a heavy part (terminal, editor, graph). Do not raise the budget.
- `impeccable shot "file:///<absolute path>/dist/clickdummy.html#<state>" --viewport 1280x900,1030x900,700x900 --out <dir>`; 1030 is roughly the real main area beside the 252 px sidebar. Run the impeccable launcher from the skill's base directory (`scripts/impeccable`, or `impeccable.cmd` on Windows without `sh`). Use the full `file:///` URL; a relative path with a hash fails. Without a system Chrome set `IMPECCABLE_BROWSER` to the Chromium of Playwright (`~/.cache/ms-playwright/chromium-*/chrome-linux*/chrome`, after `npx playwright install chromium`). Look at every PNG. The "Prototyp" button is not part of the app and can cover a dialog footer at 700 px (user-interface/19); say so when you judge such a shot. In a Claude Code cloud session it does not start (root); take the picture with the command in `docs/howto/clickdummy.md` instead.
- `impeccable detect --json <file>` on the drafts. Values from the app's own components are not drift.
- Say plainly what was only seen in screenshots and what was clicked through.

## Review rounds

When the user asks for a review: run the impeccable critique with two sub-agents in parallel, one for the design review (Nielsen scores, cognitive load, personas, findings P0–P3 marked [DRAFT] or [SPEC]) and one for the detector; brief both with the stress state. Then fix in one improvement and polish pass, re-shoot and report before and after numbers (for example items in the first viewport, card heights).

Lessons from earlier rounds:

- Things of different kinds need their own form: a container card needs its own progress and a visible difference, not only something missing.
- The height of a card must not grow with the number of its children. Show only what needs attention, with names, capped with "+n"; the full list belongs to the opened view.
- Do not show the same fact twice on one card (chip and line).
- Explanatory sentences go, also under headings (see "No explanatory text" above). Before each screenshot, read every visible sentence and ask whether it is a label or an explanation.
- Fixed order is calm only if what needs the user is still visible on the first screen; otherwise add one quiet summary line rather than reordering.
- Dialogs with many items: search field with focus, list with fixed height that scrolls, groups with the likely ones open, a "n ausgewählt" count.

## Record

Every decision the user takes during iteration goes into the area's `spec.md` as a numbered decision, and into the criteria of the affected tickets. Keep the README's hash links current. When the work has a PR, put the screenshot of the state that shows the idea best into its description (`docs/howto/bild-im-pull-request.md`) and replace it when a round changes that state. Commit after each round; the user reviews in the browser, not in the diff.

## Follow-up

Once the user accepts the clickdummy, close its ticket. Then ask the user with `AskUserQuestion` how to go on:

1. **Build the whole feature now (Recommended):** the `implement-feature` skill builds every ticket of the area in parallel waves, then verifies, reviews and polishes the whole, up to the review column.
2. **Hand over to the Autopilot:** the `ready-for-orchestrator` skill checks every ticket of the area and hands the ready ones to the Autopilot.
3. **Build one ticket:** the `implement-ticket` skill for the next ticket, naming that ticket and its open blockers.
4. **Another round:** keep iterating the clickdummy.
