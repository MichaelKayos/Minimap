---
name: design-system-audit
description: Audits Minimap's CSS against its design system under src/renderer/src/styles/ and moves general rules out of .vue files, verified by a computed-style comparison. Use when asked to audit, clean up or unify the design system or frontend styling ("Design-System prüfen", "Stile aufräumen", "vereinheitlichen"), or for the periodic design-system pass.
---

# Design-system audit

The design system is the CSS under `src/renderer/src/styles/`: `styles.css` imports the modules, each module's header says what it holds. Where a rule belongs is settled in `docs/architecture.md`, bullet **Aussehen (CSS)**: read it first, it is the yardstick for every finding. The goal of a pass: `.vue` files carry only their own component's rules, shared vocabulary lives once in `styles/`, and the screen looks the same afterwards except for changes the user chose.

Reference pass: commits "Design-System: allgemeine Stile aus den Komponenten geholt" and "Design-System: quadratische Symbolknöpfe und kleine Strichsymbole" on PR 20 (`git log --grep Design-System`).

## 1. Audit

Run `node .claude/skills/design-system-audit/audit.mjs` (modes `report`, `global`, `bodies`, `classes`, `grep <regex>`; `grep 'width: (30|14)px'` finds hand-sized buttons and icons) and read the **Styling** block of `npm run quality:change -- --base <ref>` (fallow: duplicate blocks, dead scoped classes). Then read every hit against the yardstick:

- **Unscoped block in a `.vue`**: always a finding. Either general vocabulary (to `styles/`) or a view's parts sharing rules (to a `.css` beside them, imported by the parent).
- **Same declaration block in 2+ files**: a pattern if it means the same thing (a 30 px square icon button, a 14 px line icon). Coincidence if only the values match (`overflow: hidden; text-overflow: ellipsis` on unrelated text).
- **Same class name in 3+ files**: usually just shared words (`.name`, `.actions`). Only a finding when the rules agree.
- **Near-misses**: the same pattern with drifted values (gap 7 vs 8 px, opacity .4 vs .48, 10 vs 12 px). Unifying them is a visible change; list it as such.
- **Redundant rules**: a component re-declaring what `styles/` already gives (outline on `:focus-visible`, disabled look on `aria-disabled`, `.quiet`'s transparent border).
- **Stale pointers**: comments, docs and skills naming a moved place (`grep -rn` for the old file or class).

Done when: every `audit.mjs report` hit is classified as finding or deliberate, and each finding names its target (`styles/<module>.css`, a new module, or a sibling `.css`) and whether it changes what the user sees.

## 2. Choose with the user

Group the findings (e.g. buttons and menus, dialog forms, pages, small utilities), one line each with the files affected and the visible changes. Ask which groups to do, recommended ones first. What stays deliberately local gets one line of why.

Done when: the user picked the groups.

## 3. Baseline

Start the web preview (`npm run dev:web`, launch config `web`, port 5174) and open `http://127.0.0.1:5174/` (localStorage is per origin; `localhost` is a different one). Inject `snapshot.js` (how: its header) and save a `base` for every view the groups touch: grid, sessions list, each dialog they style, backlog, board, ticket, explorer, file search, menus. Run `cmp` once right away.

Done when: every touched view has a base and the immediate `cmp` shows 0 differences (otherwise wait longer per step until it is stable).

## 4. Move

Work group by group, following [moving-rules.md](moving-rules.md): it holds the specificity and loading traps that make a move silently change the screen. Add classes in templates rather than renaming, update SSR tests that match markup, and fix stale pointers from step 1.

Done when: the chosen groups' rules exist once in their target and the copies are gone (`audit.mjs` no longer reports them).

## 5. Verify

- `cmp` on every based view: only the differences the user chose remain. Each other difference is a bug, fix it.
- What `cmp` cannot see (hover, `aria-disabled`, error states, views the preview cannot reach): compare selectors and weights by reading.
- `npm run format`, then `npm run check:fast`, `npx vitest run --project lint`, `npm run build`, `npm run budget`, `npm run quality:change -- --base HEAD` (on a committed change: `--base HEAD~1`).
- If `budget` fails because CSS moved from a lazily loaded view into `styles/`, tell the user the bytes and ask before raising `scripts/quality/entry-budget.json`.

Done when: all of the above pass, or each failure is reported with its output.

## 6. Report

What moved where, each visible change, what stays local and why, and what is left for the next pass. Commit only when the user asks.
