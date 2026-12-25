---
name: Minimap
description: A calm dark control room for a project and its Claude Code agents.
colors:
  base: "#111419"
  sidebar: "#15191f"
  surface: "#1a1f27"
  inset: "#13171d"
  hover: "#242c36"
  selected: "#23344e"
  line: "#2b333e"
  line-strong: "#45536b"
  field-line: "#414c5f"
  line-hover: "#53647d"
  line-accent: "#7896ca"
  text: "#ebeff5"
  muted: "#a4afbf"
  hidden: "#7e899a"
  accent: "#b7ceff"
  accent-bg: "#1a2331"
  primary-fill: "#c3d6ff"
  primary-fill-hover: "#d7e4ff"
  primary-ink: "#17233a"
  status-amber: "#f0bf78"
  status-amber-bg: "#251f18"
  status-amber-line: "#9c764c"
  status-green: "#83d6af"
  status-green-frame: "#5a8872"
  status-blue: "#a2bfff"
  status-blue-frame: "#5876ad"
  red: "#ffa9ac"
  red-ink: "#3a1214"
  red-bg: "#2b2023"
  stage-slate: "#a4afbf"
  stage-violet: "#c6b0ec"
  stage-teal: "#76cdc6"
  stage-orchid: "#e3a8d5"
  stage-moss: "#b4cb8e"
  stage-stone: "#c0b5aa"
  backdrop: "#0a0d13b8"
typography:
  display:
    fontFamily: "Segoe UI Variable Text, Segoe UI, system-ui, sans-serif"
    fontSize: "29px"
    fontWeight: 700
    lineHeight: 1.2
    letterSpacing: "-0.035em"
  title:
    fontFamily: "Segoe UI Variable Text, Segoe UI, system-ui, sans-serif"
    fontSize: "16px"
    fontWeight: 700
    lineHeight: 1.35
  body:
    fontFamily: "Segoe UI Variable Text, Segoe UI, system-ui, sans-serif"
    fontSize: "14px"
    fontWeight: 400
    lineHeight: 1.5
  body-small:
    fontFamily: "Segoe UI Variable Text, Segoe UI, system-ui, sans-serif"
    fontSize: "13px"
    fontWeight: 400
    lineHeight: 1.5
  label:
    fontFamily: "Segoe UI Variable Text, Segoe UI, system-ui, sans-serif"
    fontSize: "12px"
    fontWeight: 600
    lineHeight: 1.4
  mono:
    fontFamily: "Cascadia Mono, Consolas, Menlo, monospace"
    fontSize: "12px"
    fontWeight: 400
    lineHeight: 1.4
rounded:
  s: "4px"
  m: "7px"
  l: "12px"
  round: "999px"
spacing:
  xs: "4px"
  s: "8px"
  m: "12px"
  l: "14px"
  xl: "24px"
  page: "clamp(14px, 3.2vw, 48px)"
components:
  button:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.text}"
    rounded: "{rounded.m}"
    padding: "6px 11px"
    height: "34px"
  button-hover:
    backgroundColor: "{colors.hover}"
    textColor: "{colors.text}"
  button-primary:
    backgroundColor: "{colors.primary-fill}"
    textColor: "{colors.primary-ink}"
    rounded: "{rounded.m}"
    padding: "6px 11px"
    height: "34px"
  button-primary-hover:
    backgroundColor: "{colors.primary-fill-hover}"
    textColor: "{colors.primary-ink}"
  button-quiet:
    backgroundColor: "transparent"
    textColor: "{colors.muted}"
    rounded: "{rounded.m}"
    padding: "6px 11px"
  button-danger:
    backgroundColor: "{colors.red}"
    textColor: "{colors.red-ink}"
    rounded: "{rounded.m}"
    padding: "6px 11px"
  input:
    backgroundColor: "{colors.inset}"
    textColor: "{colors.text}"
    rounded: "{rounded.m}"
    padding: "6px 8px"
    height: "34px"
  session-tile:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.text}"
    rounded: "{rounded.l}"
    padding: "14px"
  session-tile-needs-you:
    backgroundColor: "{colors.status-amber-bg}"
    textColor: "{colors.text}"
    rounded: "{rounded.l}"
  dialog:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.text}"
    rounded: "{rounded.l}"
    width: "528px"
  ticket-card:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.text}"
    rounded: "{rounded.m}"
