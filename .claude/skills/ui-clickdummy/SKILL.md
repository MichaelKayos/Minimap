---
name: ui-clickdummy
description: Builds and iterates a clickable HTML prototype of a Minimap screen in the real app styling, under .scratch/<area>/prototype/. Use when asked for a "Clickdummy", "Prototyp", "Mockup" or to try out UI for a ticket before building it.
---

# Clickdummy for a Minimap screen

A clickdummy answers UI questions for a ticket before the Vue code is written. It is one HTML file that looks like the app, runs in a desktop browser, saves nothing and gets reviewed and changed in rounds with the user. Reference build: `.scratch/workflow-board/prototype/epics/` (README and `clickdummy.html`).

## Before building

1. Read `CLAUDE.md`, `PRODUCT.md`, `DESIGN.md` and `GLOSSARY.md`, then the area's `spec.md` and the tickets the screen belongs to. The decisions in the spec are the brief; the clickdummy shows them, it does not invent new ones.
2. If the impeccable skill is available, load it and run its `context` step once. The surface is Operate mode: precision and restraint, patterns the app already has.
3. Ask the user at most three things, with a recommended option first: which flows to show, which data (this repo's real areas under `.scratch/` or a made-up repo), and anything the spec leaves open that changes the layout.

## Build

- **Place:** `.scratch/<area>/prototype/<topic>/clickdummy.html` plus `README.md` (how to click through, what is real and what is invented, hash links). Link it from the ticket under `## Comments`.
- **One file, no build:** plain HTML, CSS and JavaScript, no framework, no CDN. Check the script with `node --check` on the extracted `<script>` before every screenshot; a syntax error gives a blank page.
- **Real styling, copied, not imitated:** copy the design system from `src/renderer/src/styles/` (tokens, base, buttons, fields, dialogs, pages; `src/renderer/src/styles.css` lists the modules) and the CSS of the components the screen uses (for example `components/workflow/FeatureRow.vue`, `ContextMenu.vue`) verbatim, and say in a comment where each block comes from. A page that sits next to an existing one reuses that page's header, spacing and back link exactly; only add CSS for what is new.
- **Rules from DESIGN.md that reviews check first:** colour is state (amber needs you, blue running) and always comes with a status word; no shadows, no side stripes, at most one primary button, no text under 12 px, German UI text in the app's tone.
- **No explanatory text:** the mocked app shows labels, status words, counts and actions, nothing that explains them. No hint lines on cards or tiles ("Endet mit dem Fenster", "Letzte Ausgabe bleibt lesbar"), no tooltips that describe behaviour, no detail sentence in a dialog whose title already says it (keep only texts the app already has). The user calls these AI slop. Hints for clicking through belong in the "Prototyp" panel or the README, never in the app area.
- **State and entry points:** keep all state in one object and render from it. Support hash links for every state worth a screenshot (`#epic=…`, `#search=…`, `#dialog=…`, `&panel`), so reviews and the user can jump straight there.
- **Prototype panel:** a quiet "Prototyp" button opens a side panel with a log of what would be written to which file (spec.md, workflow.json and so on), toggles for edge cases, and a reset. Remembered UI state (collapsed sections) goes to localStorage and is cleared by reset.
- **Two datasets from the start:** the real or small one, and a stress set behind a toggle and a hash (`#game` in the reference: many features, one group with twelve). Size problems show up only with many items; do not wait for the user to find them.
- **Edge cases as data:** empty group, everything archived, an unknown or unregistered reference, very long names.

## Check

Run the impeccable launcher from the skill's base directory (`scripts/impeccable`, or `impeccable.cmd` on Windows without `sh`):

- `impeccable shot "file:///<absolute path>/clickdummy.html#<state>" --viewport 1280x900,1030x900,700x900 --out <dir>`; 1030 is roughly the real main area beside the 252 px sidebar. Use the full `file:///` URL; a relative path with a hash fails. Look at every PNG.
- `impeccable detect --json <file>`. Values copied from the app are not drift: `#355484` (selection), `#ffc4c6` (danger hover) and the striped blocked segment of the progress bar are known false positives.
- Without impeccable: open the file in a browser at the same widths.

Say plainly what was only seen in screenshots and what was clicked through.

## Review rounds

When the user asks for a review: run the impeccable critique with two sub-agents in parallel, one for the design review (Nielsen scores, cognitive load, personas, findings P0–P3 marked [HTML] or [SPEC]) and one for the detector; brief both with the stress state. Then fix in one improvement and polish pass, re-shoot and report before and after numbers (for example items in the first viewport, card heights).

Lessons from earlier rounds:

- Things of different kinds need their own form: a container card needs its own progress and a visible difference, not only something missing.
- The height of a card must not grow with the number of its children. Show only what needs attention, with names, capped with "+n"; the full list belongs to the opened view.
- Do not show the same fact twice on one card (chip and line).
- Explanatory sentences go, also under headings (see "No explanatory text" above). Before each screenshot, read every visible sentence and ask whether it is a label or an explanation.
- Fixed order is calm only if what needs the user is still visible on the first screen; otherwise add one quiet summary line rather than reordering.
- Dialogs with many items: search field with focus, list with fixed height that scrolls, groups with the likely ones open, a "n ausgewählt" count.

## Record

Every decision the user takes during iteration goes into the area's `spec.md` as a numbered decision, and into the criteria of the affected tickets. Keep the README's hash links current. Commit after each round; the user reviews in the browser, not in the diff.

## Follow-up

Once the user accepts the clickdummy, close its ticket. Then ask the user with `AskUserQuestion` how to go on:

1. **Build the whole feature now (Recommended):** the `implement-feature` skill builds every ticket of the area in parallel waves, then verifies, reviews and polishes the whole, up to the review column.
2. **Hand over to the Autopilot:** the `ready-for-orchestrator` skill checks every ticket of the area and hands the ready ones to the Autopilot.
3. **Build one ticket:** the `implement-ticket` skill for the next ticket, naming that ticket and its open blockers.
4. **Another round:** keep iterating the clickdummy.
