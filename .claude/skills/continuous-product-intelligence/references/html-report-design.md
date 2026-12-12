# HTML report design system ("Kursbuch")

The visual system of the self-contained report that [`../scripts/build-html-report.py`](../scripts/build-html-report.py) writes to `<kb>/html/<RUN>.html`. All CSS, SVG symbols and JS are constants in that script (`CSS`, `SYMBOLS`, `JS`); fonts come from `scripts/fonts/`. This document records what the shipped build does, so a later change keeps the world intact. It is independent of the host product's own design system: the skill researches any product, so the report has its own world.

## Overview

**North star: the research run as a printed railway timetable book (Kursbuch).** Notices first, numbered tables, a symbol key, every entry cross-referenced by its ID. White page, near-black ink, one timetable red, hairline rules. The reader is a product owner and the team, at the desk, in a meeting or on paper: first see what to decide, then follow any ID to its evidence and back.

The world refuses the SaaS dashboard: no KPI tiles, no same-size cards, no shadows, no rounded boxes. Density is high, like a reference table, and structure comes from rules and numbers, not containers.

Key characteristics:

- Numbered tables (`01` Notices to `99` Register) are the organising unit; the number is always red.
- Rules, not boxes: a 3px ink rule closes the masthead, sheet head and footer; 1px rules separate rows.
- One grotesk in two widths: Archivo for reading, Archivo Narrow for numbers, IDs and labels.
- State is a drawn monochrome mark beside a word, never a colour and never a mark alone.
- Offline and printable: one file, no network, a print layout with appendix and page footer.

## Colors

One accent on structure, the rest is ink on paper. Tokens live on `:root`; dark mode swaps them under `prefers-color-scheme: dark`.

| Token | Light | Dark | Role |
|---|---|---|---|
| `--paper` | `#fff` | `#131518` | Page, sticky rail, sheet pane, open route stops |
| `--ink` | `#16181b` | `#e8e9eb` | Text, heavy rules (3px masthead/sheet/footer, 2px table top, 1px `h2` and `th` underline), pressed chip fill |
| `--soft` | `#5d636c` | `#a0a6ae` | Secondary text: subtitles, field labels, route stops, counts, inactive tabs |
| `--rule` | `#d9dbde` | `#33373d` | 1px structural rules: rows of notices, rail tab dividers, margin rail, inputs, every 5th table row |
| `--hair` | `#eceef0` | `#25282d` | Lightest row rule inside tables, key and findings |
| `--red` | `#b8202f` | `#f06a73` | Timetable red, structure only (see the rule below) |
| `--tint` | `#f6f6f4` | `#1a1d21` | Table row hover, `pre` background |
| `--sel` | `#f3d3d6` | `#5a2a2f` | `::selection` |

**Chart ramp.** The overview's bars use an ordinal ink ramp, one hue, darker = stronger: `--v1` `#16181b` / `#e8e9eb`, `--v2` `#5d636c` / `#a0a6ae`, `--v3` `#9aa0a8` / `#656b73` (light / dark), checked with the dataviz validator in `--ordinal` mode against `#fff` and `#131518`. Two states carry texture as a second channel: "missing or n/a" is an outlined paper segment, "unknown" a dashed `--v2` outline, echoing the dashed circle of its state mark. No other colour enters a chart.

Outside the tokens: the sheet scrim `rgba(14,15,17,.42)` (both modes) and the print page-footer grey `#5d636c` (paged-media margin boxes).

**The Timetable Red Rule.** Red marks structure and navigation only: table numbers (margin rail, tab rail, footer run ID, sheet title ID), the masthead run label, the active tab underline, route lines and stops, link underlines, sort chevrons, findings counters, the `+`/`−` of collapsible reports, focus rings and `accent-color`. Red never fills a status, a severity, a priority or a bar; it never carries meaning about the content.

## Typography

**Families.** `--sans`: "Archivo" (fallback Helvetica Neue, Helvetica, Arial). `--narrow`: "Archivo Narrow" (fallback Archivo, Helvetica Neue, Arial). Both are embedded as WOFF2 data URIs (latin and latin-ext subsets, variable weight 100–900, SIL OFL, licence files beside them). Code uses the system monospace stack. `body` sets `font-variant-numeric: tabular-nums` globally so figures line up in every column.

**The narrow face's job.** Archivo Narrow is the timetable's number and label face: table numbers, entity IDs (`DEC-0001`, `REC-0005`), route stop labels, `th`, section `h2`, register group heads, field labels (`dl.f dt`), statement tags (`FAKT`, `HYPOTHESE`), chips, the close button and counters. Running text, titles and table cells stay in Archivo. Don't set prose in the narrow face, and don't set IDs in the wide one.