---

# Design System: Minimap

## Overview

**Creative North Star: "The Night Control Room"**

Minimap is a quiet dark room with many screens. Everything that happens in the project is on view at once: the files, the backlog and every agent session. The room is dim and even, so that the one thing that needs you is the only thing that lights up. Colour is not decoration here. It carries state: amber means a session needs you, blue means it is running, green means it is ready, gray means it has ended. Everything else stays in cool blue-grays.

The interface is restrained and precise. Surfaces are flat and separated by thin 1px lines and small steps in tone, never by shadows. Corners are soft but small. The single light-blue primary button in a view is the loudest element on screen, and it is loud only because nothing else competes. Type is the system font of the OS at modest sizes; hierarchy comes from weight and tone, not from size jumps. Motion is minimal and purposeful: a status frame breathes slowly on a tile that needs you, every such tile in the same beat, and stops when the user asks for reduced motion.

The room is built for long working days with many parallel sessions. It rejects neon "gamer" dark modes with glows and gradients, the bubbles and avatars of chat apps, and the toolbar-and-panel clutter of a full IDE.

**Key Characteristics:**

- Dark, cool blue-gray ground with tonal steps instead of shadows.
- Colour reserved for state; status is always a word as well as a colour.
- One light-blue primary action per view; everything else is quiet.
- Thin 1px borders, 4/7/12px corners, generous but not airy spacing.
- System sans for UI, Cascadia Mono for paths, IDs and terminals.
- Motion only where it carries state, always off under reduced motion.

## Colors

A low-contrast blue-gray night palette, with four status hues and one cool accent as the only colour. The workflow board adds six quiet stage tints that only ever mark a column.

### Primary

- **Signal Blue** (`accent`): the accent for focus outlines (2px), selected and active states, links and hover on titles. It is the colour of "you are here".
- **Pale Signal Fill** (`primary-fill`, hover `primary-fill-hover`, ink `primary-ink`): the fill of the one primary button in a view, with dark navy text. Never used as a large surface.

### Secondary

- **Status Amber** (`status-amber`, ground `status-amber-bg`, frame `status-amber-line`): *needs you*. The tile turns a warm dark amber with an amber frame; counters and shortcuts use the same family.
- **Status Blue** (`status-blue`, frame `status-blue-frame`): *running*.
- **Status Green** (`status-green`, frame `status-green-frame`): *ready* (free). Nothing else: not resolved tickets, not a column.
- **Alarm Red** (`red`, ink `red-ink`, ground `red-bg`): errors and the danger button for actions that cannot be taken back, such as stopping a session.

### Tertiary

- **Stage Tints** (`stage-slate`, `stage-violet`, `stage-teal`, `stage-orchid`, `stage-moss`, `stage-stone`): the only colours a workflow-board column can take. They sit at about the same lightness (OKLCH L 0.75-0.81). The four chromatic ones keep low chroma (C 0.08-0.09) and at least 25° of hue away from amber, blue, green and red; slate and stone are near-neutral (C below 0.03), one cool, one warm. No column therefore reads as a session status or an error, and a column dot never stands next to a status word. A column shows its tint only as a 7px dot beside its name; cards and rows carry no column colour. The default columns are Eingang slate, Klären violet, Bereit teal, Bauen orchid, Nachprüfen moss, Geschlossen stone. Stored configurations whose columns used blue, amber or green are moved to a free stage tint when the configuration is read.

### Neutral

