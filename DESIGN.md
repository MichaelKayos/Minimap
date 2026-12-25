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

<!-- impeccable:design-map -->
Name: Minimap
Colors: primary: accent #b7ceff; secondary: status-amber #f0bf78; tertiary: stage-slate #a4afbf; neutral: base #111419; primary: accent-bg #1a2331; primary: primary-fill #c3d6ff (+30 more in the sidecar)
Fonts: Segoe UI Variable Text (display, title, body, body-small, label); Cascadia Mono (mono)
Spacing: xs 4px, s 8px, m 12px, l 14px, xl 24px, page clamp(14px, 3.2vw, 48px)
Radius: s 4px, m 7px, l 12px, round 999px
North Star: "The Night Control Room"
Rules:
- The Colour Is State Rule. Amber, blue, green and gray mean the four session statuses everywhere and nothing else: amber *needs you*, blue *running*, green *ready*, gray *ended*. One exception (worktree-management, decision Q50): a diff, in the Git Bar and in a worktree's view, marks added lines with a faint green ground (`diff-added-bg`) and removed lines with a faint red one (`diff-removed-bg`), in the same low strength. The sign (+/−) and the line numbers stay the first signal, the ground is the second.
- The Word Beside the Colour Rule. A status colour never appears alone: the status word (*needs you*, *running*, *ready*, *ended*) is always on screen with it, and frames and dots are a second signal, not the first. One exception (app-rahmen/69, spec decision 13): in the collapsed Ribbon, Sessions and Inbox carry only an amber number on the top-right corner of their icon. That counts as the word because the same total stands as a word in the title bar (*3 need you*), the expanded Ribbon shows the word under each name, and each button's accessible name carries it (*Sessions, 2 need you*); the number itself is `aria-hidden`. A second exception (app-rahmen/97, tabs spec decisions 9 and 27): a tab in the bar over the main area that is narrower than 200 px shows only the amber dot and the count; the word (*2 need you*) stays in the tab's accessible name and its tooltip, and the total stays as a word in the title bar.
- The Quiet End Rule. In a chat, a run that ends without errors shows only a small check in `hidden` grey, never a status colour; the sentence (*Task completed*) stays in the check's status for screen readers and in its tooltip. A run with errors or retries keeps its sentence on screen (native-agent-sessions/78).
- The Error Announcement Rule. An error that answers something the user did carries `role="alert"`; what happens in the background carries `role="status"`. No error text stands without a role: the role sits on the message's own element or on the element that holds the whole message. The rule applies to new code and to code being changed (oberflaechen-architektur/73).
- The One Light Rule. Each view has at most one primary (pale blue) button.
- The Twelve Pixel Floor Rule. No text is smaller than 12px (U25).
- The Weight, Not Size Rule. Hierarchy steps between 400 for text, 600-670 for labels, buttons and card titles, and 700 for headings, and between `muted` and `text`.
- The No Drop Shadow Rule. Surfaces never cast shadows.
Don't:
- Don't use neon or "gamer" dark-mode styling: no glows, gradients or saturated colour on dark.
- Keep session lists and tiles free of message bubbles and avatars. Inside an agent conversation, use right-aligned bubbles for the user's messages. Keep answers and tool results on the reading axis.
- Don't add IDE clutter: no toolbars, tab strips or extra panels for their own sake. The one reasoned exception is the tab bar over the main area (`TabBar.vue`, ADR 0049): it holds workspaces and pages side by side; inside a pane there are still no tabs.
- Don't use a status hue as decoration, brand colour, column colour or ticket-state colour.
- Don't mark a card or row with a coloured bar down one side; use the full frame, a tint of the ground, or a dot with a word.
- Don't add drop shadows to lift cards, tiles or dialogs.
- Don't add notifications, sounds or attention-grabbing motion; a gently breathing frame is the loudest the room gets.
Do:
- Do keep colour for state: amber needs you, blue running, green ready, gray ended, red error or danger.
- Do show the status word next to every status colour, frame or dot.
- Do separate surfaces with tone steps and 1px lines (`line`, `line-strong`), never with shadows.
- Do give each view at most one primary button (`primary-fill`).
- (+4 more)
Full: .impeccable/design-full.md (read a section when you need its detail)