| Role | Face, weight | Size / line | Notes |
|---|---|---|---|
| Masthead title `h1` | sans 700 | 32px / 1.1, −.015em | 26px under 760px |
| Margin table number | narrow 700 | 40px / 1, red | 28px mobile, 24px print |
| Sheet title | sans 700 | 25px / 1.2 | ID in narrow 700 17px red before it |
| Notice question, `h3` | sans 600 / 700 | 17px / 1.4 | |
| Body | sans 400 | 16px / 1.55 | Prose capped at 70–76ch; print 10pt |
| Table cell | sans 400 | 14px | ID cell narrow 700 13.5px; print 8.5pt |
| Section `h2` label | narrow 700 caps | 13px, .12em | 1px ink rule under it; the heading of a table's block |
| `th` | narrow 700 caps | 12px, .06em | Bottom-aligned, sortable |
| Route, chips | narrow | 12.5px | |
| Meta, key, fields | sans | 13–13.5px | |

Uppercase tracked text is reserved for labels that *are* the heading or the column head (`h2`, `th`, register group heads, `Verlinkt von`, the close button, the masthead run label beside its value). It is never a decorative line placed above a heading.

## Layout

**The margin column.** Masthead, tab rail, every table section and the footer share one grid: `150px` margin column, `32px` gap, fluid main column, `40px` page gutter. The margin column holds the table number (sticky at `top: 64px`), its name and labelled counts (`6 Entscheidungen`, `9 Empfehlungen`), closed by a 1px vertical rule. In the tab rail, that column holds the ID jump field.

- Section padding `26px` top, `40px` bottom; each section ends with a 1px rule.
- Table 01 splits the main column into content and a `320px` aside (symbol key, priority timetable), gap `40px`.
- Notice rows: `96px` ID column, `16px` gap, `12px` vertical padding.
- Spacing is a loose set of observed values (4, 6, 8, 10, 12, 14, 16, 18, 26, 32, 40px), not a formal scale; reuse these values.
- `scroll-padding-top: 64px` keeps targets clear of the sticky rail.

**Breakpoints.**