- **Night Base** (`base`): the window ground.
- **Sidebar Night** (`sidebar`): the explorer and side panels, one step above the base.
- **Raised Slate** (`surface`): tiles, cards, dialogs and secondary buttons.
- **Sunken Slate** (`inset`): input fields and wells, one step below the surface.
- **Hover Slate** (`hover`) and **Selected Navy** (`selected`): pointer hover and the selected row or item.
- **Hairline** (`line`), **Strong Hairline** (`line-strong`), **Field Line** (`field-line`), **Hover Line** (`line-hover`), **Accent Line** (`line-accent`): the border family, from resting dividers to dialog frames, fields, hover and highlighted edges.
- **Moonlight Text** (`text`), **Fog Text** (`muted`), **Dim Text** (`hidden`): primary text, secondary text and hidden or disabled items.
- **Night Veil** (`backdrop`): the translucent layer behind modal dialogs.

### Named Rules

**The Colour Is State Rule.** Amber, blue, green and gray mean the four session statuses everywhere and nothing else: amber *needs you*, blue *running*, green *ready*, gray *ended*. Never use a status hue for decoration, branding, a board column, a count or a ticket state. On the workflow board, amber appears only where a linked session needs you. Ticket states use other means: *blocked* is `muted` text with a lock icon and the word, *open* has no coloured dot, *resolved* is a word ("erledigt"), and errors and failed writes are `red`. One exception (worktree-management, decision Q50): a diff, in the Git Bar and in a worktree's view, marks added lines with a faint green ground (`diff-added-bg`) and removed lines with a faint red one (`diff-removed-bg`), in the same low strength. The sign (+/−) and the line numbers stay the first signal, the ground is the second.

**The Word Beside the Colour Rule.** A status colour never appears alone: the status word (*needs you*, *running*, *ready*, *ended*) is always on screen with it, and frames and dots are a second signal, not the first. *One exception:* the session tree in the side panel (sessions/42) shows only the 7px dot beside a title, because the narrow column has no room for words; the word is in the row's `aria-label` and in its tooltip (mouse and keyboard focus), and headings carry only an amber dot when a session below needs you.

**The Quiet End Rule.** In a chat, a run that ends without errors shows only a small check in `hidden` grey, never a status colour; the sentence (*Task completed*) stays in the check's status for screen readers and in its tooltip. A run with errors or retries keeps its sentence on screen (native-agent-sessions/78).

**The Error Announcement Rule.** An error that answers something the user did carries `role="alert"`; what happens in the background carries `role="status"`. No error text stands without a role: the role sits on the message's own element or on the element that holds the whole message. The rule applies to new code and to code being changed (oberflaechen-architektur/73).

**The One Light Rule.** Each view has at most one primary (pale blue) button. If two actions seem primary, one of them is not.

## Typography

**Body Font:** Segoe UI Variable Text (with Segoe UI, system-ui, sans-serif): the platform's own UI face.
**Mono Font:** Cascadia Mono (with Consolas, Menlo, monospace), shipped with the app on Windows (ADR 0004).

**Character:** Native and unassuming. The UI reads like part of the OS, so the content (session titles, file names, ticket text) carries the voice.

### Hierarchy

- **Display** (700, 29px, 1.2, -0.035em): page headings such as a feature name on the board, the start page, the ended-sessions list.
- **Page** (700, 20px, 1.25, `--text-page`): page headings on the Remote Control phone page only, where Display is too wide; the header of an opened session or pull request there uses Title.
- **Title** (700, 16px, 1.35): dialog titles and section headings.
- **Body** (400, 14px, 1.5): the default for UI text and Markdown.
- **Body Small** (400, 13px, 1.5): card titles (at 620 weight), secondary lines, list rows.
- **Label** (600, 12px, 1.4): counters, status words, column headers, metadata.
- **Mono** (400, 12px): paths, ticket numbers (`#07`), session IDs, terminal-adjacent text.

### Named Rules

**The Twelve Pixel Floor Rule.** No text is smaller than 12px (U25). When space runs out, wrap or truncate with a title, never shrink.

**The Weight, Not Size Rule.** Hierarchy steps between 400 for text, 600-670 for labels, buttons and card titles, and 700 for headings, and between `muted` and `text`. Big size jumps are only for the Display role.

## Layout

The window is a desktop workspace, not a page. A fixed-width explorer sidebar on the left (`sidebar` ground) sits next to the main area, which holds the session grid, a full-screen session with its terminal, the reading view, or the workflow board. The status bar runs along the bottom with the folder path and the Git branch.

Page content in the main area is indented by the fluid page margin (`clamp(14px, 3.2vw, 48px)`) and starts with a header: back link, Display heading, metadata line, counts, then filters. Collections are either a grid of equal tiles (sessions), horizontally scrolling columns of at least 220px (board), or a full-width table (list view). Detail panes, such as ticket details, sit beside the content on wide windows and overlay it on narrow ones.

Spacing is steady and moderately dense: 4 and 8px inside controls, 12-14px inside tiles and cards, 24px between major blocks. Breakpoints are few and local (560, 720, 760 and 1000px); the layout reflows by wrapping rows and hiding secondary columns, never by scaling type.

## Elevation & Depth

The system is flat. Depth comes from tone, not shadow: `base` → `sidebar` → `surface` steps up, `inset` steps down, and 1px borders separate neighbours. Modal dialogs sit on the translucent `backdrop` with a `line-strong` frame. The few `box-shadow` uses in the code are rings (1-2px rings for focus and hover, and the status frame of a tile or a card whose session needs you), not elevation. Nothing gets a coloured bar down one side.

### Named Rules

**The No Drop Shadow Rule.** Surfaces never cast shadows. To lift something, step its tone up and give it a stronger line.

## Shapes

Soft, small corners and thin lines. Controls and cards use 7px, tiles and dialogs 12px, keyboard hints and small chips 4px, dots and pills are fully round. Borders are always 1px; emphasis changes the border colour, not its width. Status is drawn as an inner frame on tiles and as a 7-8px dot beside a status word.

## Components

### Buttons

Restrained and precise; the primary is the only bright object in a view.

- **Shape:** gently curved (7px), at least 34px high, icon and label 7px apart.
- **Default:** `surface` fill, `line` border, inherited text. Hover: `hover` fill and a lighter border.
- **Primary:** `primary-fill` with `primary-ink` text at 650 weight; hover brightens to `primary-fill-hover`.
- **Quiet:** transparent with `muted` text, for secondary actions in headers and dialogs ("Bearbeiten", "Abbrechen"); hover gives it the `hover` fill and full `text` colour.
- **Danger:** `red` fill with `red-ink` text, only for actions that cannot be undone.
- **Disabled:** `muted` text at 48% opacity, no hover.
- **Compact:** icon buttons and small actions in a session header or tile are 29-30px high (24px in the narrowest header), because the header height is part of the terminal size.
- **Keyboard hint:** a `kbd` inside the button ("Abbrechen Esc") with a 1px currentColor outline and 4px corners.

### Inputs / Fields

- **Style:** `inset` ground, 1px `field-line` border, 7px corners, at least 34px high, 6px 8px padding.
- **Focus:** the global 2px `accent` outline with 3px offset, on every focusable element.
- **Error:** a message in `red` below the field with `role="alert"`; dialogs disable their submit button until required fields are filled.

### Session Tile (signature)

The heart of the control room: one tile per Claude Code session in a folder.

- **Shape:** 12px corners, 14px padding, `surface` ground with a 1px frame.
- **State:** the frame takes the status hue (`status-blue-frame` running, `status-green-frame` ready); *needs you* also warms the ground to `status-amber-bg`. Only needs-you tiles have a second frame that breathes from 0 to full opacity over 2.8s, all of them in the same phase (set from the wall clock, not from when the tile appeared); running tiles keep a still frame. It stops under reduced motion.
- **Content:** in this order, the same on every tile so a grid row lines up: a one-line title (full title in the tooltip), the status word with a 7px dot, then model and time separated by "·"; the last message above the dark well (one line over a live terminal, two when the session needs you); the well with the live terminal, or a short note on where the session runs; a footer with origin, ticket and subagents (each with a small dot before its state; finished ones `muted`). Hover strengthens the frame in the status colour.
- **Offers:** rename and stop that cannot be used yet, and "Verknüpfen", appear only on hover or focus. How a terminal session appears live (`/bg`) is said once above the grid, not on each tile.