- `≥1101px`: table heads stick under the rail (`top: 43px`, the rail's height); `.tw` stops scrolling horizontally so stickiness works.
- `≤1100px`: the 01 aside drops below the content.
- `≤760px`: margin column collapses into a heading line (number and name inline, counts hidden), gutters 18px, rail becomes a scrolling strip with a fade mask, the ID jump moves under it, notices go single-column, field label column 110px.

**Motion.** One transition: the detail sheet slides in 28px with opacity, `.22s cubic-bezier(.2,.8,.2,1)`, via `@starting-style`. Smooth scrolling. Both are switched off under `prefers-reduced-motion`.

## Elevation and depth

Flat. No `box-shadow` for depth anywhere. Hierarchy comes from rule weight (3px ink > 2px ink > 1px ink > 1px rule > 1px hair) and from the red number. The one layered element is the detail sheet: a full-height pane with a 3px ink left rule over a dark scrim. The active tab's `box-shadow: inset 0 -3px 0 var(--red)` is an underline rule drawn with the shadow property, not elevation.

## Shapes

Square. `border-radius: 0` on inputs, chips and buttons; nothing is rounded except circles that are part of a sign (route stops, state marks). Borders are full-bleed rules, not boxes; the few framed elements (inputs, chips, close button, competitor grid cells, embedded-report frame) use 1px lines.

## State marks

Seven SVG symbols in `SYMBOLS` (16×16 viewBox, 1.5 stroke, `currentColor`, rendered 15px): 

| Mark | Drawing | Meaning (examples from `MARK`) |
|---|---|---|
| `full` | filled circle | high, available, released, confirmed, decided |
| `half` | right half filled | medium, partial, emerging, high-priority, competitive-necessity |
| `open` | empty circle | low, planned, candidate, monitor, needs-validation |
| `unknown` | dashed circle | unknown, unverified, unassessed |
| `no` | struck circle | not-available, missing, rejected, stale, deferred |
| `dec` | warning triangle | proposed (a decision awaiting the product owner) |
| `prop` | diamond | proposal, not released |

**The Word Beside Rule.** A mark always stands beside its word inside `.w` (`word()` renders both); the mark is `aria-hidden`. Marks are monochrome ink, never red or any status colour. A new value gets a mark by joining a set in `MARK`; a new mark needs a key line (`k_<mark>` label) in the symbol key of table 01.

## Components

**Masthead.** Same three-part grid: red narrow caps run label and run ID in the margin; `h1` "Product · Research" with a soft one-line summary (entry count, completion date); a compact `dl` of status (as mark and word), mode, gates `n of m`, execution and baseline link. Closed by the 3px ink rule.

**Tab rail.** Sticky bar on paper with a 1px rule under it. Tabs are separated by 1px vertical rules; each shows its red narrow number and its name in soft text, ink on hover and when active; the active tab (set by an IntersectionObserver, with `aria-current`) gets the 3px red underline. The margin column holds the "Zu ID springen" field, which jumps to an ID on Enter and reports an unknown ID through the browser's validity message.

**Margin rail.** The numbered table head in the margin column, sticky while its section scrolls: red number, name, labelled counts.

**Overview ("Auf einen Blick").** First block of table 01, full body width, above the decisions. A row of four figures (narrow 28px proportional numerals above a soft label, split by 1px rules), each a link to its table; then a 2px ink rule and four panels in a ruled grid (4 columns, 2 below 1280px, 1 below 760px). Each panel: narrow caps title with an "open table" link, then rows of name, figure and an 8px bar with 2px paper gaps, square ends. Panels: gaps and opportunities per priority class (ink and light ramp step, scaled to the largest class; a row opens the gap or opportunity table filtered to that class through `data-chip`), capability states of the product and each competitor (100% bars in five states, figure `available / total`, row links to the competitor sheet), user problems by severity, evidence by class (filtered link) with a confidence bar under a hair rule. Every segment has a `title` with word and count, every row an `aria-label`; the tables below are the table view. It is a reading aid, not a dashboard: no tiles, no fills behind panels, no colour beyond the chart ramp.

**Notice with route.** The 01 row for each proposed decision: ID, question, and beneath it the route, a line of stops from decision to recommendation, gaps/opportunities and up to two evidence notes. The origin is a filled red dot; each following stop is a red ring with a soft narrow ID, joined by 20px red bars. A stop that is not in the report renders as a dotted soft ID without a link. The route repeats at the head of decision, recommendation and backlog sheets.

**Ruled tables.** `table.t`: 2px ink top rule, 1px ink under the head, hair rules between rows and a `--rule` line after every 5th row for scanning. ID cells are narrow bold links with the red underline. Heads sort on click or Enter/Space with a red SVG chevron (mask image) and `aria-sort`; cells carry `data-s` sort keys for levels and priorities. Above each table a tools row: search field, group chips (pressed chip inverts to ink), live count `n / total`. The capability matrix keeps competitor names in its sticky head.

**Competitor grid.** `.cards` is a ruled grid of shared 1px cell borders (red ID, name, soft meta lines), read like timetable cells. It is not a set of floating cards: no gaps, no fills, no radius.

**Detail sheet.** Each entity has a `:target` sheet: right-hand pane up to 820px over a scrim; sticky top with a square narrow-caps close link (`SCHLIESSEN`), Escape also closes. Head: red narrow ID and title, a soft sub line of type and key states, closed by the 3px ink rule; then the route, a `dl.f` field list (150px narrow soft labels, German field labels from `FIELDS`), the "Verlinkt von" backlinks grid grouped by type, then the note body with statement tags as narrow caps (`FAKT` in ink, others soft).

**Register (99).** Three-column flowing index (`columns: 3 260px`), grouped by type under narrow caps heads with a 1px ink rule; each entry an 84px narrow bold ID and its title, ID red on hover.

**Collapsible reports (90).** `details` rows ruled at the bottom; the marker is a red narrow `+`/`−`, not a glyph icon or chevron font.

**Footer.** 3px ink rule, red narrow run ID in the margin column, soft colophon.

## Print

`@page` margins 14mm/12mm; page footer in the margin boxes: product and run bottom-left, `Seite n` bottom-right, 8pt grey. Rail, tools and sheets are hidden; the margin column collapses into inline headings; tables shrink to 8.5pt with wrapping heads and rows that don't break. External links print their URL after the text. The `.appendix`, hidden on screen, starts on a new page and prints every decision and recommendation sheet (title, sub, route, fields) so the routes resolve on paper. Collapsed reports print expanded.

## Do's and don'ts

- **Do** add a new section as a numbered table (`SECTIONS`), with its red number in margin and rail.
- **Do** put every state through `word()` so it gets its mark and its word.
- **Do** use the token variables; a new colour needs a light and a dark value.
- **Do** keep labels in the catalogue (`LABELS`, `WORDS_DE`, `FIELDS`) for both languages.
- **Don't** add cards, tiles, KPI blocks, shadows, rounded corners or filled panels. The overview's figure row is the one place for large numbers; keep it to four, each linked.
- **Don't** use red, or any colour, for status, severity or priority; red stays on structure.
- **Don't** use Unicode glyphs or emoji as icons or arrows; draw an SVG symbol or use a rule.
- **Don't** put a mark without its word, or a decorative tracked-caps line above a heading.
- **Don't** load anything from the network; fonts and symbols stay embedded.