### Cards / Containers (ticket cards)

- **Corner Style:** 7px.
- **Background:** `surface`, `selected` for the open ticket.
- **Border:** 1px `line` all round. No column colour on the card: the dot in the column header is the only column marker. A card whose linked session needs you takes the tile's *needs you* treatment (`status-amber-line` frame, `status-amber-bg` ground) with the word "braucht dich"; a running one shows the word and a blue dot, no frame.
- **Content:** mono ticket number, type only when it is not the default task (Bug in `red` with an icon), title, one line of description (full text in the tooltip), and a footer with the ticket state as a word (the tracker value in the tooltip), the session state and a split start button named for the default session template of the card ("Ticket bearbeiten", "Bug-Diagnose"; the phase in the tooltip), whose arrow opens the template picker.

### Dialogs

- **Style:** `surface` panel, 1px `line-strong` frame, 12px corners, 528px wide, so the action bar with its key hints fits on one line (wider for complex forms), header and action bar separated by `line` rules, on the `backdrop` veil.
- **Actions:** right-aligned; quiet "Abbrechen" left of the primary action; a side action (like "Feature einstellen") sits apart on the left.

### Navigation

- **Back link:** a quiet button with a left arrow above the page heading.
- **Side panel:** one head row with the segmented switch "Explorer | Sessions" (as `tablist`) on the left and "Alle zuklappen" on the right; switch, search field and tree start at the same left edge (12px). Tree rows are 28px with 13px indent per level (capped at 56%). The width is a user setting (default 252px, 200px to min(480px, 50vw)), changed with a separator handle at the right edge modelled on the split divider: 1px `line` at rest, `line-accent` after 150 ms hover, `accent` while dragging or focused.
- **Segmented switch:** for views such as Board | Liste: joined buttons in a 1px `line` frame, the pressed one on `selected` with `text`, the rest `muted`. The tabs "Workflow | Vorlagen" of "Workflow konfigurieren" use the same look as a `tablist` (arrow keys switch).
- **Session switcher and shortcuts:** status-coloured chips with the 7px dot and word; *needs you* uses the amber ground and line. The count on the switcher is amber only for waiting sessions that no chip beside it shows. Groups follow the grid order: needs you, ready, running.

## Do's and Don'ts

### Do:

- **Do** keep colour for state: amber needs you, blue running, green ready, gray ended, red error or danger. Board columns take stage tints only.
- **Do** show the status word next to every status colour, frame or dot.
- **Do** separate surfaces with tone steps and 1px lines (`line`, `line-strong`), never with shadows.
- **Do** give each view at most one primary button (`primary-fill`).
- **Do** use the global 2px `accent` focus outline and keep everything reachable by keyboard.
- **Do** use Cascadia Mono for paths, ticket numbers and IDs, and nothing else.
- **Do** stop every animation under `prefers-reduced-motion` and keep outlines visible under `forced-colors`.
- **Do** keep text at 12px or larger.

### Don't:

- **Don't** use neon or "gamer" dark-mode styling: no glows, gradients or saturated colour on dark.
- **Don't** make it look like a chat app: no message bubbles or avatars for sessions.
- **Don't** add IDE clutter: no toolbars, tab strips or extra panels for their own sake.
- **Don't** use a status hue as decoration, brand colour, column colour or ticket-state colour.
- **Don't** mark a card or row with a coloured bar down one side; use the full frame, a tint of the ground, or a dot with a word.
- **Don't** add drop shadows to lift cards, tiles or dialogs.
- **Don't** add notifications, sounds or attention-grabbing motion; a gently breathing frame is the loudest the room gets.
